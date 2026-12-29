import { useEffect, useState } from 'react'

const links = [
  { label: 'Home', href: '/', current: true },
  { label: 'Services', href: '/services' },
  { label: 'Our Work', href: '/work' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <nav className="nav-wrap" aria-label="Main navigation">
        <a className="wordmark" href="/" aria-label="Elevadora Solutions home">
          <span className="wordmark-name">ELEVADORA</span>
          <span className="wordmark-sub">SOLUTIONS</span>
        </a>

        <div className="desktop-links">
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={`nav-link${link.current ? ' active' : ''}`}
              aria-current={link.current ? 'page' : undefined}
            >
              {link.label}
            </a>
          ))}
        </div>

        <a className="nav-cta" href="/contact">
          Let’s Talk <span aria-hidden="true">↗</span>
        </a>

        <button
          className={`menu-toggle${menuOpen ? ' open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
      </nav>

      <div id="mobile-navigation" className={`mobile-menu${menuOpen ? ' open' : ''}`} aria-hidden={!menuOpen}>
        {links.map((link, index) => (
          <a
            key={link.label}
            href={link.href}
            tabIndex={menuOpen ? 0 : -1}
            aria-current={link.current ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
            style={{ '--item-index': index }}
          >
            <span>{link.label}</span><span className="mobile-arrow" aria-hidden="true">↗</span>
          </a>
        ))}
        <a className="mobile-talk" href="/contact" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)}>
          Let’s Talk <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  )
}
