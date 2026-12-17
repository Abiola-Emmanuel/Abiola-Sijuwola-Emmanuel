"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";

gsap.registerPlugin(ScrollTrigger);

export default function TypographyWindow() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const context = gsap.context(() => {
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const section = sectionRef.current;
        const foreground = section?.querySelector(".typography-window-foreground");
        const reveal = section?.querySelector(".typography-window-reveal");
        const message = section?.querySelector(".typography-window-message");
        const principles = section?.querySelector(".typography-window-principles");
        const principlesItems = section?.querySelectorAll(
          ".typography-window-principles li",
        );
        const link = section?.querySelector(".typography-window-link");

        if (!section || !foreground || !reveal || !message || !principles || !link) {
          return;
        }

        const heroExit = gsap.timeline({
          scrollTrigger: {
            trigger: ".hero",
            start: "bottom bottom",
            end: "bottom top",
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        heroExit
          .to(
            ".hero-header",
            { y: -24, autoAlpha: 0.18, ease: "none" },
            0,
          )
          .to(
            ".hero-portrait-image",
            { y: -68, scale: 0.97, ease: "none" },
            0,
          )
          .to(
            ".hero-portrait-identity",
            { y: -42, autoAlpha: 0.12, ease: "none" },
            0,
          )
          .to(
            ".hero-side-note, .hero-info-card, .hero-index",
            { y: -18, autoAlpha: 0, ease: "none" },
            0,
          );

        gsap.set([message, principles, link], {
          autoAlpha: 0,
          y: 24,
        });
        gsap.set(principlesItems, { autoAlpha: 0, y: 10 });

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () =>
              `+=${window.matchMedia("(max-width: 700px)").matches ? 1700 : 2200}`,
            scrub: 0.8,
            pin: true,
            pinSpacing: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        timeline
          .fromTo(
            foreground,
            { autoAlpha: 0, y: 54 },
            { autoAlpha: 1, y: 0, duration: 1.2 },
            0,
          )
          .fromTo(
            reveal,
            { autoAlpha: 0, y: 82 },
            { autoAlpha: 1, y: 0, duration: 1.3 },
            0.15,
          );

        if (window.matchMedia("(max-width: 700px)").matches) {
          timeline.to(
            reveal,
            {
              x: () => -Math.min(78, section.querySelector(".typography-window-title").clientWidth * 0.16),
              duration: 3.2,
            },
            1.45,
          );
        } else {
          timeline.to(
            reveal,
            {
              x: () => {
                const titleRect = section
                  .querySelector(".typography-window-title")
                  .getBoundingClientRect();
                const controlledTravel = Math.max(
                  120,
                  Math.min(titleRect.width * 0.16, 220),
                );
                return -controlledTravel;
              },
              duration: 3.2,
            },
            1.45,
          );
        }

        timeline
          .to(
            message,
            { autoAlpha: 1, y: 0, duration: 1.25 },
            5.15,
          )
          .to(
            principles,
            { autoAlpha: 1, y: 0, duration: 1.15 },
            6.45,
          )
          .to(
            principlesItems,
            { autoAlpha: 1, y: 0, duration: 0.75, stagger: 0.16 },
            6.75,
          )
          .to(
            link,
            { autoAlpha: 1, y: 0, duration: 1 },
            8.25,
          );

        requestAnimationFrame(() => ScrollTrigger.refresh());
      });

      return () => media.revert();
    });

    return () => context.revert();
  }, []);

  return (
    <section
      className="typography-window"
      id="work"
      aria-labelledby="typography-window-title"
      ref={sectionRef}
    >
      <div className="typography-window-grid" aria-hidden="true" />

      <div className="typography-window-composition">
        <p className="typography-window-index" aria-hidden="true">
          <span>02</span> / BUILD
        </p>

        <h2
          className="typography-window-title"
          id="typography-window-title"
          aria-label="I build"
        >
          <span className="typography-window-foreground">I BUILD</span>

          <span className="typography-window-reveal" aria-hidden="true">
            <span>DIGITAL</span>
            <span>EXPERIENCES</span>
          </span>
        </h2>
      </div>

      <div className="typography-window-support">
        <div className="typography-window-message">
          <p className="typography-window-kicker">NOT JUST INTERFACES.</p>
          <p className="typography-window-description">
            I build web applications that turn ideas into functional,
            intuitive digital experiences.
          </p>
        </div>

        <div className="typography-window-principles">
          <p>BUILT WITH PURPOSE.</p>
          <ul aria-label="Development principles">
            <li>FUNCTIONALITY.</li>
            <li>PERFORMANCE.</li>
            <li>EXPERIENCE.</li>
          </ul>
        </div>

        <Link className="typography-window-link" href="/#work">
          <span>EXPLORE MY WORK</span>
          <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </section>
  );
}
