"use client";

import Image from "next/image";
import { useRef } from "react";
import InteractivePortrait from "./InteractivePortrait";

export default function HeroPortrait({
  primarySrc = "/images/portrait-main.png",
  alternateSrc = "/images/portrait-alternate.png",
  alt = "Portrait of Abiola Emmanuel",
  isAlternatePinned,
  isExperienceLocked,
}) {
  const primaryImageRef = useRef(null);

  return (
    <div className="hero-portrait">
      <div className="hero-portrait-image">
        <Image
          ref={primaryImageRef}
          className="hero-portrait-base"
          src={primarySrc}
          alt={alt}
          width={941}
          height={1201}
          unoptimized
          priority
        // sizes="(max-width: 600px) 44svh, (max-width: 900px) 56svh, 62svh"
        />
        <InteractivePortrait
          primaryImageRef={primaryImageRef}
          alternateSrc={alternateSrc}
          isAlternatePinned={isAlternatePinned}
          isExperienceLocked={isExperienceLocked}
          className="hero-portrait-reveal"
        />
      </div>
    </div>
  );
}
