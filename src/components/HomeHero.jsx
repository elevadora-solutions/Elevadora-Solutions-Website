import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'
import { sampleTextParticles, waitForAscentFonts } from '../lib/textParticleSampler.js'
import webArtwork from '../assets/services/web-development.jpg'
import mobileArtwork from '../assets/services/mobile-apps.jpg'
import designArtwork from '../assets/services/ui-ux-design.jpg'
import brandArtwork from '../assets/services/brand-systems.jpg'
import voyageArtwork from '../assets/projects/atelier-voyage.jpeg'

const FAILSAFE_REVEAL_MS = 6500
const LEAVE_VISIBLE_THRESHOLD = 0.3 // >= 70% out of view
const REENTER_VISIBLE_THRESHOLD = 0.6 // >= 60% visible again
const OBSERVER_THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20)

const HEADLINE_WORDS = ['Build', "what's", 'next']
const ASCENT_TEXT_FULL = 'ELEVADORA SOLUTIONS'
const ASCENT_TEXT_LINES = ['ELEVADORA', 'SOLUTIONS']
const HERO_ARTWORK = [webArtwork, mobileArtwork, designArtwork, brandArtwork, voyageArtwork]

function getVisibleRatio(element) {
  if (!element || typeof window === 'undefined') return 1
  const rect = element.getBoundingClientRect()
  if (rect.height <= 0) return 0
  const visibleTop = Math.max(0, rect.top)
  const visibleBottom = Math.min(window.innerHeight, rect.bottom)
  const visiblePx = Math.max(0, visibleBottom - visibleTop)
  return visiblePx / rect.height
}

function getTextMetricsForSampling(element) {
  const styles = window.getComputedStyle(element)
  const rect = element.getBoundingClientRect()
  const fontSizePx = parseFloat(styles.fontSize) || 48
  const rawLetterSpacing = parseFloat(styles.letterSpacing)
  const letterSpacingPx = Number.isFinite(rawLetterSpacing) ? rawLetterSpacing : 0
  const rawLineHeight = parseFloat(styles.lineHeight)
  const lineHeightPx = Number.isFinite(rawLineHeight) ? rawLineHeight : fontSizePx * 1.12
  const fontWeight = styles.fontWeight || '700'
  const fontFamily = styles.fontFamily || '"Sora Variable", Sora, sans-serif'
  const isMobile = window.innerWidth < 768

  return {
    lines: isMobile ? ASCENT_TEXT_LINES : [ASCENT_TEXT_FULL],
    fontFamily,
    fontWeight,
    fontSizePx,
    letterSpacingPx,
    lineHeightPx,
    rect,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  }
}

export default function HomeHero({
  revealed,
  preloaderDone = true,
  skipAssembly,
  ascentRef,
  webglAvailable = true,
}) {
  const heroRef = useRef(null)
  const scrimRef = useRef(null)
  const eyebrowRef = useRef(null)
  const stageMoverRef = useRef(null)
  const stageTextRef = useRef(null)
  const scanlineRef = useRef(null)
  const charRefs = useRef([])
  const dotRef = useRef(null)
  const dotPulseRef = useRef(null)
  const copyRef = useRef(null)
  const actionsRef = useRef(null)
  const frameRef = useRef(null)
  const bottomBarRef = useRef(null)

  const timelineRef = useRef(null)
  const runIdRef = useRef(0)
  const hasLeftViewRef = useRef(false)
  const needsResampleRef = useRef(true)
  const isInitialStartedRef = useRef(false)
  const lastLayoutKeyRef = useRef('')

  const [failsafeRevealed, setFailsafeRevealed] = useState(false)
  const [artworkIndex, setArtworkIndex] = useState(0)
  const moveArtwork = (direction) => {
    setArtworkIndex((current) => (current + direction + HERO_ARTWORK.length) % HERO_ARTWORK.length)
  }

  // Allow animation to start only once the preloader has fully finished (or failsafe trips).
  const canStart = preloaderDone || failsafeRevealed
  const shouldShowShell = revealed || canStart

  // Safety guarantee: content must still appear if the preloader or WebGL stalls.
  useEffect(() => {
    if (preloaderDone || failsafeRevealed) return undefined
    const timer = window.setTimeout(() => {
      setFailsafeRevealed(true)
    }, FAILSAFE_REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [preloaderDone, failsafeRevealed])

  const resetAscentUniforms = useCallback(() => {
    const state = ascentRef?.current?.state
    if (!state) return
    gsap.killTweensOf(state)
    state.active = 0
    state.form = 0
    state.sweep = -0.2
    state.returnProgress = 0
  }, [ascentRef])

  const hideAllForPreloader = useCallback(() => {
    const chars = charRefs.current.filter(Boolean)
    if (eyebrowRef.current) gsap.set(eyebrowRef.current, { opacity: 0, y: 0 })
    if (chars.length > 0) gsap.set(chars, { yPercent: 118, opacity: 0 })
    if (dotRef.current) gsap.set(dotRef.current, { yPercent: -145, scale: 1, opacity: 0 })
    if (dotPulseRef.current) gsap.set(dotPulseRef.current, { scale: 0.4, opacity: 0 })
    if (copyRef.current) gsap.set(copyRef.current, { y: 18, opacity: 0 })
    if (actionsRef.current) gsap.set(actionsRef.current, { y: 14, opacity: 0 })
    if (frameRef.current) gsap.set(frameRef.current, { opacity: 0 })
    if (bottomBarRef.current) gsap.set(bottomBarRef.current, { opacity: 0, y: 8 })
    if (stageMoverRef.current) {
      gsap.set(stageMoverRef.current, {
        opacity: 0,
        x: 0,
        y: 0,
        scale: 1,
        xPercent: -50,
        yPercent: -50,
      })
    }
    if (stageTextRef.current) {
      gsap.set(stageTextRef.current, {
        clipPath: 'inset(100% 0% 0% 0%)',
      })
    }
    if (scanlineRef.current) {
      gsap.set(scanlineRef.current, { opacity: 0, top: '100%' })
    }
    if (scrimRef.current) gsap.set(scrimRef.current, { opacity: 1 })
  }, [])

  const applyFinalState = useCallback(() => {
    const chars = charRefs.current.filter(Boolean)
    const finalTargets = [
      eyebrowRef.current,
      ...chars,
      dotRef.current,
      copyRef.current,
      actionsRef.current,
      frameRef.current,
      bottomBarRef.current,
      scrimRef.current,
    ].filter(Boolean)

    if (finalTargets.length > 0) {
      gsap.set(finalTargets, { clearProps: 'transform,opacity,visibility,textShadow' })
    }
    if (dotPulseRef.current) {
      gsap.set(dotPulseRef.current, { opacity: 0, scale: 0.4 })
    }
    if (stageMoverRef.current) {
      gsap.set(stageMoverRef.current, {
        opacity: 0,
        x: 0,
        y: 0,
        scale: 1,
        xPercent: -50,
        yPercent: -50,
      })
    }
    if (stageTextRef.current) {
      gsap.set(stageTextRef.current, {
        clipPath: 'inset(100% 0% 0% 0%)',
      })
    }
    if (scanlineRef.current) {
      gsap.set(scanlineRef.current, { opacity: 0, top: '100%' })
    }
  }, [])

  const killActiveTimeline = useCallback(() => {
    runIdRef.current += 1
    if (timelineRef.current) {
      timelineRef.current.kill()
      timelineRef.current = null
    }
    resetAscentUniforms()
  }, [resetAscentUniforms])

  const playFinalFade = useCallback(() => {
    killActiveTimeline()
    applyFinalState()
    const contentTargets = [
      eyebrowRef.current,
      ...charRefs.current.filter(Boolean),
      dotRef.current,
      copyRef.current,
      actionsRef.current,
      frameRef.current,
      bottomBarRef.current,
    ].filter(Boolean)
    if (contentTargets.length === 0) return

    const tl = gsap.timeline({
      onComplete: () => {
        applyFinalState()
        timelineRef.current = null
      },
    })
    timelineRef.current = tl
    tl.fromTo(
      contentTargets,
      { opacity: 0 },
      { opacity: 1, duration: 0.36, ease: 'power2.out' },
    )
  }, [applyFinalState, killActiveTimeline])

  const playAscent = useCallback(async () => {
    const hero = heroRef.current
    const eyebrow = eyebrowRef.current
    const stageMover = stageMoverRef.current
    const stageText = stageTextRef.current
    const scanline = scanlineRef.current
    const scrim = scrimRef.current
    const chars = charRefs.current.filter(Boolean)
    const dot = dotRef.current
    const dotPulse = dotPulseRef.current
    const copy = copyRef.current
    const actions = actionsRef.current
    const frame = frameRef.current
    const bottomBar = bottomBarRef.current

    if (!hero || !eyebrow || !stageMover || !stageText || !scanline) return

    // Reduced motion or no WebGL: show the final state with a short fade.
    if (prefersReducedMotion() || !webglAvailable || !ascentRef?.current?.applyTargets) {
      playFinalFade()
      return
    }

    killActiveTimeline()
    const thisRun = runIdRef.current

    // Prepare clean initial state immediately so nothing flashes prematurely.
    hideAllForPreloader()
    if (scrim) gsap.set(scrim, { opacity: 0.18 })

    await waitForAscentFonts()
    if (runIdRef.current !== thisRun || !heroRef.current) return

    // If user scrolled away while fonts were loading, abort cleanly to final state.
    if (getVisibleRatio(heroRef.current) <= LEAVE_VISIBLE_THRESHOLD) {
      hasLeftViewRef.current = true
      applyFinalState()
      return
    }

    // Measure stage text centered cleanly with zero leftover transform
    gsap.set(stageMover, {
      x: 0,
      y: 0,
      scale: 1,
      xPercent: -50,
      yPercent: -50,
      opacity: 1,
    })
    gsap.set(stageText, {
      clipPath: 'inset(100% 0% 0% 0%)',
    })

    const stageRect = stageText.getBoundingClientRect()
    const eyebrowRect = eyebrow.getBoundingClientRect()

    // Re-sample offscreen canvas targets if viewport changed or first run
    const layoutKey = `${Math.round(window.innerWidth)}x${Math.round(window.innerHeight)}:${Math.round(stageRect.width)}x${Math.round(stageRect.height)}`
    if (needsResampleRef.current || lastLayoutKeyRef.current !== layoutKey) {
      const metrics = getTextMetricsForSampling(stageText)
      // Compensate for any in-flight route-stage enter slide so particle targets
      // align pixel-accurately once the route transition settles at y = 0.
      const routeStage = hero.closest('.route-stage')
      const routeStageY = routeStage ? Number(gsap.getProperty(routeStage, 'y')) || 0 : 0
      if (routeStageY !== 0 && metrics.rect) {
        const r = metrics.rect
        metrics.rect = {
          left: r.left,
          top: r.top - routeStageY,
          width: r.width,
          height: r.height,
        }
      }
      const maxPoints = ascentRef.current.getMaxPoints ? ascentRef.current.getMaxPoints() : 4200
      const sampled = sampleTextParticles({ ...metrics, maxPoints })
      if (sampled && ascentRef.current.applyTargets) {
        ascentRef.current.applyTargets(sampled)
        needsResampleRef.current = false
        lastLayoutKeyRef.current = layoutKey
      }
    }

    // Exact destination offset from centered stage text up to the small eyebrow above h1
    const deltaX =
      eyebrowRect.left + eyebrowRect.width / 2 - (stageRect.left + stageRect.width / 2)
    const deltaY =
      eyebrowRect.top + eyebrowRect.height / 2 - (stageRect.top + stageRect.height / 2)
    const targetScale = Math.max(0.14, Math.min(0.55, eyebrowRect.height / Math.max(1, stageRect.height)))

    const ascentState = ascentRef.current.state
    ascentState.active = 1
    ascentState.form = 0
    ascentState.sweep = -0.18
    ascentState.returnProgress = 0

    const sweepProxy = { p: 0 }

    const tl = gsap.timeline({
      onComplete: () => {
        resetAscentUniforms()
        applyFinalState()
        timelineRef.current = null
      },
    })
    timelineRef.current = tl

    // ------------------------------------------------------------------
    // 1. 0.0 - 1.2s: Particles leave the sphere and assemble into the name
    // ------------------------------------------------------------------
    tl.to(
      ascentState,
      {
        form: 1,
        duration: 1.2,
        ease: 'power3.out',
      },
      0,
    )

    // ------------------------------------------------------------------
    // 2. 1.2 - 1.8s: Thin green light line sweeps bottom -> top,
    //    turning dots into crisp solid white text
    // ------------------------------------------------------------------
    tl.to(scanline, { opacity: 1, duration: 0.08, ease: 'power1.out' }, 1.18)
    tl.to(
      sweepProxy,
      {
        p: 1,
        duration: 0.6,
        ease: 'sine.inOut',
        onUpdate: () => {
          const val = sweepProxy.p
          const pctFromTop = (1 - val) * 100
          gsap.set(stageText, { clipPath: `inset(${pctFromTop}% 0% 0% 0%)` })
          gsap.set(scanline, { top: `${pctFromTop}%` })
          ascentState.sweep = -0.06 + val * 1.16
        },
      },
      1.2,
    )
    tl.to(scanline, { opacity: 0, duration: 0.14, ease: 'power2.out' }, 1.74)

    // ------------------------------------------------------------------
    // 3. 1.8 - 2.6s: Name lifts upward & scales down into small spaced line,
    //    while leftover dots fall back into the sphere
    // ------------------------------------------------------------------
    tl.to(
      stageMover,
      {
        x: deltaX,
        y: deltaY,
        scale: targetScale,
        duration: 0.72,
        ease: 'power3.inOut',
      },
      1.8,
    )
    // Crossfade cleanly into the crisp wide-tracked real HTML eyebrow as it lands
    tl.to(stageMover, { opacity: 0, duration: 0.2, ease: 'power2.out' }, 2.38)
    tl.to(eyebrow, { opacity: 1, duration: 0.22, ease: 'power2.out' }, 2.36)

    // Leftover dots drift downward back into the rotating sphere
    tl.to(
      ascentState,
      {
        returnProgress: 1,
        duration: 0.8,
        ease: 'power2.inOut',
      },
      1.8,
    )

    // Bring hero scrim smoothly back up for crisp headline contrast
    if (scrim) {
      tl.to(scrim, { opacity: 1, duration: 0.65, ease: 'power2.out' }, 1.85)
    }

    // Quiet architectural frame enters smoothly in sync with the lift
    if (frame) {
      tl.to(frame, { opacity: 1, duration: 0.55, ease: MOTION_EASE }, 2.15)
    }

    // ------------------------------------------------------------------
    // 4. 2.2 - 3.5s: Headline rolls up letter by letter through masks,
    //    green full stop drops in last with a soft pulse,
    //    then subline & button fade up
    // ------------------------------------------------------------------
    if (chars.length > 0) {
      tl.to(
        chars,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.44,
          stagger: 0.032,
          ease: 'power3.out',
        },
        2.2,
      )
    }

    if (dot) {
      tl.fromTo(
        dot,
        { yPercent: -145, opacity: 0, scale: 1 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.24,
          ease: 'power3.in',
        },
        2.92,
      )
      tl.to(
        dot,
        {
          scale: 1.24,
          textShadow: '0 0 22px rgba(0, 255, 10, 0.85)',
          duration: 0.14,
          ease: 'power2.out',
        },
        3.16,
      )
      tl.to(
        dot,
        {
          scale: 1,
          textShadow: '0 0 0px rgba(0, 255, 10, 0)',
          duration: 0.22,
          ease: 'power2.out',
        },
        3.3,
      )
    }

    if (dotPulse) {
      tl.fromTo(
        dotPulse,
        { scale: 0.35, opacity: 0.78 },
        {
          scale: 2.35,
          opacity: 0,
          duration: 0.42,
          ease: 'power2.out',
        },
        3.14,
      )
    }

    if (copy) {
      tl.to(
        copy,
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          ease: MOTION_EASE,
        },
        3.0,
      )
    }

    if (actions) {
      tl.to(
        actions,
        {
          y: 0,
          opacity: 1,
          duration: 0.4,
          ease: MOTION_EASE,
        },
        3.1,
      )
    }

    if (bottomBar) {
      tl.to(
        bottomBar,
        {
          opacity: 1,
          y: 0,
          duration: 0.38,
          ease: MOTION_EASE,
        },
        3.12,
      )
    }

    // Safety cap keeps total sequence right around 3.5s
    if (skipAssembly) {
      tl.timeScale(1)
    }
  }, [
    applyFinalState,
    ascentRef,
    hideAllForPreloader,
    killActiveTimeline,
    playFinalFade,
    resetAscentUniforms,
    skipAssembly,
    webglAvailable,
  ])

  // Initial mount & preloader-finished trigger
  useLayoutEffect(() => {
    if (!canStart) {
      hideAllForPreloader()
      return undefined
    }

    if (isInitialStartedRef.current) return undefined
    isInitialStartedRef.current = true

    const hero = heroRef.current
    if (hero && getVisibleRatio(hero) <= LEAVE_VISIBLE_THRESHOLD) {
      hasLeftViewRef.current = true
      applyFinalState()
      return undefined
    }

    playAscent()
    return undefined
  }, [applyFinalState, canStart, hideAllForPreloader, playAscent])

  // IntersectionObserver replay trigger:
  // Only replay after the hero has been >= 70% out of view (ratio <= 0.30),
  // triggering once it becomes >= 60% visible again (ratio >= 0.60).
  useEffect(() => {
    const hero = heroRef.current
    if (!hero || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry || !canStart) return
        const ratio = entry.intersectionRatio

        if (ratio <= LEAVE_VISIBLE_THRESHOLD) {
          if (!hasLeftViewRef.current) {
            hasLeftViewRef.current = true
            killActiveTimeline()
            applyFinalState()
          }
          return
        }

        if (hasLeftViewRef.current && ratio >= REENTER_VISIBLE_THRESHOLD) {
          hasLeftViewRef.current = false
          playAscent()
        }
      },
      { threshold: OBSERVER_THRESHOLDS },
    )

    observer.observe(hero)
    return () => {
      observer.disconnect()
    }
  }, [applyFinalState, canStart, killActiveTimeline, playAscent])

  // Mark particle targets for resampling on viewport resize
  useEffect(() => {
    let resizeTimer
    const handleResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        needsResampleRef.current = true
      }, 150)
    }
    window.addEventListener('resize', handleResize, { passive: true })
    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  // Complete unmount cleanup: kill timeline, cancel async callbacks, reset sphere state
  useEffect(() => {
    return () => {
      isInitialStartedRef.current = false
      killActiveTimeline()
    }
  }, [killActiveTimeline])

  // Reset charRefs cleanly on render before assigning indices
  charRefs.current = []
  let charIndex = 0

  const handleScrollDown = () => {
    const nextSection = document.querySelector('.home-sections')
    if (!nextSection) return
    nextSection.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  return (
    <main
      className={`home-hero${shouldShowShell ? ' is-ready' : ''}`}
      ref={heroRef}
      aria-label="Elevadora Solutions"
    >
      <div className="hero-artwork" aria-hidden="true">
        {HERO_ARTWORK.map((src, index) => {
          const offset = ((index - artworkIndex + HERO_ARTWORK.length + 2) % HERO_ARTWORK.length) - 2
          return (
            <div className={`hero-artwork-card hero-artwork-card-${offset + 2}`} key={src}>
              <img src={src} alt="" draggable="false" />
            </div>
          )
        })}
      </div>
      <div className="hero-artwork-backdrop" aria-hidden="true">
        {HERO_ARTWORK.map((src, index) => (
          <img key={src} src={src} alt="" className={index === artworkIndex ? 'is-current' : ''} />
        ))}
      </div>
      <div className="hero-scrim" ref={scrimRef} aria-hidden="true" />

      {/* Quiet, refined architectural hairlines aligned with navbar outer margins */}
      <div className="hero-frame" ref={frameRef} aria-hidden="true">
        <div className="hero-ambient-depth" />
        <span className="hero-rail hero-rail-left">
          <span className="hero-rail-glow" />
        </span>
        <span className="hero-rail hero-rail-right">
          <span className="hero-rail-glow is-delayed" />
        </span>
      </div>

      {/* Decorative centered reveal stage for The Ascent (never blocks clicks or scroll) */}
      <div className="hero-ascent-stage" aria-hidden="true">
        <div className="hero-ascent-stage-mover" ref={stageMoverRef}>
          <div className="hero-ascent-stage-text" ref={stageTextRef}>
            <span className="hero-ascent-word">ELEVADORA</span>{' '}
            <span className="hero-ascent-word">SOLUTIONS</span>
          </div>
          <span className="hero-ascent-scanline" ref={scanlineRef} />
        </div>
      </div>

      <div className="hero-content">
        <p className="hero-ascent-eyebrow" ref={eyebrowRef}>
          ELEVADORA SOLUTIONS
        </p>

        <h1 className="hero-title" aria-label="Build what's next.">
          <span className="hero-line" aria-hidden="true">
            {HEADLINE_WORDS.map((word, wIdx) => {
              const isLastWord = wIdx === HEADLINE_WORDS.length - 1
              return (
                <span key={word}>
                  <span className="hero-word">
                    {Array.from(word).map((ch, cIdx) => {
                      const idx = charIndex++
                      return (
                        <span className="hero-char-mask" key={`${wIdx}-${cIdx}`}>
                          <span
                            className="hero-char"
                            ref={(el) => {
                              charRefs.current[idx] = el
                            }}
                          >
                            {ch}
                          </span>
                        </span>
                      )
                    })}
                    {isLastWord && (
                      <span className="hero-dot-wrap">
                        <span className="hero-char-mask hero-dot-mask">
                          <span className="hero-dot" ref={dotRef}>
                            .
                          </span>
                        </span>
                        <span className="hero-dot-pulse" ref={dotPulseRef} aria-hidden="true" />
                      </span>
                    )}
                  </span>
                  {!isLastWord && <span className="hero-space"> </span>}
                </span>
              )
            })}
          </span>
        </h1>

        <p className="hero-copy" ref={copyRef}>
          We design and build digital products that move businesses forward.
        </p>

        <div className="hero-actions" ref={actionsRef}>
          <Link to="/work" className="hero-btn hero-btn-primary">
            <span className="btn-label">See our work</span>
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
          <Link to="/contact" className="hero-btn hero-btn-glass hero-btn-mobile-only">
            <span className="btn-label">Start a project</span>
            <span className="btn-icon-chip is-glass" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                <path
                  d="M3.5 10.5L10.5 3.5M10.5 3.5H5M10.5 3.5V9"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </Link>
        </div>
      </div>

      {/* Minimal centered scroll line */}
      <div className="hero-bottom-bar" ref={bottomBarRef}>
        <button
          type="button"
          className="hero-scroll-cue"
          onClick={handleScrollDown}
          aria-label="Scroll down"
        >
          <span className="hero-scroll-line" aria-hidden="true">
            <span />
          </span>
        </button>
        <div className="hero-pagination" aria-label="Hero artwork pages">
          <button type="button" onClick={() => moveArtwork(-1)} aria-label="Previous artwork">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" /></svg>
          </button>
          <span aria-live="polite" aria-atomic="true">
            <strong>{String(artworkIndex + 1).padStart(2, '0')}</strong>
            <span className="hero-pagination-divider"> / </span>
            {String(HERO_ARTWORK.length).padStart(2, '0')}
          </span>
          <button type="button" onClick={() => moveArtwork(1)} aria-label="Next artwork">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
          </button>
        </div>
      </div>
    </main>
  )
}
