export default function PageShell({ heading, intro, className = '', children }) {
  return (
    <main className={`page-shell${className ? ` ${className}` : ''}`}>
      <div className="page-shell-inner">
        <header className="page-shell-header">
          <h1 className="page-shell-heading">{heading}</h1>
          {Array.isArray(intro)
            ? intro.map((paragraph, index) => (
                <p className="page-shell-intro" key={`${index}-${paragraph.slice(0, 12)}`}>
                  {paragraph}
                </p>
              ))
            : intro && <p className="page-shell-intro">{intro}</p>}
        </header>

        <div className="page-shell-content">{children}</div>
      </div>
    </main>
  )
}
