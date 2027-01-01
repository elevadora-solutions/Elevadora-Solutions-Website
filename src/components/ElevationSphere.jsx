import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'
import { getRouteConfig } from '../lib/routes.js'

const DESKTOP_POINT_COUNT = 18000
const MOBILE_POINT_COUNT = 7000
const DESKTOP_TEXT_POINT_COUNT = 4400
const MOBILE_TEXT_POINT_COUNT = 2200
const MAX_PIXEL_RATIO = 1.75
const SPHERE_CAMERA_FOV = 40
const SPHERE_CAMERA_Z = 5.0
const SPHERE_GLIDE_DURATION = 0.68
const FULL_RISE_SECONDS = 20.0
const BASE_RISE_SPEED = 2.0 / FULL_RISE_SECONDS // y spans -1..1 in ~20s

const PARTICLES_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aSphereData; // x: theta, y: y0 (-1..1), z: speed, w: seed (0..1)
  attribute vec3 aScatter;
  attribute vec4 aEdgeData;   // x: side (-1/+1), y: edgeFrac (0..1), z: edgeY0 (-1..1), w: burstSeed (0..1)
  attribute float aSize;
  attribute vec3 aTextTarget; // world-space position for The Ascent text assembly
  attribute vec4 aTextData;   // x: normX (0..1), y: normY (0 bottom..1 top), z: stagger, w: role (0 = unused)

  uniform float uTime;
  uniform float uAssemble;
  uniform float uScrollMorph;
  uniform float uReducedMotion;
  uniform float uScanStrength;
  uniform float uPixelRatio;
  uniform float uPointScale;
  uniform float uSphereScale;
  uniform float uViewHalfW;
  uniform float uViewHalfH;
  uniform float uIsMobile;
  uniform vec3 uMouseWorld;
  uniform float uMouseActive;
  uniform mat4 uSphereModel;
  uniform float uTextActive;
  uniform float uTextForm;
  uniform float uTextSweep;
  uniform float uTextReturn;

  varying float vPoleFade;
  varying float vScanBand;
  varying float vSeed;
  varying float vDepth;
  varying float vRim;
  varying float vHover;
  varying float vScrollAlpha;
  varying float vTextWeight;
  varying float vTextAlpha;
  varying float vTextSweepFlash;

  void main() {
    float p = clamp(uScrollMorph, 0.0, 1.0);
    float y = mod(aSphereData.y + uTime * aSphereData.z + 1.0, 2.0) - 1.0;
    float ringRadius = sqrt(max(0.0, 1.0 - y * y));
    float theta = aSphereData.x;

    vec3 sphereLocal = vec3(
      ringRadius * cos(theta),
      y,
      ringRadius * sin(theta)
    );

    // Staggered intro assembly from scattered cloud into rising sphere
    float localProgress = clamp((uAssemble - aSphereData.w * 0.28) / 0.72, 0.0, 1.0);
    float easedAssemble = 1.0 - pow(1.0 - localProgress, 4.0);
    vec3 assembledLocal = mix(aScatter, sphereLocal, easedAssemble);

    // Smooth polar fade hides bottom-to-top wrap cleanly on the sphere
    float poleFade = smoothstep(0.0, 0.18, 1.0 - abs(y));

    // Thin, soft green scan ring travelling from bottom (-1) to top (+1) every 4s
    float scanCycle = mod(uTime, 4.0) / 4.0;
    float scanY = mix(-1.08, 1.08, scanCycle);
    float scanWindow = smoothstep(-1.08, -0.84, scanY) * (1.0 - smoothstep(0.84, 1.08, scanY));
    float scanDist = abs(y - scanY);
    float sphereFade = 1.0 - smoothstep(0.02, 0.44, p);
    float scanBand = exp(-scanDist * scanDist * 300.0) * scanWindow * uScanStrength * sphereFade;

    // World-space sphere position (with rotation, tilt & parallax from modelMatrix)
    vec4 sphereWorldPos = modelMatrix * vec4(assembledLocal, 1.0);
    vec3 worldNormal = normalize(mat3(uSphereModel) * sphereLocal);
    vec3 viewDir = normalize(cameraPosition - sphereWorldPos.xyz);
    float rim = pow(clamp(1.0 - abs(dot(worldNormal, viewDir)), 0.0, 1.0), 1.8);
    float frontMask = smoothstep(-0.1, 0.55, worldNormal.z);

    // Gentle cursor repulsion on the front hemisphere while in sphere state
    vec2 toPoint = sphereWorldPos.xy - uMouseWorld.xy;
    float dist = length(toPoint);
    float pushRadius = 0.42 * max(0.6, uSphereScale);
    float hoverWeight = smoothstep(pushRadius, 0.0, dist) * frontMask * uMouseActive * easedAssemble * sphereFade;
    vec2 pushDir = dist > 0.0001 ? (toPoint / dist) : vec2(0.0, 1.0);
    sphereWorldPos.xy += pushDir * hoverWeight * 0.11 * uSphereScale;
    sphereWorldPos.z -= hoverWeight * 0.05 * uSphereScale;

    // Target edge-field position (sparse, slow-rising field strictly along left & right edges)
    float side = aEdgeData.x;
    float edgeClearFrac = mix(0.62, 0.56, uIsMobile); // keeps center clean for page content
    float edgeOuterFrac = mix(1.02, 0.99, uIsMobile);
    float edgeX = side * uViewHalfW * mix(edgeClearFrac, edgeOuterFrac, pow(aEdgeData.y, 0.8));

    float edgeSpeed = 0.032 + aEdgeData.w * 0.036;
    float edgeSpan = uViewHalfH * 2.24;
    float edgeY = mod(aEdgeData.z * edgeSpan + uTime * edgeSpeed * uViewHalfH + edgeSpan * 0.5, edgeSpan) - edgeSpan * 0.5;
    float edgeZ = mix(-1.45, 0.55, aEdgeData.w);
    vec3 edgeWorldPos = vec3(edgeX, edgeY, edgeZ);

    // Pure GPU vertex-shader morph: sphere -> outward depth burst with swirl -> edge field
    // Under reduced motion, freeze positions and crossfade instead of bursting.
    float morphT = smoothstep(0.0, 1.0, p);
    float kinetic = 1.0 - uReducedMotion;
    float burstEnv = sin(morphT * 3.14159265) * kinetic;

    // Slight stagger per particle makes break-apart feel organic and dimensional
    float localMorph = clamp((p - aEdgeData.w * 0.18 * kinetic) / (1.0 - 0.18 * kinetic), 0.0, 1.0);
    float smoothMorph = localMorph * localMorph * (3.0 - 2.0 * localMorph);
    vec3 finalWorld = mix(sphereWorldPos.xyz, edgeWorldPos, smoothMorph * kinetic);

    // Outward radial burst + depth scatter + gentle swirl peaked mid-scroll
    vec3 burstDir = normalize(worldNormal + vec3(side * 0.35, (aEdgeData.w - 0.5) * 0.4, (aSphereData.w - 0.5) * 0.9));
    float burstDist = (0.65 + aEdgeData.w * 1.45) * max(0.7, uSphereScale);
    finalWorld += burstDir * burstEnv * burstDist * 0.58;

    float swirlAngle = burstEnv * (0.95 + aEdgeData.w * 1.15) * side;
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    finalWorld.xy = mat2(cs, -sn, sn, cs) * finalWorld.xy;

    // --- "The Ascent" text assembly (reuses existing WebGL context; inert when uTextActive == 0) ---
    float isTextParticle = step(0.005, aTextData.w);
    float isLeftover = step(0.62, aTextData.w);
    float textScrollGate = 1.0 - smoothstep(0.0, 0.28, p);
    float ascentGate = uTextActive * isTextParticle * (1.0 - uReducedMotion) * textScrollGate;

    float formLocal = clamp((uTextForm - aTextData.z * 0.24) / 0.76, 0.0, 1.0);
    float formEase = 1.0 - pow(1.0 - formLocal, 3.0);

    float returnStagger = (1.0 - aTextData.y) * 0.18 + aTextData.z * 0.2;
    float returnLocal = clamp((uTextReturn - returnStagger) / 0.62, 0.0, 1.0);
    float returnEase = returnLocal * returnLocal * (3.0 - 2.0 * returnLocal);

    float textWeight = ascentGate * formEase * (1.0 - returnEase);

    float exitArc = sin(formEase * 3.14159265) * ascentGate * (1.0 - returnEase);
    float dropArc = sin(returnEase * 3.14159265) * ascentGate * step(0.001, uTextReturn);
    vec3 textWorldPos = aTextTarget;
    textWorldPos.z += exitArc * (0.28 + aTextData.z * 0.42);
    textWorldPos.x += (exitArc * 0.18 + dropArc * 0.14) * (aTextData.z - 0.5);
    textWorldPos.y -= dropArc * (0.16 + aTextData.z * 0.34);

    finalWorld = mix(finalWorld, textWorldPos, textWeight);

    float sweepWindow = smoothstep(-0.04, 0.05, uTextSweep) * (1.0 - smoothstep(1.05, 1.15, uTextSweep));
    float sweepDist = aTextData.y - uTextSweep;
    float sweepFlash = exp(-sweepDist * sweepDist * 220.0) * sweepWindow * textWeight;
    float passedBySweep = smoothstep(-0.015, 0.035, uTextSweep - aTextData.y);

    // Primary dots dissolve into crisp solid white text; leftover dots linger softly and fall back
    float sweptAlpha = mix(1.0, mix(0.0, 0.72, isLeftover), passedBySweep);
    float restoreSphereAlpha = smoothstep(0.58, 1.0, returnEase);
    float textAlpha = mix(sweptAlpha, 1.0, restoreSphereAlpha);

    vec4 mvPosition = viewMatrix * vec4(finalWorld, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Scale-independent depth (0 = back, 1 = front)
    float sphereDepth = clamp(worldNormal.z * 0.5 + 0.5, 0.0, 1.0);
    float edgeDepth = clamp((edgeZ + 1.45) / 2.0, 0.0, 1.0);
    float depthNorm = mix(sphereDepth, edgeDepth, smoothMorph * kinetic);

    // Edge sparsity: keep ~24% of dots once settled along the sides so the page stays calm
    float keepInEdge = step(mix(0.76, 0.72, uIsMobile), aSphereData.w);
    float edgeTopBotFade = smoothstep(0.0, 0.18, 1.0 - abs(edgeY / max(0.01, uViewHalfH * 1.12)));

    float sphereAlphaWeight = poleFade;
    float edgeAlphaWeight = keepInEdge * edgeTopBotFade * mix(0.68, 0.5, uIsMobile);
    float scrollAlpha = mix(sphereAlphaWeight, edgeAlphaWeight, smoothstep(0.28, 0.92, p));

    // Reduced motion crossfade fades the sphere cleanly out as you scroll past the hero
    float reducedAlpha = mix(poleFade, 0.0, p);
    float baseScrollAlpha = mix(scrollAlpha, reducedAlpha, uReducedMotion);
    vScrollAlpha = mix(baseScrollAlpha, 1.0, textWeight);

    float sizePulse = 1.0 + scanBand * 0.34 + hoverWeight * 0.2 + burstEnv * 0.14;
    float depthSize = mix(0.68, 1.28, depthNorm);
    float edgeSizeScale = mix(1.0, 0.88, smoothMorph * kinetic);
    float perspectiveFactor = 4.6 / max(1.0, -mvPosition.z);
    float basePointSize = aSize * uPointScale * uPixelRatio * depthSize * sizePulse * edgeSizeScale * perspectiveFactor;
    float textPointSize = (mix(1.75, 2.35, uIsMobile) + aTextData.z * 0.95 + sweepFlash * 1.75) * uPixelRatio;
    float pointSize = mix(basePointSize, textPointSize, textWeight);
    gl_PointSize = clamp(pointSize, 1.0, 9.5 * uPixelRatio);

    vPoleFade = mix(poleFade, 1.0, max(smoothMorph * kinetic, textWeight));
    vScanBand = scanBand * (1.0 - textWeight);
    vSeed = aSphereData.w;
    vDepth = mix(depthNorm, 0.95, textWeight);
    vRim = rim * sphereFade * (1.0 - textWeight);
    vHover = hoverWeight * (1.0 - textWeight);
    vTextWeight = textWeight;
    vTextAlpha = mix(1.0, textAlpha, ascentGate * formEase);
    vTextSweepFlash = sweepFlash;
  }
`

const PARTICLES_FRAGMENT_SHADER = /* glsl */ `
  uniform float uAssemble;
  uniform float uDim;

  varying float vPoleFade;
  varying float vScanBand;
  varying float vSeed;
  varying float vDepth;
  varying float vRim;
  varying float vHover;
  varying float vScrollAlpha;
  varying float vTextWeight;
  varying float vTextAlpha;
  varying float vTextSweepFlash;

  void main() {
    if (vScrollAlpha < 0.005 || vTextAlpha < 0.005) discard;

    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.5, 0.08, d);
    core = pow(core, 1.45);

    vec3 deepEmerald = vec3(0.05, 0.38, 0.11);
    vec3 brightGreen = vec3(0.0, 1.0, 0.04);
    vec3 coolWhite = vec3(0.84, 0.92, 0.87);

    vec3 baseColor = mix(deepEmerald, coolWhite, smoothstep(0.28, 0.94, vSeed));
    baseColor = mix(baseColor, brightGreen, step(0.87, vSeed) * 0.72);
    baseColor = mix(baseColor, mix(brightGreen, coolWhite, 0.35), vRim * 0.36);

    vec3 scanHighlight = mix(brightGreen, vec3(0.86, 1.0, 0.88), 0.32);
    vec3 color = mix(baseColor, scanHighlight, clamp(vScanBand * 1.1, 0.0, 1.0));
    color = mix(color, brightGreen, vHover * 0.5);

    // Crisp luminous white-with-emerald-spark palette while assembled in text
    vec3 textColor = mix(vec3(0.92, 0.98, 0.94), brightGreen, step(0.83, vSeed) * 0.65);
    color = mix(color, textColor, vTextWeight);
    color = mix(color, mix(brightGreen, vec3(0.92, 1.0, 0.94), 0.35), clamp(vTextSweepFlash * 1.25, 0.0, 1.0));

    float depthAlpha = mix(0.08, 0.86, pow(vDepth, 1.85));
    float rimBoost = 1.0 + vRim * 0.5;
    float introAlpha = mix(0.45, 1.0, uAssemble);
    float alpha = core * vScrollAlpha * depthAlpha * rimBoost * introAlpha;
    alpha += core * vScanBand * vPoleFade * (0.28 + 0.52 * vDepth);
    alpha = mix(alpha, core * 0.95, vTextWeight);
    alpha += core * vTextSweepFlash * 0.65;
    alpha = clamp(alpha * uDim * vTextAlpha, 0.0, 1.0);

    gl_FragColor = vec4(color, alpha);
  }
`

const FRESNEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const FRESNEL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uPower;
  uniform float uIntensity;
  uniform float uAssemble;
  uniform float uDim;
  uniform float uScrollFade;
  uniform vec3 uColorInner;
  uniform vec3 uColorOuter;

  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    if (uScrollFade < 0.005) discard;
    float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
    float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), uPower);
    vec3 color = mix(uColorInner, uColorOuter, fresnel * 0.72);
    float alpha = fresnel * uIntensity * uAssemble * uDim * uScrollFade;
    gl_FragColor = vec4(color, alpha);
  }
`

const ORBIT_VERTEX_SHADER = /* glsl */ `
  attribute float aT;
  varying float vT;

  void main() {
    vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const ORBIT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uHead;
  uniform float uAssemble;
  uniform float uDim;
  uniform float uScrollFade;
  uniform float uArcOpacity;

  varying float vT;

  void main() {
    if (uScrollFade < 0.005) discard;
    float endFade = smoothstep(0.0, 0.22, vT) * (1.0 - smoothstep(0.78, 1.0, vT));

    float dist = uHead - vT;
    if (dist < 0.0) dist += 1.0;
    float trail = exp(-dist * 16.0) * smoothstep(0.0, 0.1, vT) * (1.0 - smoothstep(0.9, 1.0, vT));
    float headGlow = smoothstep(0.03, 0.0, abs(vT - uHead)) * endFade;

    vec3 deepGreen = vec3(0.024, 0.22, 0.047);
    vec3 brandGreen = vec3(0.0, 1.0, 0.039);
    vec3 color = mix(deepGreen * 2.0, brandGreen, clamp(0.45 + trail * 0.8 + headGlow, 0.0, 1.0));
    color = mix(color, vec3(0.88, 1.0, 0.9), headGlow * 0.65);

    float alpha = (uArcOpacity * endFade + trail * 0.6 + headGlow * 0.95) * uAssemble * uDim * uScrollFade;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`

const BEAD_VERTEX_SHADER = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uSize;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(uSize * uPixelRatio * (4.8 / max(1.0, -mvPosition.z)), 4.0, 22.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const BEAD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uAssemble;
  uniform float uDim;
  uniform float uScrollFade;

  void main() {
    if (uScrollFade < 0.005) discard;
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;

    float core = smoothstep(0.22, 0.0, d);
    float halo = pow(smoothstep(0.5, 0.0, d), 2.2) * 0.8;
    vec3 color = mix(vec3(0.0, 1.0, 0.039), vec3(0.9, 1.0, 0.92), core);
    float alpha = clamp((core + halo) * uAssemble * uDim * uScrollFade, 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`

function getViewportMetrics(width, height) {
  const safeWidth = Math.max(1, width)
  const safeHeight = Math.max(1, height)
  const aspect = safeWidth / safeHeight
  const fovRad = THREE.MathUtils.degToRad(SPHERE_CAMERA_FOV)
  const viewHeight = 2 * SPHERE_CAMERA_Z * Math.tan(fovRad / 2)
  const viewWidth = viewHeight * aspect
  const isMobile = safeWidth < 768

  const targetPxDiameter = isMobile
    ? safeWidth * 0.92
    : Math.min(safeHeight * 0.78, safeWidth * 0.56)
  const worldDiameter = (targetPxDiameter / safeHeight) * viewHeight
  const homeScale = worldDiameter / 2

  return {
    width: safeWidth,
    height: safeHeight,
    aspect,
    isMobile,
    viewWidth,
    viewHeight,
    homeScale,
    homeCenterY: -0.05 * viewHeight,
  }
}

function getTargetPose(pathname, width, height) {
  const { sphere } = getRouteConfig(pathname)
  const metrics = getViewportMetrics(width, height)

  if (pathname === '/') {
    return {
      x: 0,
      y: metrics.homeCenterY,
      scale: metrics.homeScale,
      dim: sphere.dim,
      scanStrength: sphere.scanStrength,
    }
  }

  return {
    x: metrics.isMobile ? sphere.mobileX * metrics.viewWidth * 0.34 : sphere.x * metrics.viewWidth * 0.25,
    y: metrics.isMobile ? sphere.mobileY * metrics.viewHeight * 0.35 : sphere.y * metrics.viewHeight * 0.26,
    scale: metrics.homeScale * sphere.scale,
    dim: sphere.dim,
    scanStrength: sphere.scanStrength,
  }
}

function createOrbitArc({ radius, startAngle, arcLength, segments, tiltX, tiltY, tiltZ, opacity }) {
  const curvePoints = []
  const positions = new Float32Array((segments + 1) * 3)
  const tAttr = new Float32Array(segments + 1)

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const angle = startAngle + t * arcLength
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    const z = 0
    curvePoints.push(new THREE.Vector3(x, y, z))
    positions[i * 3] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
    tAttr[i] = t
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aT', new THREE.BufferAttribute(tAttr, 1))

  const material = new THREE.ShaderMaterial({
    vertexShader: ORBIT_VERTEX_SHADER,
    fragmentShader: ORBIT_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uHead: { value: 0.2 },
      uAssemble: { value: 0 },
      uDim: { value: 1 },
      uScrollFade: { value: 1 },
      uArcOpacity: { value: opacity },
    },
  })

  const line = new THREE.Line(geometry, material)

  const beadPosition = new Float32Array([curvePoints[0].x, curvePoints[0].y, curvePoints[0].z])
  const beadGeometry = new THREE.BufferGeometry()
  beadGeometry.setAttribute('position', new THREE.BufferAttribute(beadPosition, 3))

  const beadMaterial = new THREE.ShaderMaterial({
    vertexShader: BEAD_VERTEX_SHADER,
    fragmentShader: BEAD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: 1 },
      uSize: { value: 13 },
      uAssemble: { value: 0 },
      uDim: { value: 1 },
      uScrollFade: { value: 1 },
    },
  })

  const bead = new THREE.Points(beadGeometry, beadMaterial)

  const group = new THREE.Group()
  group.rotation.set(tiltX, tiltY, tiltZ)
  group.add(line)
  group.add(bead)

  const updateHead = (headT) => {
    const wrapped = ((headT % 1) + 1) % 1
    material.uniforms.uHead.value = wrapped
    const angle = startAngle + wrapped * arcLength
    const attr = beadGeometry.getAttribute('position')
    attr.setXYZ(0, Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
    attr.needsUpdate = true
  }

  return {
    group,
    lineMaterial: material,
    beadMaterial,
    geometries: [geometry, beadGeometry],
    materials: [material, beadMaterial],
    updateHead,
  }
}

function buildParticleGeometry(count) {
  const positions = new Float32Array(count * 3)
  const sphereData = new Float32Array(count * 4)
  const scatter = new Float32Array(count * 3)
  const edgeData = new Float32Array(count * 4)
  const sizes = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const i3 = i * 3
    const i4 = i * 4

    // Uniform random distribution across the sphere surface
    const y0 = Math.random() * 2 - 1
    const theta = Math.random() * Math.PI * 2
    const speed = BASE_RISE_SPEED * (0.78 + Math.random() * 0.44)
    const seed = Math.random()

    sphereData[i4] = theta
    sphereData[i4 + 1] = y0
    sphereData[i4 + 2] = speed
    sphereData[i4 + 3] = seed

    const r = Math.sqrt(Math.max(0, 1 - y0 * y0))
    positions[i3] = r * Math.cos(theta)
    positions[i3 + 1] = y0
    positions[i3 + 2] = r * Math.sin(theta)

    // Pre-computed scatter coordinates for preloader-to-hero assembly
    const scatterRadius = 1.65 + Math.random() * 2.1
    const sTheta = Math.random() * Math.PI * 2
    const sPhi = Math.acos(2 * Math.random() - 1)
    scatter[i3] = scatterRadius * Math.sin(sPhi) * Math.cos(sTheta)
    scatter[i3 + 1] = scatterRadius * Math.cos(sPhi) * 0.9
    scatter[i3 + 2] = scatterRadius * Math.sin(sPhi) * Math.sin(sTheta)

    // Pre-computed target edge-field attributes for pure GPU scroll morphing
    edgeData[i4] = Math.random() < 0.5 ? -1 : 1
    edgeData[i4 + 1] = Math.random()
    edgeData[i4 + 2] = Math.random() - 0.5
    edgeData[i4 + 3] = Math.random()

    sizes[i] = 0.85 + Math.pow(Math.random(), 2.8) * 1.95
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aSphereData', new THREE.BufferAttribute(sphereData, 4))
  geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3))
  geometry.setAttribute('aEdgeData', new THREE.BufferAttribute(edgeData, 4))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.setAttribute('aTextTarget', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('aTextData', new THREE.BufferAttribute(new Float32Array(count * 4), 4))
  return geometry
}

function buildShuffledIndices(count) {
  const indices = new Int32Array(count)
  for (let i = 0; i < count; i++) indices[i] = i
  let seed = 13374209
  for (let i = count - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = seed % (i + 1)
    const tmp = indices[i]
    indices[i] = indices[j]
    indices[j] = tmp
  }
  return indices
}

export default function ElevationSphere({
  routePath,
  scrollMorphRef,
  ascentRef,
  onWebGLStatus,
  onReady,
  revealed,
  skipAssembly,
}) {
  const containerRef = useRef(null)
  const [fallback, setFallback] = useState(false)
  const routePathRef = useRef(routePath)
  const initWidth = typeof window !== 'undefined' ? window.innerWidth : 1366
  const initHeight = typeof window !== 'undefined' ? window.innerHeight : 768
  const poseRef = useRef(getTargetPose(routePath, initWidth, initHeight))
  const poseTweenRef = useRef(null)
  const assembleRef = useRef({ value: skipAssembly ? 1 : 0 })
  const assembleTweenRef = useRef(null)
  const renderOnceRef = useRef(null)
  const localMorphRef = useRef({ value: 0 })
  const activeMorphRef = scrollMorphRef ?? localMorphRef

  routePathRef.current = routePath

  useEffect(() => {
    const reduced = prefersReducedMotion()
    if (!revealed) return undefined

    if (skipAssembly || reduced) {
      assembleRef.current.value = 1
      renderOnceRef.current?.()
      return undefined
    }

    assembleTweenRef.current?.kill()
    assembleTweenRef.current = gsap.to(assembleRef.current, {
      value: 1,
      duration: 1.35,
      ease: MOTION_EASE,
    })

    return () => {
      assembleTweenRef.current?.kill()
    }
  }, [revealed, skipAssembly])

  useEffect(() => {
    const container = containerRef.current
    const width = container?.clientWidth || window.innerWidth
    const height = container?.clientHeight || window.innerHeight
    const target = getTargetPose(routePath, width, height)
    poseTweenRef.current?.kill()

    // Reset scroll-morph and any active text ascent cleanly when switching off the home landing page
    if (routePath !== '/') {
      if (ascentRef?.current?.state) {
        const s = ascentRef.current.state
        gsap.killTweensOf(s)
        s.active = 0
        s.form = 0
        s.sweep = -0.2
        s.returnProgress = 0
      }
      gsap.to(activeMorphRef.current, {
        value: 0,
        duration: prefersReducedMotion() ? 0 : 0.45,
        ease: MOTION_EASE,
        overwrite: true,
        onUpdate: () => {
          if (prefersReducedMotion()) renderOnceRef.current?.()
        },
      })
    }

    if (prefersReducedMotion()) {
      Object.assign(poseRef.current, target)
      renderOnceRef.current?.()
      return undefined
    }

    poseTweenRef.current = gsap.to(poseRef.current, {
      x: target.x,
      y: target.y,
      scale: target.scale,
      dim: target.dim,
      scanStrength: target.scanStrength,
      duration: SPHERE_GLIDE_DURATION,
      ease: MOTION_EASE,
      overwrite: true,
    })

    return () => {
      poseTweenRef.current?.kill()
    }
  }, [activeMorphRef, ascentRef, routePath])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setFallback(true)
      onWebGLStatus?.(false)
      onReady?.()
      return undefined
    }

    onWebGLStatus?.(true)

    const reduced = prefersReducedMotion()
    const isMobileInit = window.innerWidth < 768
    const pointCount = isMobileInit ? MOBILE_POINT_COUNT : DESKTOP_POINT_COUNT
    const maxTextPoints = isMobileInit ? MOBILE_TEXT_POINT_COUNT : DESKTOP_TEXT_POINT_COUNT
    const shuffledIndices = buildShuffledIndices(pointCount)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

    renderer.setPixelRatio(pixelRatio)
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.className = 'elevation-canvas'
    renderer.domElement.setAttribute('aria-hidden', 'true')
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(SPHERE_CAMERA_FOV, 1, 0.1, 24)
    camera.position.z = SPHERE_CAMERA_Z
    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    const spinGroup = new THREE.Group()
    rootGroup.add(spinGroup)

    const initMetrics = getViewportMetrics(window.innerWidth, window.innerHeight)

    const particleGeometry = buildParticleGeometry(pointCount)
    const particleMaterial = new THREE.ShaderMaterial({
      vertexShader: PARTICLES_VERTEX_SHADER,
      fragmentShader: PARTICLES_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: reduced ? 1.85 : 0 },
        uAssemble: { value: assembleRef.current.value },
        uScrollMorph: { value: activeMorphRef.current.value },
        uReducedMotion: { value: reduced ? 1 : 0 },
        uDim: { value: poseRef.current.dim },
        uScanStrength: { value: poseRef.current.scanStrength },
        uPixelRatio: { value: pixelRatio },
        uPointScale: { value: isMobileInit ? 1.4 : 1.15 },
        uSphereScale: { value: poseRef.current.scale },
        uViewHalfW: { value: initMetrics.viewWidth * 0.5 },
        uViewHalfH: { value: initMetrics.viewHeight * 0.5 },
        uIsMobile: { value: isMobileInit ? 1 : 0 },
        uMouseWorld: { value: new THREE.Vector3(99, 99, 0) },
        uMouseActive: { value: 0 },
        uSphereModel: { value: new THREE.Matrix4() },
        uTextActive: { value: 0 },
        uTextForm: { value: 0 },
        uTextSweep: { value: -0.2 },
        uTextReturn: { value: 0 },
      },
    })

    // Expose imperative bridge so HomeHero can upload offscreen-canvas text targets
    // directly into the existing WebGL context without creating another canvas.
    if (ascentRef?.current) {
      ascentRef.current.getMaxPoints = () => maxTextPoints
      ascentRef.current.applyTargets = (sampled) => {
        const targetAttr = particleGeometry.getAttribute('aTextTarget')
        const metaAttr = particleGeometry.getAttribute('aTextData')
        if (!targetAttr || !metaAttr) return

        const tArr = targetAttr.array
        const mArr = metaAttr.array
        // Clear previous assignments
        for (let k = 0; k < maxTextPoints; k++) {
          const pIdx = shuffledIndices[k]
          mArr[pIdx * 4 + 3] = 0
        }

        if (sampled && sampled.targets && sampled.meta && sampled.usedCount > 0) {
          const assignCount = Math.min(maxTextPoints, sampled.usedCount)
          const srcT = sampled.targets
          const srcM = sampled.meta
          for (let k = 0; k < assignCount; k++) {
            const pIdx = shuffledIndices[k]
            const s3 = k * 3
            const d3 = pIdx * 3
            tArr[d3] = srcT[s3]
            tArr[d3 + 1] = srcT[s3 + 1]
            tArr[d3 + 2] = srcT[s3 + 2]

            const s4 = k * 4
            const d4 = pIdx * 4
            mArr[d4] = srcM[s4]
            mArr[d4 + 1] = srcM[s4 + 1]
            mArr[d4 + 2] = srcM[s4 + 2]
            mArr[d4 + 3] = srcM[s4 + 3]
          }
        }

        targetAttr.needsUpdate = true
        metaAttr.needsUpdate = true
      }
    }

    const particles = new THREE.Points(particleGeometry, particleMaterial)
    particles.frustumCulled = false
    spinGroup.add(particles)

    const innerRimGeometry = new THREE.SphereGeometry(1.01, 64, 48)
    const innerRimMaterial = new THREE.ShaderMaterial({
      vertexShader: FRESNEL_VERTEX_SHADER,
      fragmentShader: FRESNEL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: {
        uPower: { value: 3.6 },
        uIntensity: { value: 0.42 },
        uAssemble: { value: assembleRef.current.value },
        uDim: { value: poseRef.current.dim },
        uScrollFade: { value: 1 },
        uColorInner: { value: new THREE.Color('#06380C') },
        uColorOuter: { value: new THREE.Color('#00FF0A') },
      },
    })
    rootGroup.add(new THREE.Mesh(innerRimGeometry, innerRimMaterial))

    const outerRimGeometry = new THREE.SphereGeometry(1.11, 64, 48)
    const outerRimMaterial = new THREE.ShaderMaterial({
      vertexShader: FRESNEL_VERTEX_SHADER,
      fragmentShader: FRESNEL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: {
        uPower: { value: 3.2 },
        uIntensity: { value: 0.24 },
        uAssemble: { value: assembleRef.current.value },
        uDim: { value: poseRef.current.dim },
        uScrollFade: { value: 1 },
        uColorInner: { value: new THREE.Color('#042408') },
        uColorOuter: { value: new THREE.Color('#0B5E15') },
      },
    })
    rootGroup.add(new THREE.Mesh(outerRimGeometry, outerRimMaterial))

    const orbitOne = createOrbitArc({
      radius: 1.07,
      startAngle: Math.PI * 0.08,
      arcLength: Math.PI * 0.96,
      segments: 120,
      tiltX: 0.36,
      tiltY: 0.28,
      tiltZ: -0.34,
      opacity: 0.34,
    })
    orbitOne.beadMaterial.uniforms.uPixelRatio.value = pixelRatio
    rootGroup.add(orbitOne.group)

    const orbitTwo = createOrbitArc({
      radius: 1.12,
      startAngle: Math.PI * 1.05,
      arcLength: Math.PI * 0.88,
      segments: 120,
      tiltX: -0.44,
      tiltY: -0.22,
      tiltZ: 0.42,
      opacity: 0.24,
    })
    orbitTwo.beadMaterial.uniforms.uPixelRatio.value = pixelRatio
    rootGroup.add(orbitTwo.group)

    const raycaster = new THREE.Raycaster()
    const mousePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.45)
    const pointerNdc = new THREE.Vector2(0, 0)
    const smoothedParallax = { x: 0, y: 0 }
    const targetParallax = { x: 0, y: 0 }
    const mouseWorldTarget = new THREE.Vector3(99, 99, 0)
    const mouseWorldCurrent = new THREE.Vector3(99, 99, 0)
    let mouseActiveTarget = 0
    let mouseActiveCurrent = 0

    const resize = () => {
      const width = Math.max(1, container.clientWidth)
      const height = Math.max(1, container.clientHeight)
      const metrics = getViewportMetrics(width, height)
      const pr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

      camera.aspect = metrics.aspect
      camera.position.z = SPHERE_CAMERA_Z
      camera.updateProjectionMatrix()

      renderer.setPixelRatio(pr)
      renderer.setSize(width, height, false)

      particleMaterial.uniforms.uPixelRatio.value = pr
      particleMaterial.uniforms.uPointScale.value = metrics.isMobile ? 1.4 : 1.15
      particleMaterial.uniforms.uViewHalfW.value = metrics.viewWidth * 0.5
      particleMaterial.uniforms.uViewHalfH.value = metrics.viewHeight * 0.5
      particleMaterial.uniforms.uIsMobile.value = metrics.isMobile ? 1 : 0
      orbitOne.beadMaterial.uniforms.uPixelRatio.value = pr
      orbitTwo.beadMaterial.uniforms.uPixelRatio.value = pr

      const target = getTargetPose(routePathRef.current, width, height)
      poseTweenRef.current?.kill()
      poseRef.current.x = target.x
      poseRef.current.y = target.y
      poseRef.current.scale = target.scale
      poseRef.current.dim = target.dim
      poseRef.current.scanStrength = target.scanStrength
    }

    const renderFrame = (elapsed) => {
      const assemble = assembleRef.current.value
      const pose = poseRef.current
      const morph = Math.max(0, Math.min(1, activeMorphRef.current.value))
      const sphereFade = reduced
        ? Math.max(0, 1 - morph)
        : 1 - THREE.MathUtils.smoothstep(morph, 0.02, 0.42)

      rootGroup.position.set(pose.x, pose.y, 0)
      rootGroup.scale.setScalar(pose.scale)

      particleMaterial.uniforms.uTime.value = elapsed
      particleMaterial.uniforms.uAssemble.value = assemble
      particleMaterial.uniforms.uScrollMorph.value = morph
      particleMaterial.uniforms.uDim.value = pose.dim
      particleMaterial.uniforms.uScanStrength.value = pose.scanStrength
      particleMaterial.uniforms.uSphereScale.value = pose.scale

      const ascentState = ascentRef?.current?.state
      particleMaterial.uniforms.uTextActive.value = ascentState ? ascentState.active : 0
      particleMaterial.uniforms.uTextForm.value = ascentState ? ascentState.form : 0
      particleMaterial.uniforms.uTextSweep.value = ascentState ? ascentState.sweep : -0.2
      particleMaterial.uniforms.uTextReturn.value = ascentState ? ascentState.returnProgress : 0

      innerRimMaterial.uniforms.uAssemble.value = assemble
      innerRimMaterial.uniforms.uDim.value = pose.dim
      innerRimMaterial.uniforms.uScrollFade.value = sphereFade
      outerRimMaterial.uniforms.uAssemble.value = assemble
      outerRimMaterial.uniforms.uDim.value = pose.dim
      outerRimMaterial.uniforms.uScrollFade.value = sphereFade

      orbitOne.lineMaterial.uniforms.uAssemble.value = assemble
      orbitOne.lineMaterial.uniforms.uDim.value = pose.dim
      orbitOne.lineMaterial.uniforms.uScrollFade.value = sphereFade
      orbitOne.beadMaterial.uniforms.uAssemble.value = assemble
      orbitOne.beadMaterial.uniforms.uDim.value = pose.dim
      orbitOne.beadMaterial.uniforms.uScrollFade.value = sphereFade

      orbitTwo.lineMaterial.uniforms.uAssemble.value = assemble
      orbitTwo.lineMaterial.uniforms.uDim.value = pose.dim
      orbitTwo.lineMaterial.uniforms.uScrollFade.value = sphereFade
      orbitTwo.beadMaterial.uniforms.uAssemble.value = assemble
      orbitTwo.beadMaterial.uniforms.uDim.value = pose.dim
      orbitTwo.beadMaterial.uniforms.uScrollFade.value = sphereFade

      orbitOne.updateHead(0.18 + elapsed * 0.14)
      orbitTwo.updateHead(0.62 + elapsed * 0.095)

      spinGroup.updateMatrixWorld()
      particleMaterial.uniforms.uSphereModel.value.copy(spinGroup.matrixWorld)

      renderer.render(scene, camera)
    }

    resize()
    renderFrame(reduced ? 1.85 : 0)
    onReady?.()

    // Also allow reduced-motion scroll handler to re-render the single crossfade frame
    renderOnceRef.current = () => {
      if (reduced) {
        renderFrame(1.85)
      }
    }

    // Listen to lightweight scroll-progress events when reduced motion is active
    const handleReducedScroll = () => {
      if (!reduced) return
      if (routePathRef.current === '/') {
        activeMorphRef.current.value = Math.max(
          0,
          Math.min(1, window.scrollY / Math.max(1, window.innerHeight)),
        )
      }
      renderFrame(1.85)
    }
    if (reduced) {
      window.addEventListener('scroll', handleReducedScroll, { passive: true })
    }

    const handleContextLost = (event) => {
      event.preventDefault()
      setFallback(true)
      onWebGLStatus?.(false)
    }
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false)

    const handlePointerMove = (event) => {
      if (reduced || event.pointerType !== 'mouse') return
      const rect = container.getBoundingClientRect()
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
      pointerNdc.set(nx, ny)
      targetParallax.x = nx
      targetParallax.y = ny
      mouseActiveTarget = 1

      raycaster.setFromCamera(pointerNdc, camera)
      const hit = raycaster.ray.intersectPlane(mousePlane, mouseWorldTarget)
      if (!hit) {
        mouseActiveTarget = 0
      }
    }

    const handlePointerLeave = () => {
      targetParallax.x = 0
      targetParallax.y = 0
      mouseActiveTarget = 0
    }

    window.addEventListener('resize', resize)
    if (!reduced) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      document.addEventListener('pointerleave', handlePointerLeave)
    }

    let rafId = 0
    let paused = document.hidden
    let disposed = false
    let elapsed = 0
    let lastTimestamp = performance.now()

    const tick = (now) => {
      if (disposed || paused) return
      const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000))
      lastTimestamp = now
      elapsed += dt

      spinGroup.rotation.y += dt * 0.11

      smoothedParallax.x += (targetParallax.x - smoothedParallax.x) * Math.min(1, dt * 4.5)
      smoothedParallax.y += (targetParallax.y - smoothedParallax.y) * Math.min(1, dt * 4.5)
      rootGroup.rotation.y = smoothedParallax.x * 0.14
      rootGroup.rotation.x = -smoothedParallax.y * 0.1

      mouseActiveCurrent += (mouseActiveTarget - mouseActiveCurrent) * Math.min(1, dt * 6)
      mouseWorldCurrent.lerp(mouseWorldTarget, Math.min(1, dt * 9))
      particleMaterial.uniforms.uMouseWorld.value.copy(mouseWorldCurrent)
      particleMaterial.uniforms.uMouseActive.value = mouseActiveCurrent

      orbitOne.group.rotation.z = -0.34 + Math.sin(elapsed * 0.25) * 0.04
      orbitTwo.group.rotation.z = 0.42 + Math.cos(elapsed * 0.2) * 0.04

      renderFrame(elapsed)
      rafId = window.requestAnimationFrame(tick)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        paused = true
        window.cancelAnimationFrame(rafId)
      } else if (!reduced && !disposed) {
        paused = false
        lastTimestamp = performance.now()
        rafId = window.requestAnimationFrame(tick)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    if (!reduced && !paused) {
      rafId = window.requestAnimationFrame(tick)
    }

    const onResizeReduced = () => {
      if (reduced && !disposed) {
        renderFrame(1.85)
      }
    }
    if (reduced) {
      window.addEventListener('resize', onResizeReduced)
    }

    return () => {
      disposed = true
      renderOnceRef.current = null
      if (ascentRef?.current) {
        ascentRef.current.applyTargets = null
      }
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('resize', onResizeReduced)
      window.removeEventListener('scroll', handleReducedScroll)
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerleave', handlePointerLeave)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false)

      particleGeometry.dispose()
      particleMaterial.dispose()
      innerRimGeometry.dispose()
      innerRimMaterial.dispose()
      outerRimGeometry.dispose()
      outerRimMaterial.dispose()
      orbitOne.geometries.forEach((g) => g.dispose())
      orbitOne.materials.forEach((m) => m.dispose())
      orbitTwo.geometries.forEach((g) => g.dispose())
      orbitTwo.materials.forEach((m) => m.dispose())
      renderer.renderLists?.dispose?.()
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [activeMorphRef, ascentRef, onReady, onWebGLStatus])

  const fallbackConfig = getRouteConfig(routePath).sphere

  return (
    <div
      className={`elevation-stage${fallback ? ' is-fallback' : ''}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {fallback && (
        <div
          className="elevation-fallback-sphere"
          style={{
            opacity: fallbackConfig.dim,
            transform: `translate(-50%, -50%) translate(${fallbackConfig.x * 24}vw, ${routePath === '/' ? '5vh' : `${-fallbackConfig.y * 22}vh`}) scale(${routePath === '/' ? 1 : fallbackConfig.scale})`,
          }}
        />
      )}
    </div>
  )
}
