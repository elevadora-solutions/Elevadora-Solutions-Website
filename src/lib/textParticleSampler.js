/**
 * Samples crisp particle target positions from text rendered on an offscreen canvas.
 * Maps pixel positions directly into Three.js world space aligned with the DOM element's
 * bounding rect so assembled particles match the HTML reveal line-for-line.
 */

const DEFAULT_CAMERA_FOV_DEG = 40
const DEFAULT_CAMERA_Z = 5.0

function getWorldUnitsPerPixel(viewportHeight) {
  const safeHeight = Math.max(1, viewportHeight)
  const fovRad = (DEFAULT_CAMERA_FOV_DEG * Math.PI) / 180
  const viewHeight = 2 * DEFAULT_CAMERA_Z * Math.tan(fovRad / 2)
  return viewHeight / safeHeight
}

/**
 * Draws a single line of text with explicit character tracking onto a 2D context.
 * Avoids relying on CanvasRenderingContext2D.letterSpacing (inconsistent across browsers).
 */
function measureTrackedLine(ctx, text, letterSpacing) {
  if (!text) return 0
  let total = 0
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width
    if (i < text.length - 1) total += letterSpacing
  }
  return total
}

function drawTrackedLine(ctx, text, centerX, centerY, letterSpacing) {
  if (!text) return
  const width = measureTrackedLine(ctx, text, letterSpacing)
  let x = centerX - width / 2
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    ctx.fillText(ch, x, centerY)
    x += ctx.measureText(ch).width + (i < text.length - 1 ? letterSpacing : 0)
  }
}

/**
 * Deterministic PRNG (Mulberry32) so particle sampling stays crisp and balanced across runs.
 */
function createSeededRandom(seed) {
  let s = seed >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Sample particle positions inside a DOM text element's screen rectangle.
 *
 * Returns:
 * - `targets`: Float32Array (maxPoints * 3) world-space x, y, z positions at z ≈ 0
 * - `meta`: Float32Array (maxPoints * 4)
 *     x: normalized X inside text box (0..1)
 *     y: normalized Y inside text box (0 = bottom, 1 = top)
 *     z: stagger seed (0..1)
 *     w: role (0 = unused/non-text, 0.01..0.62 = dissolves on sweep, 0.62..1.0 = leftover dot)
 * - `usedCount`: number of particles assigned to text shapes
 */
export function sampleTextParticles({
  lines,
  fontFamily,
  fontWeight = 700,
  fontSizePx,
  letterSpacingPx = 0,
  lineHeightPx,
  rect,
  viewportWidth,
  viewportHeight,
  maxPoints = 4200,
}) {
  if (typeof document === 'undefined' || !rect || rect.width < 4 || rect.height < 4) {
    return null
  }

  const cleanLines = Array.isArray(lines) ? lines.filter(Boolean) : [String(lines || '')]
  if (cleanLines.length === 0) return null

  const safeViewportW = Math.max(1, viewportWidth || window.innerWidth)
  const safeViewportH = Math.max(1, viewportHeight || window.innerHeight)

  // Oversample slightly up to 2x for crisp glyph edges while keeping canvas fast
  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
  const padX = Math.ceil(fontSizePx * 0.25)
  const padY = Math.ceil(fontSizePx * 0.3)
  const logicalW = Math.ceil(rect.width + padX * 2)
  const logicalH = Math.ceil(rect.height + padY * 2)

  // Clamp canvas size to stay lightweight on huge ultrawide screens
  const maxDim = 1400
  const scaleDown = Math.min(1, maxDim / Math.max(logicalW * dpr, logicalH * dpr, 1))
  const renderScale = dpr * scaleDown

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(logicalW * renderScale))
  canvas.height = Math.max(1, Math.round(logicalH * renderScale))

  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  ctx.scale(renderScale, renderScale)
  ctx.clearRect(0, 0, logicalW, logicalH)
  ctx.fillStyle = '#ffffff'
  ctx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`

  const effectiveLineHeight = lineHeightPx || fontSizePx * 1.12
  const totalBlockHeight = effectiveLineHeight * cleanLines.length
  const startCenterY = logicalH / 2 - totalBlockHeight / 2 + effectiveLineHeight / 2

  for (let i = 0; i < cleanLines.length; i++) {
    drawTrackedLine(
      ctx,
      cleanLines[i],
      logicalW / 2,
      startCenterY + i * effectiveLineHeight,
      letterSpacingPx,
    )
  }

  let imageData
  try {
    imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  } catch {
    return null
  }

  const { data, width: cw, height: ch } = imageData
  const alphaThreshold = 96

  // First pass: find tight glyph bounds (px) and collect lit pixel coordinates
  let minPx = cw
  let maxPx = 0
  let minPy = ch
  let maxPy = 0
  const litPixels = []

  // Adaptive stride so very thick large letters still collect fast & evenly
  const stride = Math.max(1, Math.round(renderScale))

  for (let py = 0; py < ch; py += stride) {
    const rowOffset = py * cw * 4
    for (let px = 0; px < cw; px += stride) {
      const a = data[rowOffset + px * 4 + 3]
      if (a >= alphaThreshold) {
        litPixels.push(px, py)
        if (px < minPx) minPx = px
        if (px > maxPx) maxPx = px
        if (py < minPy) minPy = py
        if (py > maxPy) maxPy = py
      }
    }
  }

  const pixelCount = litPixels.length / 2
  if (pixelCount === 0) return null

  // If sparse, retry with stride=1 for thin mobile strokes
  if (pixelCount < maxPoints * 0.45 && stride > 1) {
    litPixels.length = 0
    minPx = cw
    maxPx = 0
    minPy = ch
    maxPy = 0
    for (let py = 0; py < ch; py++) {
      const rowOffset = py * cw * 4
      for (let px = 0; px < cw; px++) {
        if (data[rowOffset + px * 4 + 3] >= alphaThreshold) {
          litPixels.push(px, py)
          if (px < minPx) minPx = px
          if (px > maxPx) maxPx = px
          if (py < minPy) minPy = py
          if (py > maxPy) maxPy = py
        }
      }
    }
  }

  const totalLit = litPixels.length / 2
  if (totalLit === 0) return null

  const rand = createSeededRandom(20261229)
  const usedCount = Math.min(maxPoints, totalLit)
  const targets = new Float32Array(usedCount * 3)
  const meta = new Float32Array(usedCount * 4)

  const unitsPerPx = getWorldUnitsPerPixel(safeViewportH)
  const rectCenterX = rect.left + rect.width / 2
  const rectCenterY = rect.top + rect.height / 2

  const glyphSpanX = Math.max(1, maxPx - minPx)
  const glyphSpanY = Math.max(1, maxPy - minPy)

  // Shuffle indices evenly across lit pixels (Fisher-Yates partial sample)
  const order = new Int32Array(totalLit)
  for (let i = 0; i < totalLit; i++) order[i] = i
  for (let i = 0; i < usedCount; i++) {
    const j = i + Math.floor(rand() * (totalLit - i))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }

  for (let i = 0; i < usedCount; i++) {
    const litIdx = order[i]
    const rawPx = litPixels[litIdx * 2]
    const rawPy = litPixels[litIdx * 2 + 1]

    // Convert canvas pixel back to logical CSS viewport pixel
    const localCssX = rawPx / renderScale - logicalW / 2
    const localCssY = rawPy / renderScale - logicalH / 2

    // Tiny sub-pixel jitter breaks up visible scanline aliasing
    const jitterX = (rand() - 0.5) * 0.65
    const jitterY = (rand() - 0.5) * 0.65

    const vpX = rectCenterX + localCssX + jitterX
    const vpY = rectCenterY + localCssY + jitterY

    const worldX = (vpX - safeViewportW / 2) * unitsPerPx
    const worldY = (safeViewportH / 2 - vpY) * unitsPerPx
    const worldZ = (rand() - 0.5) * 0.08

    const i3 = i * 3
    targets[i3] = worldX
    targets[i3 + 1] = worldY
    targets[i3 + 2] = worldZ

    const nx = (rawPx - minPx) / glyphSpanX
    // 0 at bottom of glyphs, 1 at top — matches bottom-to-top light line sweep
    const ny = 1 - (rawPy - minPy) / glyphSpanY
    const stagger = rand()
    // role in [0.02, 1.0]: > 0.62 remain as "leftover dots" that fall back into sphere
    const role = 0.02 + rand() * 0.98

    const i4 = i * 4
    meta[i4] = nx
    meta[i4 + 1] = ny
    meta[i4 + 2] = stagger
    meta[i4 + 3] = role
  }

  return {
    targets,
    meta,
    usedCount,
  }
}

/**
 * Waits for Sora Variable (700) and document.fonts.ready with a safe timeout fallback.
 */
export async function waitForAscentFonts(timeoutMs = 2200) {
  if (typeof document === 'undefined' || !document.fonts) return
  const loadPromise = Promise.allSettled([
    document.fonts.load('700 48px "Sora Variable"'),
    document.fonts.load('600 14px "Sora Variable"'),
    document.fonts.ready,
  ])
  const timeoutPromise = new Promise((resolve) => {
    window.setTimeout(resolve, timeoutMs)
  })
  await Promise.race([loadPromise, timeoutPromise])
}
