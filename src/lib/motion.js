export const MOTION_EASE = 'expo.out'

export const MOTION_DURATION = {
  fast: 0.18,
  standard: 0.42,
  slow: 0.7,
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
