import { useEffect, useRef, useState } from 'react'
import PageShell from './PageShell.jsx'
import GlassPanel from './GlassPanel.jsx'
import { SERVICES } from '../data/services.js'

const MOBILE_MEDIA_QUERY = '(max-width: 1023px)'

export default function ServicesPage() {
  const [activeIndex, setActiveIndex] = useState(0)
  const cardRefs = useRef([])
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY)
    const handleChange = (event) => setIsMobile(event.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  // On mobile/tablet stacked view, automatically open whichever panel is centered in view
  useEffect(() => {
    if (!isMobile || typeof IntersectionObserver === 'undefined') return undefined

    const cards = cardRefs.current.filter(Boolean)
    if (cards.length === 0) return undefined

    const ratios = new Map()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const idx = Number(entry.target.dataset.index)
          ratios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0)
        })

        let bestIndex = null
        let bestRatio = 0
        ratios.forEach((ratio, idx) => {
          if (ratio > bestRatio) {
            bestRatio = ratio
            bestIndex = idx
          }
        })

        if (bestIndex !== null && bestRatio > 0.15) {
          setActiveIndex(bestIndex)
        }
      },
      {
        rootMargin: '-22% 0px -28% 0px',
        threshold: [0.15, 0.35, 0.55, 0.75, 0.95],
      },
    )

    cards.forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [isMobile])

  const handleKeyDown = (event, index) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActiveIndex(index)
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next = (index + 1) % SERVICES.length
      setActiveIndex(next)
      cardRefs.current[next]?.focus()
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      const prev = (index - 1 + SERVICES.length) % SERVICES.length
      setActiveIndex(prev)
      cardRefs.current[prev]?.focus()
    }
  }

  return (
    <PageShell heading="What we do" className="services-page">
      <div className="services-grid">
        {SERVICES.map((service, index) => {
          const isActive = index === activeIndex
          return (
            <GlassPanel
              key={service.id}
              as="article"
              role="button"
              tabIndex={0}
              data-index={index}
              aria-expanded={isActive}
              aria-label={`${service.name}: ${service.description}`}
              className={`service-panel${isActive ? ' is-active' : ''}`}
              onPointerEnter={() => {
                if (!isMobile) setActiveIndex(index)
              }}
              onFocus={() => setActiveIndex(index)}
              onClick={() => setActiveIndex(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <div
                className="service-panel-inner"
                ref={(el) => {
                  cardRefs.current[index] = el?.closest('.service-panel') ?? null
                }}
              >
                <div className="service-panel-top">
                  <span className="service-index" aria-hidden="true">
                    {service.index}
                  </span>
                </div>

                <div className="service-artwork-wrap">
                  <div className="service-artwork-inner">
                    <div className="service-mockup-frame">
                      <img
                        className="service-mockup-img"
                        src={service.image}
                        alt={service.imageAlt}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                      />
                    </div>
                  </div>
                </div>

                <div className="service-copy-group">
                  <h2 className="service-name">{service.name}</h2>
                  <div className="service-desc-collapse">
                    <p className="service-desc">{service.description}</p>
                  </div>
                </div>
              </div>
            </GlassPanel>
          )
        })}
      </div>
    </PageShell>
  )
}
