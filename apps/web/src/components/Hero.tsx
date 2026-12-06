import { useRef } from "react";
import { gsap, prefersReducedMotion, SplitText, useGSAP } from "../lib/motion";

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const split = SplitText.create(".hero-title", { type: "chars", mask: "chars" });
      gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(split.chars, { yPercent: 110, duration: 1.1, stagger: 0.025 })
        .from(".hero-sub", { opacity: 0, y: 20, duration: 0.8 }, "-=0.6");
      return () => split.revert();
    },
    { scope: root },
  );

  return (
    <header ref={root} className="grid min-h-svh place-content-center px-6 text-center">
      <h1 className="hero-title text-[clamp(3rem,12vw,9rem)] font-bold leading-none tracking-tight">
        JPortfolio
      </h1>
      <p className="hero-sub mt-6 text-lg opacity-70">Bun · Convex · TypeScript 7 · GSAP</p>
    </header>
  );
}
