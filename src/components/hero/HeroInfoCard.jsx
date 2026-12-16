export default function HeroInfoCard({
  isAlternatePinned,
  onPortraitToggle,
}) {
  return (
    <aside
      className="hero-info-card"
      aria-label="Software development and cybersecurity"
    >
      <div className="hero-card-heading">
        <p className="hero-card-label">ENGINEERING NOTE</p>
        <span className="hero-card-number" aria-hidden="true">
          01 / 02
        </span>
      </div>
      <div className="hero-card-emblem" aria-hidden="true">
        <svg viewBox="0 0 88 76" fill="none">
          <path
            d="M44 5 69 14v18c0 17-10.2 28.5-25 38C29.2 60.5 19 49 19 32V14L44 5Z"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <path
            d="M31 31h9l5 5h12M57 36v9h-8l-5 5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="31" cy="31" r="2.5" fill="var(--color-background)" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="57" cy="36" r="2.5" fill="var(--color-background)" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="44" cy="50" r="2.5" fill="var(--color-primary)" />
        </svg>
      </div>
      <div className="hero-card-rule" aria-hidden="true" />
      <div className="hero-card-copy">
        <p className="hero-card-primary">
          SOFTWARE
          <br />
          DEVELOPMENT
        </p>
        <p className="hero-card-secondary">
          CYBERSECURITY · DIGITAL SYSTEMS
        </p>
      </div>

      <div className="hero-card-heading">
        <p className="hero-card-label">ENGINEERING NOTE</p>
        <span className="hero-card-number" aria-hidden="true">
          01 / 02
        </span>

        {/* 
        <div>
          <button
            className="hero-card-toggle"
            type="button"
            aria-label={
              isAlternatePinned
                ? "Show the original portrait and re-enable reveal"
                : "Show the hoodie portrait"
            }
            aria-pressed={isAlternatePinned}
            onClick={onPortraitToggle}
          >
            <img src="/images/portrait-sketch.png" alt="" />
          </button>
        </div> */}
      </div>




    </aside>
  );
}
