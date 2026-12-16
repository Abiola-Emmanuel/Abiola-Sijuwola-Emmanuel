import Link from "next/link";

export default function HeroHeader() {
  return (
    <header className="hero-header">
      <Link className="hero-wordmark" href="/" aria-label="Abiola Emmanuel home">
        <span>ABIOLA</span>
        <span>
          EMMANUEL<span className="hero-wordmark-period">.</span>
        </span>
      </Link>

      <nav className="hero-navigation" aria-label="Main navigation">
        <a className="hero-contact-link" href="mailto:hello@example.com">
          <span>LET&apos;S TALK</span>
          <span className="hero-contact-arrow" aria-hidden="true">
            ↗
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
