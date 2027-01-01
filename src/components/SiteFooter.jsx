import { Link } from 'react-router-dom'
import { SERVICES } from '../data/services.js'
import { elevadoraLogoMarkup } from '../lib/elevadoraLogo.js'

const FOOTER_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Services', to: '/services' },
  { label: 'Our work', to: '/work' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <div className="site-footer-brand">
          <Link className="site-footer-logo" to="/" aria-label="Elevadora Solutions home">
            <span dangerouslySetInnerHTML={{ __html: elevadoraLogoMarkup }} />
            <span className="site-footer-wordmark">Elevadora Solutions</span>
          </Link>
          <p>
            Digital products and experiences built with clarity, care, and room to grow.
          </p>
        </div>

        <nav className="site-footer-column" aria-label="Quick links">
          <h2>Quick links</h2>
          <ul>
            {FOOTER_LINKS.map((item) => (
              <li key={item.to}><Link to={item.to}>{item.label}</Link></li>
            ))}
          </ul>
        </nav>

        <nav className="site-footer-column" aria-label="Services">
          <h2>Services</h2>
          <ul>
            {SERVICES.map((service) => (
              <li key={service.id}><Link to="/services">{service.name}</Link></li>
            ))}
          </ul>
        </nav>

        <div className="site-footer-contact">
          <h2>Follow Elevadora</h2>
          <nav className="site-footer-socials" aria-label="Social media">
            <a className="site-footer-social" href="mailto:elevadorasolutions@gmail.com" aria-label="Email Elevadora Solutions">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none">
                <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>elevadorasolutions@gmail.com</span>
            </a>
            <a className="site-footer-social" href="https://www.instagram.com/elevadorasolutions/" target="_blank" rel="noreferrer" aria-label="Elevadora Solutions on Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none">
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="17.6" cy="6.6" r="1.1" fill="currentColor" />
              </svg>
              <span>Instagram</span>
            </a>
            <a className="site-footer-social" href="https://www.linkedin.com/company/elevadora-solutions/home" target="_blank" rel="noreferrer" aria-label="Elevadora Solutions on LinkedIn">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none">
                <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.8" />
                <path d="M7.5 10v6.5M7.5 7.5v.1M11 16.5v-3.2c0-1.4.8-2.3 2-2.3s2 .9 2 2.3v3.2M11 10v6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>LinkedIn</span>
            </a>
          </nav>
        </div>
      </div>

      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Elevadora Solutions</span>
        <span>Digital solutions, made to move you forward.</span>
      </div>
    </footer>
  )
}
