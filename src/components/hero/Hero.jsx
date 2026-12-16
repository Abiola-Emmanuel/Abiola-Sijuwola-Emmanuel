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
  const [isExperienceLocked, setIsExperienceLocked] = useState(false);

  useEffect(() => {
    if (!isExperienceLocked) {
      return undefined;
    }

    const scrollY = window.scrollY;
    const bodyStyles = {
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
    };
    const rootOverflow = document.documentElement.style.overflow;

    document.documentElement.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";

    return () => {
      document.documentElement.style.overflow = rootOverflow;
      Object.assign(document.body.style, bodyStyles);
      window.scrollTo(0, scrollY);
    };
  }, [isExperienceLocked]);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 700px)");
    const unlockOutsideMobile = (event) => {
      if (!event.matches) {
        setIsExperienceLocked(false);
      }
    };

    mobileQuery.addEventListener("change", unlockOutsideMobile);
    return () => mobileQuery.removeEventListener("change", unlockOutsideMobile);
  }, []);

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
            ".hero-portrait-identity",
            { autoAlpha: 0, y: 12, duration: 0.6 },
            "-=0.65",
          )
          .from(
            ".hero-portrait-role",
            { autoAlpha: 0, y: 12, duration: 0.6 },
            "-=0.5",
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
      <HeroPortrait
        isAlternatePinned={isAlternatePinned}
        isExperienceLocked={isExperienceLocked}
      />
      <div className="hero-portrait-identity">
        <h1>ABIOLA EMMANUEL</h1>
        <p className="hero-portrait-role">SOFTWARE DEVELOPER</p>
      </div>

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
      <button
        className="hero-experience-toggle"
        type="button"
        aria-pressed={isExperienceLocked}
        aria-label={
          isExperienceLocked
            ? "Exit portrait experience and restore scrolling"
            : "Enter portrait experience and lock scrolling"
        }
        onClick={() => setIsExperienceLocked((isLocked) => !isLocked)}
      >
        <span>
          {isExperienceLocked ? "EXIT MODE" : "TAP TO LOCK"}
        </span>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="5"
            y="10"
            width="14"
            height="10"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          {isExperienceLocked ? (
            <path
              d="M8 10V7a4 4 0 0 1 7.5-2"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M8 10V7a4 4 0 0 1 8 0v3"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          )}
          <path
            d="M12 14v2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <p className="hero-index" aria-hidden="true">
        I LOVE PROGRAMMING
      </p>
    </main>
  );
}
