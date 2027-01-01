import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import GlassPanel from './GlassPanel.jsx'
import {
  COMMON_QUESTIONS,
  FINAL_CTA,
  HOW_WE_BUILD,
  WHAT_YOU_GET,
} from '../data/homeSections.js'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

export default function HomeSections() {
  const containerRef = useRef(null)
  const pathWrapRef = useRef(null)
  const pathTrackRef = useRef(null)
  const stepDotRefs = useRef([])
  const [openFaqId, setOpenFaqId] = useState(COMMON_QUESTIONS.items[0].id)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const syncPathTrack = () => {
      const wrap = pathWrapRef.current
      const track = pathTrackRef.current
      const firstDot = stepDotRefs.current[0]
      const lastDot = stepDotRefs.current[HOW_WE_BUILD.steps.length - 1]
      if (!wrap || !track || !firstDot || !lastDot) return

      const wrapRect = wrap.getBoundingClientRect()
      const firstRect = firstDot.getBoundingClientRect()
      const lastRect = lastDot.getBoundingClientRect()
      const topPx = firstRect.top + firstRect.height / 2 - wrapRect.top
      const bottomPx = wrapRect.bottom - (lastRect.top + lastRect.height / 2)
      track.style.marginTop = `${Math.max(0, topPx)}px`
      track.style.marginBottom = `${Math.max(0, bottomPx)}px`
    }

    syncPathTrack()
    window.addEventListener('resize', syncPathTrack)
    const ro = typeof ResizeObserver !== 'undefined' && pathWrapRef.current
      ? new ResizeObserver(syncPathTrack)
      : null
    if (ro && pathWrapRef.current) ro.observe(pathWrapRef.current)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncPathTrack)
    }

    if (prefersReducedMotion()) {
      return () => {
        window.removeEventListener('resize', syncPathTrack)
        ro?.disconnect()
      }
    }

    const ctx = gsap.context(() => {
      const sections = gsap.utils.toArray('.hs-section', container)

      sections.forEach((section) => {
        const headerEls = section.querySelectorAll('.hs-reveal')
        if (headerEls.length === 0) return

        gsap.set(headerEls, { opacity: 0, y: 22 })
        gsap.to(headerEls, {
          opacity: 1,
          y: 0,
          duration: MOTION_DURATION.slow,
          ease: MOTION_EASE,
          stagger: 0.08,
          clearProps: 'opacity,transform',
          scrollTrigger: {
            trigger: section,
            start: 'top 80%',
            once: true,
          },
        })
      })

      // Subtle scrubbed green progress fill along the How we build dot path
      const lineFill = container.querySelector('.hs-path-fill')
      const pathWrap = container.querySelector('.hs-steps-wrap')
      if (lineFill && pathWrap) {
        gsap.fromTo(
          lineFill,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: pathWrap,
              start: 'top 72%',
              end: 'bottom 68%',
              scrub: 0.5,
            },
          },
        )
      }
    }, container)

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh()
    })

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', syncPathTrack)
      ro?.disconnect()
      ctx.revert()
    }
  }, [])

  const toggleFaq = (id) => {
    setOpenFaqId((prev) => (prev === id ? null : id))
  }

  return (
    <div className="home-sections" ref={containerRef}>
      {/* 1. What you get */}
      <section className="hs-section hs-benefits" aria-labelledby="hs-benefits-heading">
        <div className="hs-grid">
          <div className="hs-benefits-head hs-sticky-col">
            <h2 id="hs-benefits-heading" className="hs-heading hs-reveal">
              {WHAT_YOU_GET.heading}
            </h2>
            <p className="hs-intro hs-reveal">{WHAT_YOU_GET.intro}</p>
          </div>

          <div className="hs-benefits-grid">
            {WHAT_YOU_GET.items.map((item) => (
              <GlassPanel key={item.id} as="article" className="hs-benefit-card hs-reveal">
                <span className="hs-benefit-dot" aria-hidden="true" />
                <h3 className="hs-card-title">{item.title}</h3>
                <p className="hs-card-body">{item.body}</p>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      {/* 2. How we build */}
      <section className="hs-section hs-process" aria-labelledby="hs-process-heading">
        <div className="hs-grid">
          <div className="hs-process-head">
            <h2 id="hs-process-heading" className="hs-heading hs-reveal">
              {HOW_WE_BUILD.heading}
            </h2>
            <p className="hs-intro hs-reveal">{HOW_WE_BUILD.intro}</p>
          </div>

          <div className="hs-steps-wrap" ref={pathWrapRef}>
            <div className="hs-path-track" ref={pathTrackRef} aria-hidden="true">
              <span className="hs-path-fill" />
            </div>

            <ol className="hs-steps-list">
              {HOW_WE_BUILD.steps.map((step, index) => (
                <li key={step.id} className="hs-step-row hs-reveal">
                  <div className="hs-step-marker" aria-hidden="true">
                    <span
                      className="hs-step-dot"
                      ref={(el) => {
                        stepDotRefs.current[index] = el
                      }}
                    />
                  </div>

                  <GlassPanel as="article" className="hs-step-panel">
                    <div className="hs-step-top">
                      <span className="hs-step-num" aria-hidden="true">
                        {step.number}
                      </span>
                      <h3 className="hs-step-title">{step.title}</h3>
                    </div>
                    <p className="hs-step-desc">{step.description}</p>
                    <p className="hs-step-deliverable">
                      <span className="hs-deliverable-label">You get:</span> {step.deliverable}
                    </p>
                  </GlassPanel>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 3. Common questions */}
      <section className="hs-section hs-faq" aria-labelledby="hs-faq-heading">
        <div className="hs-grid">
          <div className="hs-faq-head hs-sticky-col">
            <h2 id="hs-faq-heading" className="hs-heading hs-reveal">
              {COMMON_QUESTIONS.heading}
            </h2>
            <p className="hs-intro hs-reveal">{COMMON_QUESTIONS.intro}</p>
          </div>

          <div className="hs-faq-list">
            {COMMON_QUESTIONS.items.map((item) => {
              const isOpen = openFaqId === item.id
              const panelId = `hs-faq-panel-${item.id}`
              const triggerId = `hs-faq-trigger-${item.id}`

              return (
                <GlassPanel
                  key={item.id}
                  className={`hs-faq-item hs-reveal${isOpen ? ' is-open' : ''}`}
                  interactive={false}
                >
                  <h3 className="hs-faq-q-wrap">
                    <button
                      id={triggerId}
                      type="button"
                      className="hs-faq-trigger"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleFaq(item.id)}
                    >
                      <span className="hs-faq-question">{item.question}</span>
                      <span className="hs-faq-icon" aria-hidden="true">
                        <span />
                        <span />
                      </span>
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className="hs-faq-collapse"
                  >
                    <div className="hs-faq-collapse-inner">
                      <p className="hs-faq-answer">{item.answer}</p>
                    </div>
                  </div>
                </GlassPanel>
              )
            })}
          </div>
        </div>
      </section>

      {/* 4. Final CTA */}
      <section className="hs-section hs-cta" aria-labelledby="hs-cta-heading">
        <div className="hs-grid">
          <GlassPanel className="hs-cta-panel hs-reveal">
            <h2 id="hs-cta-heading" className="hs-heading hs-cta-heading">
              {FINAL_CTA.heading}
            </h2>
            <p className="hs-intro hs-cta-text">{FINAL_CTA.text}</p>
            <div className="hs-cta-actions">
              <Link to="/contact" className="hero-btn hero-btn-primary">
                <span className="btn-label">{FINAL_CTA.buttonLabel}</span>
                <span className="btn-icon-chip" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </Link>

            </div>
          </GlassPanel>
        </div>
      </section>
    </div>
  )
}
