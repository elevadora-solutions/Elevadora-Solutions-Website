import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { elevadoraLogoMarkup } from '../lib/elevadoraLogo.js'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Services', to: '/services' },
  { label: 'Work', to: '/work' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'
const MAGNETIC_MAX_PX = 6

function isFinePointer() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

export default function Navbar({
  logoRef,
  wordmarkRef,
  wordmarkVisible,
  navRevealed,
  animateEntrance,
  onEntranceDone,
  introActive,
}) {
  const location = useLocation()
  const pillRef = useRef(null)
  const listRef = useRef(null)
  const indicatorRef = useRef(null)
  const linkRefs = useRef([])
  const ctaRef = useRef(null)
  const menuToggleRef = useRef(null)
  const menuSheetRef = useRef(null)
  const menuLinkRefs = useRef([])
  const menuCtaRef = useRef(null)
  const indicatorInitializedRef = useRef(false)
  const borderRafRef = useRef(null)
  const activeRouteRef = useRef(location.pathname)
  const wasMenuOpenRef = useRef(false)

  const [hoveredIndex, setHoveredIndex] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuMounted, setMenuMounted] = useState(false)

  activeRouteRef.current = location.pathname
  const activeIndex = NAV_ITEMS.findIndex((item) => item.to === location.pathname)

  const positionIndicator = useCallback((index, immediate = false) => {
    const indicator = indicatorRef.current
    const list = listRef.current
    const target = index >= 0 ? linkRefs.current[index] : null

    if (!indicator || !list || !target) {
      if (indicator) {
        gsap.to(indicator, { opacity: 0, duration: MOTION_DURATION.fast, ease: MOTION_EASE })
      }
      return
    }

    const x = target.offsetLeft
    const width = target.offsetWidth
    const skipAnim = immediate || prefersReducedMotion() || !indicatorInitializedRef.current

    if (skipAnim) {
      gsap.set(indicator, { x, width, opacity: 1 })
      indicatorInitializedRef.current = true
      return
    }

    gsap.to(indicator, {
      x,
      width,
      opacity: 1,
      duration: MOTION_DURATION.standard,
      ease: MOTION_EASE,
      overwrite: true,
    })
  }, [])

  // Slide indicator to hovered link, or back to active route
  useLayoutEffect(() => {
    const targetIndex = hoveredIndex !== null ? hoveredIndex : activeIndex
    positionIndicator(targetIndex, !indicatorInitializedRef.current)
  }, [activeIndex, hoveredIndex, navRevealed, positionIndicator])

  // Keep indicator accurately aligned after fonts load and on resize
  useEffect(() => {
    const list = listRef.current
    if (!list) return undefined

    const sync = () => {
      const idx = NAV_ITEMS.findIndex((item) => item.to === activeRouteRef.current)
      positionIndicator(idx, true)
    }

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null
    observer?.observe(list)

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sync)
    }

    window.addEventListener('resize', sync)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [positionIndicator])

  // Entrance choreography after preloader handoff
  useLayoutEffect(() => {
    const pill = pillRef.current
    const cta = ctaRef.current
    const toggle = menuToggleRef.current
    const links = linkRefs.current.filter(Boolean)

    if (!navRevealed) {
      if (pill) gsap.set(pill, { autoAlpha: 0 })
      if (cta) gsap.set(cta, { autoAlpha: 0 })
      if (toggle) gsap.set(toggle, { autoAlpha: 0 })
      return undefined
    }

    if (!animateEntrance || prefersReducedMotion()) {
      if (pill) gsap.set(pill, { clearProps: 'transform,opacity,visibility,clipPath' })
      if (cta) gsap.set(cta, { clearProps: 'transform,opacity,visibility' })
      if (toggle) gsap.set(toggle, { clearProps: 'transform,opacity,visibility' })
      links.forEach((el) => gsap.set(el, { clearProps: 'transform,opacity,visibility' }))
      if (animateEntrance) onEntranceDone?.()
      return undefined
    }

    const pillWidth = pill ? pill.getBoundingClientRect().width : 0
    const startInset = Math.max(0, (pillWidth - 44) / 2)

    const tl = gsap.timeline({
      delay: 0.2,
      onComplete: () => {
        if (pill) gsap.set(pill, { clearProps: 'clipPath,transform,opacity,visibility' })
        if (cta) gsap.set(cta, { clearProps: 'transform,opacity,visibility' })
        if (toggle) gsap.set(toggle, { clearProps: 'transform,opacity,visibility' })
        links.forEach((el) => gsap.set(el, { clearProps: 'transform,opacity,visibility' }))
        onEntranceDone?.()
      },
    })

    if (pill && pillWidth > 0) {
      gsap.set(pill, {
        autoAlpha: 1,
        clipPath: `inset(0px ${startInset}px 0px ${startInset}px round 999px)`,
      })
      tl.to(
        pill,
        {
          clipPath: 'inset(0px 0px 0px 0px round 999px)',
          duration: MOTION_DURATION.slow,
          ease: MOTION_EASE,
        },
        0,
      )
    } else if (pill) {
      gsap.set(pill, { autoAlpha: 1 })
    }

    if (links.length > 0) {
      tl.fromTo(
        links,
        { autoAlpha: 0, y: 6 },
        {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DURATION.standard,
          ease: MOTION_EASE,
          stagger: 0.045,
        },
        0.16,
      )
    }

    if (cta) {
      tl.fromTo(
        cta,
        { autoAlpha: 0, y: -4 },
        { autoAlpha: 1, y: 0, duration: MOTION_DURATION.standard, ease: MOTION_EASE },
        0.24,
      )
    }

    if (toggle) {
      tl.fromTo(
        toggle,
        { autoAlpha: 0, scale: 0.88 },
        { autoAlpha: 1, scale: 1, duration: MOTION_DURATION.standard, ease: MOTION_EASE },
        0.18,
      )
    }

    return () => {
      tl.kill()
    }
  }, [animateEntrance, navRevealed, onEntranceDone])

  // Cursor-following faint border light on the glass pill
  const handlePillPointerMove = useCallback((event) => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return
    const pill = pillRef.current
    if (!pill) return

    const clientX = event.clientX
    const clientY = event.clientY
    if (borderRafRef.current) cancelAnimationFrame(borderRafRef.current)
    borderRafRef.current = requestAnimationFrame(() => {
      const rect = pill.getBoundingClientRect()
      pill.style.setProperty('--pointer-x', `${clientX - rect.left}px`)
      pill.style.setProperty('--pointer-y', `${clientY - rect.top}px`)
      pill.style.setProperty('--border-glow-opacity', '1')
    })
  }, [])

  const handlePillPointerLeave = useCallback(() => {
    setHoveredIndex(null)
    if (borderRafRef.current) cancelAnimationFrame(borderRafRef.current)
    const pill = pillRef.current
    if (pill) {
      pill.style.setProperty('--border-glow-opacity', '0')
    }
  }, [])

  useEffect(() => {
    return () => {
      if (borderRafRef.current) cancelAnimationFrame(borderRafRef.current)
    }
  }, [])

  // Magnetic pull (max 6px) on the primary pill CTA button
  const handleCtaPointerMove = useCallback((event) => {
    if (event.pointerType !== 'mouse' || !isFinePointer() || prefersReducedMotion()) return
    const btn = ctaRef.current
    if (!btn) return

    const rect = btn.getBoundingClientRect()
    const relX = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)
    const relY = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)
    const x = Math.max(-MAGNETIC_MAX_PX, Math.min(MAGNETIC_MAX_PX, relX * MAGNETIC_MAX_PX))
    const y = Math.max(-MAGNETIC_MAX_PX, Math.min(MAGNETIC_MAX_PX, relY * MAGNETIC_MAX_PX))

    gsap.to(btn, {
      x,
      y,
      duration: MOTION_DURATION.fast,
      ease: MOTION_EASE,
      overwrite: 'auto',
    })
  }, [])

  const resetCtaPosition = useCallback(() => {
    const btn = ctaRef.current
    if (!btn) return
    gsap.to(btn, {
      x: 0,
      y: 0,
      duration: MOTION_DURATION.standard,
      ease: MOTION_EASE,
      overwrite: 'auto',
    })
  }, [])

  // Mobile menu helpers
  const closeMenu = useCallback(() => {
    setMenuOpen(false)
  }, [])

  const toggleMenu = useCallback(() => {
    setMenuOpen((prev) => {
      const next = !prev
      if (next) setMenuMounted(true)
      return next
    })
  }, [])

  // Close menu automatically on route change
  useEffect(() => {
    closeMenu()
  }, [location.pathname, closeMenu])

  // Close menu automatically when expanding back to desktop viewport
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY)
    const handleChange = (event) => {
      if (event.matches) setMenuOpen(false)
    }
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  // Lock body scroll while mobile menu is open
  useEffect(() => {
    if (!menuOpen) return undefined
    const prevBodyOverflow = document.body.style.overflow
    const prevRootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overflow = prevRootOverflow
    }
  }, [menuOpen])

  // Focus trap + Escape key handling for mobile menu
  useEffect(() => {
    if (!menuOpen) {
      if (wasMenuOpenRef.current) {
        wasMenuOpenRef.current = false
        menuToggleRef.current?.focus({ preventScroll: true })
      }
      return undefined
    }

    wasMenuOpenRef.current = true
    const firstLink = menuLinkRefs.current[0]
    const focusTimer = window.setTimeout(() => {
      firstLink?.focus({ preventScroll: true })
    }, 60)

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMenuOpen(false)
        return
      }

      if (event.key !== 'Tab') return
      const sheet = menuSheetRef.current
      if (!sheet) return

      const focusables = [
        menuToggleRef.current,
        ...sheet.querySelectorAll('a[href], button:not([disabled])'),
      ].filter(Boolean)

      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || !focusables.includes(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !focusables.includes(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  // Morph animation for full-screen mobile glass menu
  useLayoutEffect(() => {
    const sheet = menuSheetRef.current
    if (!menuMounted || !sheet) return undefined

    const toggle = menuToggleRef.current
    const rect = toggle ? toggle.getBoundingClientRect() : null
    const originX = rect ? rect.left + rect.width / 2 : window.innerWidth - 46
    const originY = rect ? rect.top + rect.height / 2 : 52
    const maxRadius = Math.ceil(
      Math.max(
        Math.hypot(originX, originY),
        Math.hypot(window.innerWidth - originX, originY),
        Math.hypot(originX, window.innerHeight - originY),
        Math.hypot(window.innerWidth - originX, window.innerHeight - originY),
      ),
    )

    const items = [...menuLinkRefs.current.filter(Boolean), menuCtaRef.current].filter(Boolean)
    const reduced = prefersReducedMotion()

    if (menuOpen) {
      if (reduced) {
        gsap.set(sheet, { clipPath: 'none' })
        gsap.set(items, { autoAlpha: 1, y: 0 })
        const fade = gsap.fromTo(
          sheet,
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.22, ease: MOTION_EASE },
        )
        return () => fade.kill()
      }

      const tl = gsap.timeline()
      tl.fromTo(
        sheet,
        {
          autoAlpha: 1,
          clipPath: `circle(22px at ${originX}px ${originY}px)`,
        },
        {
          clipPath: `circle(${maxRadius}px at ${originX}px ${originY}px)`,
          duration: MOTION_DURATION.slow,
          ease: MOTION_EASE,
        },
      )
      tl.fromTo(
        items,
        { autoAlpha: 0, y: 20 },
        {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DURATION.standard,
          ease: MOTION_EASE,
          stagger: 0.05,
        },
        0.12,
      )
      return () => tl.kill()
    }

    if (reduced) {
      const fadeOut = gsap.to(sheet, {
        autoAlpha: 0,
        duration: 0.18,
        ease: MOTION_EASE,
        onComplete: () => setMenuMounted(false),
      })
      return () => fadeOut.kill()
    }

    const tl = gsap.timeline({
      onComplete: () => setMenuMounted(false),
    })
    tl.to(items, {
      autoAlpha: 0,
      y: 12,
      duration: MOTION_DURATION.fast,
      ease: MOTION_EASE,
    })
    tl.to(
      sheet,
      {
        clipPath: `circle(22px at ${originX}px ${originY}px)`,
        duration: MOTION_DURATION.standard,
        ease: MOTION_EASE,
      },
      0.04,
    )
    return () => tl.kill()
  }, [menuMounted, menuOpen])

  return (
    <>
      <header className={`site-header${menuOpen ? ' is-menu-open' : ''}`}>
        <Link
          className="home-brand"
          to="/"
          aria-label="Elevadora Solutions home"
          onClick={closeMenu}
        >
          <span
            className="brand-mark"
            ref={logoRef}
            dangerouslySetInnerHTML={{ __html: elevadoraLogoMarkup }}
          />
          <span
            className={`brand-wordmark${wordmarkVisible ? ' is-visible' : ''}`}
            ref={wordmarkRef}
          >
            Elevadora
          </span>
        </Link>

        <nav
          className="nav-pill-wrap"
          aria-label="Primary navigation"
          aria-hidden={introActive || !navRevealed}
        >
          <div
            className="nav-pill"
            ref={pillRef}
            onPointerMove={handlePillPointerMove}
            onPointerLeave={handlePillPointerLeave}
          >
            <div className="nav-pill-list" ref={listRef}>
              <span className="nav-pill-indicator" ref={indicatorRef} aria-hidden="true" />
              {NAV_ITEMS.slice(0, -1).map((item, index) => {
                const isActive = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ref={(el) => {
                      linkRefs.current[index] = el
                    }}
                    className={`nav-pill-link${isActive ? ' is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    tabIndex={introActive || !navRevealed ? -1 : undefined}
                    onPointerEnter={() => setHoveredIndex(index)}
                    onFocus={() => setHoveredIndex(index)}
                    onBlur={() => setHoveredIndex(null)}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </div>
        </nav>

        <div className="site-header-actions">
          <Link
            to="/contact"
            className={`nav-secondary${location.pathname === '/contact' ? ' is-active' : ''}`}
            aria-current={location.pathname === '/contact' ? 'page' : undefined}
            tabIndex={introActive || !navRevealed ? -1 : undefined}
            aria-hidden={introActive || !navRevealed}
          >
            Contact
          </Link>
          <Link
            to="/contact"
            ref={ctaRef}
            className="nav-cta"
            tabIndex={introActive || !navRevealed ? -1 : undefined}
            aria-hidden={introActive || !navRevealed}
            onPointerMove={handleCtaPointerMove}
            onPointerLeave={resetCtaPosition}
            onBlur={resetCtaPosition}
          >
            Start a project
          </Link>

          <button
            type="button"
            ref={menuToggleRef}
            className={`nav-menu-toggle${menuOpen ? ' is-open' : ''}`}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            tabIndex={introActive || !navRevealed ? -1 : undefined}
            onClick={toggleMenu}
          >
            <span className="nav-menu-lines" aria-hidden="true">
              <span />
              <span />
            </span>
          </button>
        </div>
      </header>

      {menuMounted && (
        <div
          id="mobile-menu"
          ref={menuSheetRef}
          className="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <nav className="mobile-menu-nav" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item, index) => {
              const isActive = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  ref={(el) => {
                    menuLinkRefs.current[index] = el
                  }}
                  className={`mobile-menu-link${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="mobile-menu-dot" aria-hidden="true" />}
                </Link>
              )
            })}
          </nav>

          <Link
            to="/contact"
            ref={menuCtaRef}
            className="mobile-menu-cta"
            onClick={closeMenu}
          >
            Start a project
          </Link>
        </div>
      )}
    </>
  )
}
