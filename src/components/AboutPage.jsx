import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import PageShell from './PageShell.jsx'
import GlassPanel from './GlassPanel.jsx'
import { ABOUT_CONTENT, PROCESS_STEPS } from '../data/about.js'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const AUTO_STEP_INTERVAL_MS = 1350

export default function AboutPage() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [autoActive, setAutoActive] = useState(() => !prefersReducedMotion())

  const railRef = useRef(null)
  const beamRef = useRef(null)
  const beaconRef = useRef(null)
  const nodeRefs = useRef([])
  const stepButtonRefs = useRef([])
  const activeIndexRef = useRef(activeIndex)

  activeIndexRef.current = activeIndex

  const syncBeam = useCallback((index, immediate = false) => {
    const rail = railRef.current
    const beam = beamRef.current
    const beacon = beaconRef.current
    const firstNode = nodeRefs.current[0]
    const lastNode = nodeRefs.current[PROCESS_STEPS.length - 1]
    const node = nodeRefs.current[index]

    if (!rail || !beam || !beacon || !firstNode || !lastNode || !node) return

    const trackRect = rail.parentElement.getBoundingClientRect()
    const firstRect = firstNode.getBoundingClientRect()
    const lastRect = lastNode.getBoundingClientRect()
    const nodeRect = node.getBoundingClientRect()

    const topPx = lastRect.top + lastRect.height / 2 - trackRect.top
    const bottomPx = trackRect.bottom - (firstRect.top + firstRect.height / 2)
    rail.style.top = `${topPx}px`
    rail.style.bottom = `${bottomPx}px`

    const railHeight = Math.max(
      1,
      firstRect.top + firstRect.height / 2 - (lastRect.top + lastRect.height / 2),
    )
    const nodeCenterY = nodeRect.top + nodeRect.height / 2
    const fillPx = Math.max(0, Math.min(railHeight, firstRect.top + firstRect.height / 2 - nodeCenterY))
    const scaleY = fillPx / railHeight
    const beaconOffsetY = -fillPx

    if (immediate || prefersReducedMotion()) {
      gsap.set(beam, { scaleY })
      gsap.set(beacon, { y: beaconOffsetY })
      return
    }

    gsap.to(beam, {
      scaleY,
      duration: MOTION_DURATION.slow,
      ease: MOTION_EASE,
      overwrite: true,
    })
    gsap.to(beacon, {
      y: beaconOffsetY,
      duration: MOTION_DURATION.slow,
      ease: MOTION_EASE,
      overwrite: true,
    })
  }, [])

  // Climb automatically from Discover (01) -> Launch (04) once on visit until user interacts
  useEffect(() => {
    if (!autoActive || prefersReducedMotion()) return undefined

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= PROCESS_STEPS.length - 1) {
          setAutoActive(false)
          return prev
        }
        return prev + 1
      })
    }, AUTO_STEP_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [autoActive])

  // Move green light smoothly to active step node
  useLayoutEffect(() => {
    syncBeam(activeIndex, false)
  }, [activeIndex, syncBeam])

  // Re-measure cleanly on layout changes / resize
  useEffect(() => {
    const rail = railRef.current
    if (!rail) return undefined

    const resync = () => syncBeam(activeIndexRef.current, true)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resync) : null
    observer?.observe(rail)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(resync)
    }
    window.addEventListener('resize', resync)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', resync)
    }
  }, [syncBeam])

  const selectStep = (index) => {
    setAutoActive(false)
    setActiveIndex(index)
  }

  const handleKeyDown = (event, index) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      event.preventDefault()
      const next = Math.min(PROCESS_STEPS.length - 1, index + 1)
      selectStep(next)
      stepButtonRefs.current[next]?.focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const prev = Math.max(0, index - 1)
      selectStep(prev)
      stepButtonRefs.current[prev]?.focus()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectStep(index)
    }
  }

  return (
    <PageShell heading={ABOUT_CONTENT.heading} intro={ABOUT_CONTENT.intro} className="about-page">
      <GlassPanel className="process-track-panel">
        <div className="process-track">
          <div className="process-rail" ref={railRef} aria-hidden="true">
            <span className="process-beam" ref={beamRef} />
            <span className="process-beacon" ref={beaconRef} />
          </div>

          <ol className="process-steps" aria-label="Our process">
            {PROCESS_STEPS.map((step, index) => {
              const isActive = index === activeIndex
              const isReached = index <= activeIndex

              return (
                <li
                  key={step.id}
                  className={`process-step${isActive ? ' is-active' : ''}${isReached ? ' is-reached' : ''}`}
                >
                  <button
                    type="button"
                    ref={(el) => {
                      stepButtonRefs.current[index] = el
                    }}
                    className="process-step-btn"
                    aria-expanded={isActive}
                    onPointerEnter={() => selectStep(index)}
                    onFocus={() => selectStep(index)}
                    onClick={() => selectStep(index)}
                    onKeyDown={(event) => handleKeyDown(event, index)}
                  >
                    <span
                      className="process-node"
                      ref={(el) => {
                        nodeRefs.current[index] = el
                      }}
                      aria-hidden="true"
                    />
                    <span className="process-step-body">
                      <span className="process-step-head">
                        <span className="process-step-num" aria-hidden="true">
                          {step.number}
                        </span>
                        <span className="process-step-title">{step.title}</span>
                      </span>
                      <span className="process-step-collapse">
                        <span className="process-step-line">{step.line}</span>
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      </GlassPanel>
    </PageShell>
  )
}
