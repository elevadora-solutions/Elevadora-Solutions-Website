import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import Navbar from './components/Navbar.jsx'
import IntroPreloader from './components/IntroPreloader.jsx'
import ElevationSphere from './components/ElevationSphere.jsx'
import HomePage from './components/HomePage.jsx'
import ServicesPage from './components/ServicesPage.jsx'
import WorkPage from './components/WorkPage.jsx'
import AboutPage from './components/AboutPage.jsx'
import ContactPage from './components/ContactPage.jsx'
import NotFoundPage from './components/NotFoundPage.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import { MOTION_EASE, prefersReducedMotion } from './lib/motion.js'
import { getRouteConfig } from './lib/routes.js'

const SESSION_KEY = 'elevadora-intro-played'
const ROUTE_EXIT_DURATION = 0.22
const ROUTE_ENTER_DURATION = 0.42

function shouldPlayIntro(isInitialHome) {
  if (!isInitialHome) return false
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== '1'
  } catch {
    return true
  }
}

function createSceneReadiness() {
  let resolve
  const promise = new Promise((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function AppShell() {
  const location = useLocation()
  const initialLocation = useRef({ pathname: location.pathname, key: location.key })
  const isInitialHome =
    initialLocation.current.pathname === '/' && initialLocation.current.key === location.key

  const [introActive, setIntroActive] = useState(() => shouldPlayIntro(isInitialHome))
  const [overlayVisible, setOverlayVisible] = useState(introActive)
  const [wordmarkVisible, setWordmarkVisible] = useState(!introActive)
  const [navRevealed, setNavRevealed] = useState(!introActive)
  const [animateNavEntrance, setAnimateNavEntrance] = useState(introActive)

  const [displayedLocation, setDisplayedLocation] = useState(location)
  const [hasNavigated, setHasNavigated] = useState(false)
  const [webglAvailable, setWebglAvailable] = useState(true)

  const logoRef = useRef(null)
  const overlayRef = useRef(null)
  const pulseRef = useRef(null)
  const wordmarkRef = useRef(null)
  const stageRef = useRef(null)
  const transitionTlRef = useRef(null)
  const sceneReadinessRef = useRef(null)
  const scrollMorphRef = useRef({ value: 0 })
  const ascentRef = useRef({
    state: {
      active: 0,
      form: 0,
      sweep: -0.2,
      returnProgress: 0,
    },
    applyTargets: null,
    getMaxPoints: () => (typeof window !== 'undefined' && window.innerWidth < 768 ? 2200 : 4400),
  })
  const introPlayedOnMountRef = useRef(introActive)

  if (!sceneReadinessRef.current) {
    sceneReadinessRef.current = createSceneReadiness()
  }

  const onSceneReady = useCallback(() => {
    sceneReadinessRef.current.resolve()
  }, [])

  const landLogo = useCallback(() => {
    setIntroActive(false)
    setWordmarkVisible(true)
    setNavRevealed(true)
  }, [])

  const finishIntro = useCallback(() => {
    setOverlayVisible(false)
    setNavRevealed(true)
  }, [])

  const finishNavEntrance = useCallback(() => {
    setAnimateNavEntrance(false)
  }, [])

  useLayoutEffect(() => {
    if (!introActive) return
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1')
    } catch {
      // Session storage may be unavailable in restricted contexts.
    }
  }, [introActive])

  // Keep page title synced with direct URL load and route navigation
  useEffect(() => {
    document.title = getRouteConfig(location.pathname).title
  }, [location.pathname])

  // Route transition under 0.8s: fade + blur out, commit + scroll reset, rise in
  useLayoutEffect(() => {
    const stage = stageRef.current
    transitionTlRef.current?.kill()

    if (location.pathname === displayedLocation.pathname) {
      if (stage && hasNavigated) {
        gsap.to(stage, {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: ROUTE_ENTER_DURATION,
          ease: MOTION_EASE,
          clearProps: 'opacity,filter,transform',
        })
      }
      return undefined
    }

    if (!stage || prefersReducedMotion()) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      setHasNavigated(true)
      setDisplayedLocation(location)
      if (stage) gsap.set(stage, { clearProps: 'opacity,filter,transform' })
      return undefined
    }

    const tl = gsap.timeline()
    transitionTlRef.current = tl

    tl.to(stage, {
      opacity: 0,
      y: -10,
      filter: 'blur(10px)',
      duration: ROUTE_EXIT_DURATION,
      ease: MOTION_EASE,
      onComplete: () => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
        setHasNavigated(true)
        setDisplayedLocation(location)
      },
    })

    return () => {
      tl.kill()
    }
  }, [location, displayedLocation.pathname, hasNavigated])

  // Enter animation once the new route has committed
  useLayoutEffect(() => {
    if (!hasNavigated) return undefined
    const stage = stageRef.current
    if (!stage) return undefined

    if (prefersReducedMotion()) {
      gsap.set(stage, { clearProps: 'opacity,filter,transform' })
      return undefined
    }

    const enterTween = gsap.fromTo(
      stage,
      { opacity: 0, y: 18, filter: 'blur(6px)' },
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: ROUTE_ENTER_DURATION,
        ease: MOTION_EASE,
        clearProps: 'opacity,filter,transform',
      },
    )

    return () => {
      enterTween.kill()
    }
  }, [displayedLocation.pathname, hasNavigated])

  const skipHeroAssembly = hasNavigated || !introPlayedOnMountRef.current

  return (
    <div className={`app-shell${introActive ? ' intro-active' : ''}`}>
      <ElevationSphere
        routePath={location.pathname}
        scrollMorphRef={scrollMorphRef}
        ascentRef={ascentRef}
        onWebGLStatus={setWebglAvailable}
        onReady={onSceneReady}
        revealed={navRevealed}
        skipAssembly={!introPlayedOnMountRef.current}
      />

      <Navbar
        logoRef={logoRef}
        wordmarkRef={wordmarkRef}
        wordmarkVisible={wordmarkVisible}
        navRevealed={navRevealed}
        animateEntrance={animateNavEntrance}
        onEntranceDone={finishNavEntrance}
        introActive={introActive}
      />

      <div className="route-stage" ref={stageRef}>
        <Routes location={displayedLocation}>
          <Route
            path="/"
            element={
              <HomePage
                heroRevealed={navRevealed}
                preloaderDone={!overlayVisible}
                skipHeroAssembly={skipHeroAssembly}
                scrollMorphRef={scrollMorphRef}
                ascentRef={ascentRef}
                webglAvailable={webglAvailable}
              />
            }
          />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/work" element={<WorkPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>

      <SiteFooter />

      {overlayVisible && (
        <IntroPreloader
          logoRef={logoRef}
          overlayRef={overlayRef}
          pulseRef={pulseRef}
          wordmarkRef={wordmarkRef}
          sceneReady={sceneReadinessRef.current.promise}
          onLanding={landLogo}
          onFinished={finishIntro}
        />
      )}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
