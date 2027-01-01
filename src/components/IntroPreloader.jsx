import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const MINIMUM_DURATION_MS = 2400
const MAXIMUM_DURATION_MS = 4000
const OUTLINE_DURATION = 0.9
const FILL_START_Y = 766
const FILL_END_Y = 274
const FILL_HEIGHT = FILL_START_Y - FILL_END_Y
const LINE_HEIGHT = 4
const SVG_NS = 'http://www.w3.org/2000/svg'

function createSvgElement(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag)
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, String(value))
  })
  return element
}

function createElevatorLayers(svg, letterPaths) {
  const uniqueId = Math.random().toString(36).slice(2, 9)
  const clipId = `elevadora-letter-clip-${uniqueId}`
  const glowId = `elevadora-line-glow-${uniqueId}`

  let defs = svg.querySelector('defs')
  const createdDefs = !defs
  if (!defs) {
    defs = createSvgElement('defs')
    svg.insertBefore(defs, svg.firstChild)
  }

  const clip = createSvgElement('clipPath', {
    id: clipId,
    clipPathUnits: 'userSpaceOnUse',
  })

  letterPaths.forEach((path) => {
    const clone = path.cloneNode(false)
    clone.removeAttribute('class')
    clone.removeAttribute('stroke')
    clone.setAttribute('fill', '#fff')
    clip.appendChild(clone)
  })
  defs.appendChild(clip)

  const filter = createSvgElement('filter', {
    id: glowId,
    x: '-10%',
    y: '-200%',
    width: '120%',
    height: '500%',
  })
  filter.appendChild(createSvgElement('feGaussianBlur', { stdDeviation: '5', result: 'blur' }))
  const merge = createSvgElement('feMerge')
  merge.appendChild(createSvgElement('feMergeNode', { in: 'blur' }))
  merge.appendChild(createSvgElement('feMergeNode', { in: 'SourceGraphic' }))
  filter.appendChild(merge)
  defs.appendChild(filter)

  const group = createSvgElement('g', {
    class: 'elevator-layers',
    'clip-path': `url(#${clipId})`,
  })

  const fillRect = createSvgElement('rect', {
    class: 'elevator-fill',
    x: '250',
    y: String(FILL_START_Y),
    width: '525',
    height: String(FILL_HEIGHT + 16),
    fill: '#FFFFFF',
  })

  const glowLine = createSvgElement('rect', {
    class: 'elevator-light-line',
    x: '250',
    y: String(FILL_START_Y - LINE_HEIGHT / 2),
    width: '525',
    height: String(LINE_HEIGHT),
    fill: '#00FF0A',
    filter: `url(#${glowId})`,
    opacity: '0',
  })

  group.appendChild(fillRect)
  group.appendChild(glowLine)
  svg.insertBefore(group, letterPaths[0])

  return {
    fillRect,
    glowLine,
    cleanup() {
      group.remove()
      clip.remove()
      filter.remove()
      if (createdDefs && defs.childNodes.length === 0) defs.remove()
    },
  }
}

function getLetterPathStyles(letterPaths) {
  return letterPaths.map((path) => ({
    fill: path.getAttribute('fill'),
    stroke: path.getAttribute('stroke'),
    strokeWidth: path.getAttribute('stroke-width'),
    strokeLinejoin: path.getAttribute('stroke-linejoin'),
    strokeLinecap: path.getAttribute('stroke-linecap'),
    dasharray: path.style.strokeDasharray,
    dashoffset: path.style.strokeDashoffset,
  }))
}

function restoreLetterPaths(letterPaths, originalStyles) {
  letterPaths.forEach((path, index) => {
    const orig = originalStyles[index]
    if (orig.fill !== null) path.setAttribute('fill', orig.fill)
    else path.removeAttribute('fill')
    if (orig.stroke !== null) path.setAttribute('stroke', orig.stroke)
    else path.removeAttribute('stroke')
    if (orig.strokeWidth !== null) path.setAttribute('stroke-width', orig.strokeWidth)
    else path.removeAttribute('stroke-width')
    if (orig.strokeLinejoin !== null) path.setAttribute('stroke-linejoin', orig.strokeLinejoin)
    else path.removeAttribute('stroke-linejoin')
    if (orig.strokeLinecap !== null) path.setAttribute('stroke-linecap', orig.strokeLinecap)
    else path.removeAttribute('stroke-linecap')
    path.style.strokeDasharray = orig.dasharray
    path.style.strokeDashoffset = orig.dashoffset
    gsap.set(path, { clearProps: 'fill,stroke,strokeWidth,strokeLinejoin,strokeLinecap' })
  })
}

function Counter({ value }) {
  const reelRefs = useRef([])
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const digits = String(clamped).padStart(3, '0').split('').map(Number)

  useLayoutEffect(() => {
    reelRefs.current.forEach((reel, index) => {
      if (!reel) return
      gsap.to(reel, {
        yPercent: -digits[index] * 10,
        duration: MOTION_DURATION.fast,
        ease: MOTION_EASE,
        overwrite: true,
      })
    })
  }, [digits[0], digits[1], digits[2]])

  return (
    <div
      className={`preloader-counter${clamped === 100 ? ' has-hundreds' : ''}`}
      role="status"
      aria-label="Loading Elevadora Solutions"
      aria-live="off"
    >
      <span className="counter-reels" aria-hidden="true">
        {[0, 1, 2].map((column) => (
          <span className={`counter-window counter-window-${column}`} key={column}>
            <span
              className="counter-reel"
              ref={(element) => {
                reelRefs.current[column] = element
              }}
            >
              {Array.from({ length: 10 }, (_, digit) => (
                <span key={digit}>{digit}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </div>
  )
}

export default function IntroPreloader({
  logoRef,
  overlayRef,
  pulseRef,
  wordmarkRef,
  sceneReady,
  onLanding,
  onFinished,
}) {
  const [progress, setProgress] = useState(0)
  const readoutRef = useRef(null)

  useLayoutEffect(() => {
    const overlay = overlayRef.current
    const logo = logoRef.current
    const pulse = pulseRef.current
    const wordmark = wordmarkRef.current
    const readout = readoutRef.current
    const svg = logo?.querySelector('svg')
    const letterPaths = svg ? [...svg.querySelectorAll('.mark-letter')] : []
    const arc = svg?.querySelector('.mark-arc')

    if (!overlay || !logo || !svg || letterPaths.length === 0 || !arc) {
      onLanding()
      onFinished()
      return undefined
    }

    let alive = true

    if (prefersReducedMotion()) {
      flushSync(onLanding)
      gsap.set(logo, { clearProps: 'transform,opacity,visibility' })
      if (wordmark) gsap.set(wordmark, { autoAlpha: 1, x: 0 })
      const fadeTween = gsap.to(overlay, {
        opacity: 0,
        duration: 0.3,
        ease: MOTION_EASE,
        onComplete: () => {
          if (alive) onFinished()
        },
      })
      return () => {
        alive = false
        fadeTween.kill()
      }
    }

    const originalLetterStyles = getLetterPathStyles(letterPaths)
    const layers = createElevatorLayers(svg, letterPaths)
    const startedAt = performance.now()
    const completed = new Set()
    const proxy = { value: 0 }
    let outlineDone = false
    let fillVisualDone = false
    let arcStarted = false
    let arcDone = false
    let handoffStarted = false
    let forceTimer
    let handoffTimer
    let progressTween
    let arcTimeline
    let handoffFlip
    let revealDelay
    let revealTween
    let wordmarkTween
    let readoutTween
    let lastDisplayed = -1

    gsap.set(letterPaths, {
      fill: 'transparent',
      stroke: '#00FF0A',
      strokeWidth: 3.5,
      strokeLinejoin: 'round',
      strokeLinecap: 'round',
    })
    letterPaths.forEach((path) => {
      const length = path.getTotalLength()
      path.style.strokeDasharray = `${length}`
      path.style.strokeDashoffset = `${length}`
    })

    gsap.set(arc, {
      autoAlpha: 0,
      transformOrigin: '60% 35%',
      x: 18,
      y: -14,
      scale: 0.72,
      rotation: -10,
    })

    if (pulse) {
      gsap.set(pulse, { autoAlpha: 0, xPercent: -50, yPercent: -50, scale: 0.2 })
    }

    const applyElevator = (pct) => {
      const ratio = Math.max(0, Math.min(1, pct / 100))
      const topY = FILL_START_Y - FILL_HEIGHT * ratio
      layers.fillRect.setAttribute('y', String(topY))
      layers.glowLine.setAttribute('y', String(topY - LINE_HEIGHT / 2))

      const rounded = Math.round(pct)
      if (rounded !== lastDisplayed) {
        lastDisplayed = rounded
        setProgress(rounded)
      }
    }

    const startReveal = () => {
      if (!alive) return
      const supportsMask =
        CSS.supports('mask-image', 'radial-gradient(circle, transparent, black)') ||
        CSS.supports('-webkit-mask-image', 'radial-gradient(circle, transparent, black)')

      if (!supportsMask) {
        revealTween = gsap.to(overlay, {
          opacity: 0,
          duration: MOTION_DURATION.standard,
          ease: MOTION_EASE,
          onComplete: () => {
            if (alive) onFinished()
          },
        })
        return
      }

      const maxRadius = Math.ceil(Math.hypot(window.innerWidth / 2, window.innerHeight / 2)) + 24
      revealTween = gsap.to(overlay, {
        '--reveal-radius': `${maxRadius}px`,
        duration: MOTION_DURATION.slow,
        ease: MOTION_EASE,
        onComplete: () => {
          if (alive) onFinished()
        },
      })
    }

    const startHandoff = () => {
      if (!alive || handoffStarted || !arcDone) return
      handoffStarted = true

      layers.cleanup()
      restoreLetterPaths(letterPaths, originalLetterStyles)
      gsap.set(arc, { clearProps: 'transform,opacity,visibility' })

      if (readout) {
        readoutTween = gsap.to(readout, {
          opacity: 0,
          y: 6,
          duration: MOTION_DURATION.fast,
          ease: MOTION_EASE,
        })
      }

      const fromRect = logo.getBoundingClientRect()
      const state = Flip.getState(logo)
      flushSync(onLanding)
      const toRect = logo.getBoundingClientRect()

      // Gentle bezier arc sweeping smoothly leftward then rising into the top-left slot
      const bowX = Math.min(72, Math.max(18, Math.abs(fromRect.left - toRect.left) * 0.22))
      gsap.set(logo, { zIndex: 70 })

      handoffFlip = Flip.from(state, {
        duration: MOTION_DURATION.slow,
        ease: MOTION_EASE,
        scale: true,
        absolute: true,
        onUpdate() {
          const p = this.progress()
          const currentScale = Number(gsap.getProperty(logo, 'scaleX')) || 1
          const offsetX = -Math.sin(p * Math.PI) * (bowX / currentScale)
          gsap.set(svg, { x: offsetX })
        },
        onComplete: () => {
          gsap.set(svg, { clearProps: 'transform' })
          gsap.set(logo, { clearProps: 'zIndex' })
        },
      })

      if (wordmark) {
        wordmarkTween = gsap.fromTo(
          wordmark,
          { autoAlpha: 0, x: -12 },
          { autoAlpha: 1, x: 0, duration: MOTION_DURATION.standard, delay: 0.16, ease: MOTION_EASE },
        )
      }

      revealDelay = gsap.delayedCall(0.08, startReveal)
    }

    const maybeHandoff = () => {
      if (!alive || !arcDone || handoffStarted) return
      const remaining = Math.max(0, MINIMUM_DURATION_MS - (performance.now() - startedAt))
      window.clearTimeout(handoffTimer)
      handoffTimer = window.setTimeout(startHandoff, remaining)
    }

    const startArcSnap = () => {
      if (!alive || arcStarted || !outlineDone || !fillVisualDone) return
      arcStarted = true

      gsap.to(layers.glowLine, {
        opacity: 0,
        duration: MOTION_DURATION.fast,
        ease: MOTION_EASE,
      })

      arcTimeline = gsap.timeline({
        onComplete: () => {
          arcDone = true
          maybeHandoff()
        },
      })

      arcTimeline.to(arc, {
        autoAlpha: 1,
        x: 0,
        y: 0,
        scale: 1.1,
        rotation: 2,
        duration: 0.24,
        ease: 'back.out(2.2)',
      })
      arcTimeline.to(arc, {
        scale: 1,
        rotation: 0,
        duration: MOTION_DURATION.fast,
        ease: MOTION_EASE,
      })

      if (pulse) {
        arcTimeline.fromTo(
          pulse,
          { autoAlpha: 0.85, xPercent: -50, yPercent: -50, scale: 0.2 },
          { autoAlpha: 0, scale: 2.35, duration: MOTION_DURATION.standard, ease: MOTION_EASE },
          '<+0.06',
        )
      }
    }

    const driveFillToTarget = (forced = false) => {
      if (!alive || !outlineDone) return
      const target = (completed.size / 2) * 100
      const elapsed = performance.now() - startedAt
      const distance = Math.max(0, target - proxy.value)
      if (distance <= 0.01 && target < 100) return

      let duration
      if (forced) {
        duration = 0.22
      } else if (target === 100) {
        const timeLeftForMin = Math.max(0, MINIMUM_DURATION_MS - elapsed - 450) / 1000
        duration = Math.max(0.65, Math.min(1.15, timeLeftForMin))
      } else {
        duration = 0.55
      }

      gsap.to(layers.glowLine, {
        opacity: target > 0 ? 1 : 0,
        duration: MOTION_DURATION.fast,
        ease: MOTION_EASE,
        overwrite: true,
      })

      progressTween?.kill()
      progressTween = gsap.to(proxy, {
        value: target,
        duration,
        ease: MOTION_EASE,
        onUpdate: () => {
          applyElevator(proxy.value)
        },
        onComplete: () => {
          applyElevator(target)
          if (target >= 100) {
            fillVisualDone = true
            startArcSnap()
          }
        },
      })
    }

    const markTaskDone = (name, forced = false) => {
      if (!alive || completed.has(name)) return
      completed.add(name)
      driveFillToTarget(forced)
    }

    const outline = gsap.timeline({
      onComplete: () => {
        outlineDone = true
        driveFillToTarget(false)
      },
    })

    outline.fromTo(
      letterPaths,
      { strokeDashoffset: (_, path) => path.getTotalLength() },
      {
        strokeDashoffset: 0,
        duration: OUTLINE_DURATION,
        ease: MOTION_EASE,
        stagger: 0.04,
      },
    )

    const fontReadiness =
      document.fonts && document.fonts.load
        ? Promise.all([
            document.fonts.load('400 16px "Manrope Variable"'),
            document.fonts.load('500 16px "Sora Variable"'),
            document.fonts.ready,
          ])
        : Promise.resolve()

    fontReadiness.then(
      () => markTaskDone('fonts'),
      () => markTaskDone('fonts'),
    )

    Promise.resolve(sceneReady).then(
      () => markTaskDone('scene'),
      () => markTaskDone('scene'),
    )

    forceTimer = window.setTimeout(() => {
      outlineDone = true
      outline.progress(1)
      markTaskDone('fonts', true)
      markTaskDone('scene', true)
    }, MAXIMUM_DURATION_MS)

    return () => {
      alive = false
      window.clearTimeout(forceTimer)
      window.clearTimeout(handoffTimer)
      outline.kill()
      progressTween?.kill()
      arcTimeline?.kill()
      handoffFlip?.kill()
      revealDelay?.kill()
      revealTween?.kill()
      wordmarkTween?.kill()
      readoutTween?.kill()
      gsap.killTweensOf([svg, logo, overlay, pulse, wordmark, readout, arc, ...letterPaths])
      layers.cleanup()
      restoreLetterPaths(letterPaths, originalLetterStyles)
      gsap.set(arc, { clearProps: 'transform,opacity,visibility' })
      gsap.set(svg, { clearProps: 'transform' })
      gsap.set(logo, { clearProps: 'zIndex' })
    }
  }, [logoRef, onFinished, onLanding, overlayRef, pulseRef, sceneReady, wordmarkRef])

  return (
    <div className="intro-overlay" ref={overlayRef} aria-hidden="true">
      <div className="intro-pulse" ref={pulseRef} />
      <div className="intro-loader-readout" ref={readoutRef}>
        <Counter value={progress} />
      </div>
    </div>
  )
}
