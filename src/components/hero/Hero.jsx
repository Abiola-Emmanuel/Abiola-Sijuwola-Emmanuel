"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import HeroBackground from "./HeroBackground";
import HeroHeader from "./HeroHeader";
import HeroInfoCard from "./HeroInfoCard";
import HeroPortrait from "./HeroPortrait";

export default function Hero() {
  const heroRef = useRef(null);
  const [isAlternatePinned, setIsAlternatePinned] = useState(false);

  useEffect(() => {
    const context = gsap.context(() => {
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });

        timeline
          .from(".hero-header", { autoAlpha: 0, y: -16, duration: 0.7 })
          .from(
            ".hero-portrait-image",
            { autoAlpha: 0, scale: 0.97, duration: 1.1 },
            "-=0.35",
          )
          .from(
            ".hero-intro > *",
            { autoAlpha: 0, y: 18, duration: 0.65, stagger: 0.12 },
            "-=0.7",
          )
          .from(
            ".hero-info-card",
            { autoAlpha: 0, y: 14, duration: 0.65 },
            "-=0.25",
          );
      });

      return () => media.revert();
    }, heroRef);

    return () => context.revert();
  }, []);

  return (
    <main className="hero" ref={heroRef}>
      <HeroBackground />
      <HeroHeader />
      <HeroPortrait isAlternatePinned={isAlternatePinned} />

      {/* <section className="hero-intro" aria-labelledby="hero-title">
        <p className="hero-eyebrow">
          <span aria-hidden="true" />
          INDEPENDENT CREATIVE DEVELOPER
        </p>
        <h1 className="hero-title" id="hero-title">
          <span>Building</span>
          <span className="hero-title-serif">beyond the</span>
          <span>ordinary.</span>
        </h1>
        <p className="hero-description">
          Thoughtful code. Digital experiences with a little more feeling.
        </p>
      </section> */}

      <p className="hero-side-note" aria-label="Based in Lagos, Nigeria">
        <span>SOFTWARE DEVELOPMENT</span>
        <span>PORT HARCOURT, NIGERIA</span>
      </p>

      <HeroInfoCard
        isAlternatePinned={isAlternatePinned}
        onPortraitToggle={() => setIsAlternatePinned((isPinned) => !isPinned)}
      />
      <p className="hero-index" aria-hidden="true">
        PORTFOLIO <span>—</span> 2026
      </p>
    </main>
  );
}
