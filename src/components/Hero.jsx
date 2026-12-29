export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-atmosphere" aria-hidden="true">
        <div className="sphere-halo" />
        <div className="sphere" />
        <div className="sphere-shade" />
      </div>

      <div className="hero-content">
        <p className="eyebrow"><span className="eyebrow-dot" /> ELEVORA SOLUTIONS <span className="eyebrow-slash">/</span> DIGITAL INNOVATION</p>
        <h1 id="hero-title">Build What's<br className="mobile-break" /> <span>Next.</span></h1>
        <p className="hero-copy">We design and develop digital solutions that help businesses move forward.</p>
        <div className="hero-actions">
          <a className="button button-primary" href="/work">Explore Our Work <span aria-hidden="true">↗</span></a>
          <a className="button button-secondary" href="/contact">Start a Project <span className="button-line" aria-hidden="true" /></a>
        </div>
      </div>

      <div className="hero-foot" aria-hidden="true">
        <span>STRATEGY&nbsp; · &nbsp;DESIGN&nbsp; · &nbsp;TECHNOLOGY</span>
        <span className="scroll-note"><i /> SCROLL TO EXPLORE</span>
      </div>
    </section>
  )
}
