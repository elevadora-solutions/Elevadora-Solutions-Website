import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import PageShell from './PageShell.jsx'
import GlassPanel from './GlassPanel.jsx'
import { PROJECTS } from '../data/projects.js'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const SWIPE_THRESHOLD_PX = 48
const FLICK_DISTANCE_PX = 28
const FLICK_TIME_MS = 220

function getRelativeOffset(index, activeIndex, total) {
  let offset = index - activeIndex
  if (total > 2) {
    if (offset > total / 2) offset -= total
    if (offset < -total / 2) offset += total
  }
  return offset
}

function getHostname(url) {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default function WorkPage() {
  const total = PROJECTS.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  const dragStateRef = useRef({
    active: false,
    horizontal: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    dx: 0,
    didSwipe: false,
  })
  const sweepRefs = useRef([])
  const mediaRefs = useRef([])
  const hasChangedRef = useRef(false)

  const goTo = useCallback(
    (nextIndex) => {
      if (total <= 1) return
      hasChangedRef.current = true
      setActiveIndex(((nextIndex % total) + total) % total)
    },
    [total],
  )

  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo])
  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo])

  // Smooth depth + light-sweep sheen on active browser frame transition
  useLayoutEffect(() => {
    if (!hasChangedRef.current || prefersReducedMotion()) return undefined

    const sweep = sweepRefs.current[activeIndex]
    const media = mediaRefs.current[activeIndex]
    const tweens = []

    if (media) {
      tweens.push(
        gsap.fromTo(
          media,
          { scale: 1.05 },
          {
            scale: 1,
            duration: MOTION_DURATION.slow,
            ease: MOTION_EASE,
            overwrite: true,
            clearProps: 'transform',
          },
        ),
      )
    }

    if (sweep) {
      tweens.push(
        gsap.fromTo(
          sweep,
          { xPercent: -120, opacity: 0.9 },
          {
            xPercent: 120,
            opacity: 0,
            duration: 0.78,
            ease: MOTION_EASE,
            overwrite: true,
          },
        ),
      )
    }

    return () => {
      tweens.forEach((t) => t.kill())
    }
  }, [activeIndex])

  const handlePointerDown = (event) => {
    if (total <= 1) return
    if (event.target.closest('a, button')) return
    dragStateRef.current = {
      active: true,
      horizontal: false,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      dx: 0,
      didSwipe: false,
    }
  }

  const handlePointerMove = (event) => {
    const drag = dragStateRef.current
    if (!drag.active) return

    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY

    if (!drag.horizontal) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (Math.abs(dx) <= Math.abs(dy)) {
        drag.active = false
        return
      }
      drag.horizontal = true
      setIsDragging(true)
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }

    drag.dx = dx
    setDragOffset(Math.max(-140, Math.min(140, dx * 0.48)))
  }

  const finishDrag = (event) => {
    const drag = dragStateRef.current
    if (!drag.active && !drag.horizontal) return

    const elapsed = performance.now() - drag.startTime
    const isFlick = Math.abs(drag.dx) >= FLICK_DISTANCE_PX && elapsed <= FLICK_TIME_MS

    if (drag.horizontal && (Math.abs(drag.dx) >= SWIPE_THRESHOLD_PX || isFlick)) {
      drag.didSwipe = true
      if (drag.dx < 0) goNext()
      else goPrev()
    }

    if (drag.horizontal) {
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    }

    drag.active = false
    drag.horizontal = false
    drag.dx = 0
    setIsDragging(false)
    setDragOffset(0)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goPrev()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      goNext()
    }
  }

  const activeProject = PROJECTS[activeIndex]

  return (
    <PageShell heading="Selected work" className="work-page">
      <section
        className="work-showcase"
        aria-roledescription="carousel"
        aria-label="Selected projects"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <div
          className={`work-stage${isDragging ? ' is-dragging' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          {PROJECTS.map((project, index) => {
            const offset = getRelativeOffset(index, activeIndex, total)
            const absOffset = Math.abs(offset)
            const isActive = offset === 0
            const isVisible = absOffset <= 1
            const hostname = getHostname(project.url)

            const slideStyle = {
              '--slide-offset': offset,
              '--drag-x': `${dragOffset}px`,
              zIndex: isActive ? 3 : isVisible ? 2 : 1,
            }

            return (
              <div
                key={project.id}
                className={`work-slide${isActive ? ' is-active' : ''}${!isVisible ? ' is-hidden' : ''}`}
                style={slideStyle}
                aria-hidden={!isActive}
                onClick={() => {
                  if (dragStateRef.current.didSwipe) {
                    dragStateRef.current.didSwipe = false
                    return
                  }
                  if (!isActive && isVisible) goTo(index)
                }}
              >
                <GlassPanel className="work-frame" interactive={isActive}>
                  <div className="work-frame-chrome">
                    <span className="work-frame-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span className={isActive ? 'is-accent' : ''} />
                    </span>
                    <span className="work-frame-bar" aria-hidden="true">
                      {hostname}
                    </span>
                  </div>

                  <div className="work-viewport">
                    <div
                      className="work-media-inner"
                      ref={(el) => {
                        mediaRefs.current[index] = el
                      }}
                    >
                      {project.screenshot ? (
                        <img
                          className={`work-screenshot${project.imageFit === 'contain' ? ' is-contained' : ''}`}
                          src={project.screenshot}
                          alt={`${project.name} screenshot`}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                        />
                      ) : (
                        <div className="work-empty-frame">
                          <span className="work-empty-label">
                            {project.name} — Screenshot missing
                          </span>
                        </div>
                      )}
                    </div>

                    <span
                      className="work-sweep"
                      ref={(el) => {
                        sweepRefs.current[index] = el
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </GlassPanel>
              </div>
            )
          })}
        </div>

        <div className="work-meta-bar">
          <div className="work-meta-copy">
            <h2 className="work-project-name">{activeProject.name}</h2>
            <p className="work-project-type">{activeProject.type}</p>
          </div>

          <div className="work-meta-actions">
            {total > 1 && (
              <div className="work-arrows">
                <span className="work-project-count" aria-live="polite" aria-atomic="true">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="work-arrow-btn"
                  onClick={goPrev}
                  aria-label="Previous project"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M10 3.5L5.5 8L10 12.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  className="work-arrow-btn"
                  onClick={goNext}
                  aria-label="Next project"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M6 3.5L10.5 8L6 12.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            )}

            {activeProject.url ? (
              <a
                href={activeProject.url}
                target="_blank"
                rel="noopener noreferrer"
                className="work-visit-btn is-live"
              >
                <span className="btn-label">Visit</span>
                <span className="btn-icon-chip" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M3.5 10.5L10.5 3.5M10.5 3.5H5M10.5 3.5V9"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </a>
            ) : (
              <span className="work-visit-btn is-disabled" aria-disabled="true">
                Visit
              </span>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  )
}
