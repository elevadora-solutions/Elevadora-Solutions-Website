import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import PageShell from './PageShell.jsx'
import GlassPanel from './GlassPanel.jsx'
import { CONTACT_CONFIG } from '../data/contact.js'
import { SERVICES } from '../data/services.js'
import { elevadoraLogoMarkup } from '../lib/elevadoraLogo.js'
import { MOTION_DURATION, MOTION_EASE, prefersReducedMotion } from '../lib/motion.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FORM_FIELDS = [
  { name: 'name', label: 'Full Name', type: 'text', autoComplete: 'name', placeholder: 'Your name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', placeholder: 'Your phone number' },
  { name: 'subject', label: 'Subject', type: 'text', autoComplete: 'off', placeholder: 'What would you like to build?' },
]

function validateForm({ name, email, phone, subject, details }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Please enter your name.'
  if (!email.trim()) {
    errors.email = 'Please enter your email.'
  } else if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!phone.trim()) errors.phone = 'Please enter your phone number.'
  if (!subject.trim()) errors.subject = 'Please add a subject.'
  if (!details.trim()) {
    errors.details = 'Please share a few details about your project.'
  } else if (details.trim().length < 10) {
    errors.details = 'Please add at least a short sentence (10+ characters).'
  }
  return errors
}

function getEmptyForm() {
  return { name: '', email: '', phone: '', subject: '', details: '', botcheck: '' }
}

export default function ContactPage() {
  const [form, setForm] = useState(getEmptyForm)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [submitError, setSubmitError] = useState('')
  const successMarkRef = useRef(null)

  const hasEndpoint =
    (CONTACT_CONFIG.provider === 'formspree' && Boolean(CONTACT_CONFIG.formspreeEndpoint)) ||
    (CONTACT_CONFIG.provider === 'web3forms' && Boolean(CONTACT_CONFIG.web3formsKey))

  useLayoutEffect(() => {
    if (status !== 'success') return undefined
    const arc = successMarkRef.current?.querySelector('svg .mark-arc')
    if (!arc) return undefined
    if (prefersReducedMotion()) {
      gsap.set(arc, { clearProps: 'all' })
      return undefined
    }

    const length = arc.getTotalLength()
    arc.style.strokeDasharray = `${length}`
    arc.style.strokeDashoffset = `${length}`
    gsap.set(arc, {
      fill: 'transparent',
      stroke: '#00FF0A',
      strokeWidth: 16,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      opacity: 1,
      transformOrigin: '60% 35%',
      scale: 0.9,
    })

    const timeline = gsap.timeline()
    timeline.to(arc, { strokeDashoffset: 0, scale: 1.05, duration: 0.52, ease: MOTION_EASE })
    timeline.to(arc, { fill: '#00FF0A', strokeWidth: 0, scale: 1, duration: MOTION_DURATION.fast, ease: MOTION_EASE }, '-=0.14')
    return () => timeline.kill()
  }, [status])

  const handleChange = (field) => (event) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [field]: value }))
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current }
        delete next[field]
        return next
      })
    }
    if (status === 'error') {
      setStatus('idle')
      setSubmitError('')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (form.botcheck.trim()) return

    const nextErrors = validateForm(form)
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    if (!hasEndpoint) {
      setStatus('error')
      setSubmitError('Form endpoint not configured yet. Add your Web3Forms key or Formspree URL in src/data/contact.js.')
      return
    }

    setStatus('sending')
    setSubmitError('')
    const message = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      subject: form.subject.trim(),
      message: form.details.trim(),
    }

    try {
      const response = CONTACT_CONFIG.provider === 'formspree'
        ? await fetch(CONTACT_CONFIG.formspreeEndpoint, {
            method: 'POST',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify(message),
          })
        : await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
              access_key: CONTACT_CONFIG.web3formsKey,
              ...message,
              subject: `New project inquiry — ${form.subject.trim()}`,
            }),
          })

      const data = await response.json().catch(() => null)
      const ok = response.ok && (CONTACT_CONFIG.provider === 'formspree' || data?.success !== false)
      if (!ok) throw new Error(data?.message || data?.error || 'Could not send message. Please try again.')

      setStatus('success')
      setForm(getEmptyForm())
      setErrors({})
    } catch (error) {
      setStatus('error')
      setSubmitError(error?.message || 'Something went wrong. Please try again.')
    }
  }

  const isSending = status === 'sending'
  const isSent = status === 'success'

  return (
    <PageShell heading="Contact Us" className="contact-page">
      <nav className="contact-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Contact</span>
      </nav>

      <div className="contact-grid">
        <aside className="contact-invitation" aria-labelledby="contact-invitation-heading">
          <p className="contact-kicker">GET IN TOUCH</p>
          <h2 className="contact-invitation-heading" id="contact-invitation-heading">
            Let&apos;s discuss your <span>next project.</span>
          </h2>
          <p className="contact-invitation-copy">
            Tell us what you&apos;re building, what needs to work better, or where you want to go next. We&apos;ll help you shape a practical path from first conversation to launch.
          </p>
          <ul className="contact-service-list" aria-label="What we can help with">
            {SERVICES.map((service) => (
              <li key={service.id}>
                <span className="contact-check" aria-hidden="true">✓</span>
                <span>{service.name}</span>
              </li>
            ))}
          </ul>
        </aside>

        <GlassPanel className="contact-form-panel">
          <form className="contact-form" onSubmit={handleSubmit} noValidate>
            <div className="contact-honeypot" aria-hidden="true">
              <label htmlFor="contact-botcheck">Leave this field empty</label>
              <input
                id="contact-botcheck"
                name="botcheck"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.botcheck}
                onChange={handleChange('botcheck')}
              />
            </div>

            <div className="contact-fields-grid">
              {FORM_FIELDS.map((field) => (
                <div className="contact-field" key={field.name}>
                  <label className="contact-label" htmlFor={`contact-${field.name}`}>
                    {field.label}<span aria-hidden="true"> *</span>
                  </label>
                  <input
                    id={`contact-${field.name}`}
                    name={field.name}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    placeholder={field.placeholder}
                    className={`contact-input${errors[field.name] ? ' has-error' : ''}`}
                    value={form[field.name]}
                    disabled={isSending || isSent}
                    aria-required="true"
                    aria-invalid={Boolean(errors[field.name])}
                    aria-describedby={errors[field.name] ? `contact-${field.name}-error` : undefined}
                    onChange={handleChange(field.name)}
                  />
                  {errors[field.name] && (
                    <p id={`contact-${field.name}-error`} className="contact-field-error" role="alert">
                      {errors[field.name]}
                    </p>
                  )}
                </div>
              ))}
              <div className="contact-field contact-field-wide">
                <label className="contact-label" htmlFor="contact-details">
                  Message<span aria-hidden="true"> *</span>
                </label>
                <textarea
                  id="contact-details"
                  name="details"
                  rows={5}
                  placeholder="Tell us a little about your project."
                  className={`contact-input contact-textarea${errors.details ? ' has-error' : ''}`}
                  value={form.details}
                  disabled={isSending || isSent}
                  aria-required="true"
                  aria-invalid={Boolean(errors.details)}
                  aria-describedby={errors.details ? 'contact-details-error' : undefined}
                  onChange={handleChange('details')}
                />
                {errors.details && (
                  <p id="contact-details-error" className="contact-field-error" role="alert">
                    {errors.details}
                  </p>
                )}
              </div>
            </div>

            {status === 'error' && submitError && (
              <p className="contact-status-error" role="alert">{submitError}</p>
            )}

            <div className="contact-submit-row">
              <button
                type="submit"
                className={`contact-submit-btn${isSent ? ' is-sent' : ''}`}
                disabled={isSending || isSent}
                aria-live="polite"
              >
                {isSent && (
                  <span
                    className="contact-success-mark"
                    ref={successMarkRef}
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: elevadoraLogoMarkup }}
                  />
                )}
                <span className="btn-label">
                  {isSending ? 'Sending...' : isSent ? 'Message sent' : 'Send us a message'}
                </span>
                {!isSending && !isSent && (
                  <span className="btn-icon-chip" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                      <path d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
              </button>
            </div>
          </form>
        </GlassPanel>
      </div>
    </PageShell>
  )
}
