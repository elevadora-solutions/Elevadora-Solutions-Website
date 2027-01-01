import { Link } from 'react-router-dom'
import PageShell from './PageShell.jsx'

export default function NotFoundPage() {
  return (
    <PageShell heading="Page not found." className="not-found-page">
      <div className="not-found-actions">
        <Link to="/" className="hero-btn hero-btn-primary">
          <span className="btn-label">Back home</span>
          <span className="btn-icon-chip" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <path
                d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </Link>
      </div>
    </PageShell>
  )
}
