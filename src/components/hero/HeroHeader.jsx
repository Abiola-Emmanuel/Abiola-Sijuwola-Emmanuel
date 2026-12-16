import Link from "next/link";

export default function HeroHeader() {
  return (
    <header className="hero-header">
      <Link className="hero-wordmark" href="/" aria-label="Abiola Emmanuel home">
        <span>AE</span>
      </Link>

      <nav className="hero-navigation" aria-label="Main navigation">
        <a className="hero-contact-link" href="mailto:hello@example.com">
          <span>LET&apos;S TALK</span>
          <span className="hero-contact-arrow" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none">
              <path
                d="M4 12 12 4M5 4h7v7"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </a>
        <button className="hero-menu-button" type="button" aria-label="Menu">
          <span />
          <span />
        </button>
      </nav>
    </header>
  );
}
