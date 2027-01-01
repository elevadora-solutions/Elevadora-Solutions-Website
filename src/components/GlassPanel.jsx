import { useCallback, useEffect, useRef } from 'react'
import gsap from 'gsap'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const MAX_TILT_DEG = 3

function isFinePointer() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

export default function GlassPanel({
  as: Element = 'div',
  className = '',
  interactive = true,
  children,
  onPointerMove,
  onPointerLeave,
  onBlur,
  ...props
}) {
  const panelRef = useRef(null)
  const rafRef = useRef(null)

  const handlePointerMove = useCallback(
    (event) => {
      onPointerMove?.(event)
      if (!interactive || event.pointerType !== 'mouse' || !isFinePointer() || prefersReducedMotion()) {
        return
      }
      const panel = panelRef.current
      if (!panel) return

      const { clientX, clientY } = event
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(() => {
        const rect = panel.getBoundingClientRect()
        const localX = clientX - rect.left
        const localY = clientY - rect.top

        panel.style.setProperty('--pointer-x', `${localX}px`)
        panel.style.setProperty('--pointer-y', `${localY}px`)
        panel.style.setProperty('--border-glow-opacity', '1')

        const relX = (localX / Math.max(1, rect.width)) * 2 - 1
        const relY = (localY / Math.max(1, rect.height)) * 2 - 1
        const rotateY = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, relX * MAX_TILT_DEG))
        const rotateX = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, -relY * MAX_TILT_DEG))

        gsap.to(panel, {
          rotateX,
          rotateY,
          transformPerspective: 900,
          duration: MOTION_DURATION.fast,
          ease: MOTION_EASE,
          overwrite: 'auto',
        })
      })
    },
    [interactive, onPointerMove],
  )

  const resetPanel = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    const panel = panelRef.current
    if (!panel) return
    panel.style.setProperty('--border-glow-opacity', '0')
    gsap.to(panel, {
      rotateX: 0,
      rotateY: 0,
      duration: MOTION_DURATION.standard,
      ease: MOTION_EASE,
      overwrite: 'auto',
      onComplete: () => {
        gsap.set(panel, { clearProps: 'transform' })
      },
    })
  }, [])

  const handlePointerLeave = useCallback(
    (event) => {
      onPointerLeave?.(event)
      if (interactive) resetPanel()
    },
    [interactive, onPointerLeave, resetPanel],
  )

  const handleBlur = useCallback(
    (event) => {
      onBlur?.(event)
      if (interactive && !event.currentTarget.contains(event.relatedTarget)) {
        resetPanel()
      }
    },
    [interactive, onBlur, resetPanel],
  )

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (panelRef.current) gsap.killTweensOf(panelRef.current)
    }
  }, [])

  return (
    <Element
      ref={panelRef}
      className={`glass-panel${interactive ? ' is-interactive' : ''}${className ? ` ${className}` : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onBlur={handleBlur}
      {...props}
    >
      {children}
    </Element>
  )
}
