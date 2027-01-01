export const ROUTE_CONFIG = {
  '/': {
    title: 'Elevadora Solutions',
    sphere: {
      x: 0,
      y: -0.14,
      mobileX: 0,
      mobileY: -0.06,
      scale: 1,
      dim: 1,
      scanStrength: 1,
    },
  },
  '/services': {
    title: 'Services — Elevadora Solutions',
    sphere: {
      x: 0.92,
      y: 0.14,
      mobileX: 0.42,
      mobileY: 0.32,
      scale: 0.66,
      dim: 0.56,
      scanStrength: 0.55,
    },
  },
  '/work': {
    title: 'Work — Elevadora Solutions',
    sphere: {
      x: -0.96,
      y: -0.08,
      mobileX: -0.44,
      mobileY: 0.24,
      scale: 0.72,
      dim: 0.5,
      scanStrength: 0.55,
    },
  },
  '/about': {
    title: 'About — Elevadora Solutions',
    sphere: {
      x: 0.28,
      y: 0.5,
      mobileX: 0.18,
      mobileY: 0.48,
      scale: 0.64,
      dim: 0.48,
      scanStrength: 0.45,
    },
  },
  '/contact': {
    title: 'Contact — Elevadora Solutions',
    sphere: {
      x: 0.78,
      y: -0.4,
      mobileX: 0.36,
      mobileY: -0.34,
      scale: 0.62,
      dim: 0.54,
      scanStrength: 0.55,
    },
  },
}

export const NOT_FOUND_CONFIG = {
  title: '404 — Elevadora Solutions',
  sphere: {
    x: 0,
    y: -0.08,
    mobileX: 0,
    mobileY: -0.04,
    scale: 0.78,
    dim: 0.38,
    scanStrength: 0.4,
  },
}

export function getRouteConfig(pathname) {
  return ROUTE_CONFIG[pathname] ?? NOT_FOUND_CONFIG
}
