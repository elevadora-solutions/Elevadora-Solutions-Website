import { useLayoutEffect, useRef } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import HomeHero from './HomeHero.jsx'
import HomeSections from './HomeSections.jsx'
import { prefersReducedMotion } from '../lib/motion.js'

export default function HomePage({
  heroRevealed,
  preloaderDone,
  skipHeroAssembly,
  scrollMorphRef,
  ascentRef,
  webglAvailable,
}) {
  const heroWrapRef = useRef(null)

  // Scrubbed, reversible ScrollTrigger driving the ball-to-particles GPU shader morph.
  useLayoutEffect(() => {
    const triggerEl = heroWrapRef.current
    if (!triggerEl || !scrollMorphRef) return undefined

    const reduced = prefersReducedMotion()

    const trigger = ScrollTrigger.create({
      trigger: triggerEl,
      start: 'top top',
      end: 'bottom top',
      scrub: reduced ? true : 0.7,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        scrollMorphRef.current.value = self.progress
      },
      onRefresh: (self) => {
        scrollMorphRef.current.value = self.progress
      },
    })

    scrollMorphRef.current.value = trigger.progress

    return () => {
      trigger.kill()
    }
  }, [scrollMorphRef])

  return (
    <div className="landing-page">
      <div ref={heroWrapRef} className="landing-hero-wrap">
        <HomeHero
          revealed={heroRevealed}
          preloaderDone={preloaderDone}
          skipAssembly={skipHeroAssembly}
          ascentRef={ascentRef}
          webglAvailable={webglAvailable}
        />
      </div>

      <HomeSections />
    </div>
  )
}
