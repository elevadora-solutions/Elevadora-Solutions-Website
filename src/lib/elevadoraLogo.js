import logoSvgSource from '../assets/elevadora-mark-dark-bg.svg?raw'

export const elevadoraLogoMarkup = logoSvgSource
  .replace(/<metadata[\s\S]*?<\/metadata>/i, '')
  .replace('<svg ', '<svg role="img" aria-label="Elevadora Solutions" focusable="false" ')
