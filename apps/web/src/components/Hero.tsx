import { useRef } from "react";
import { person } from "../content";
import { develop, gsap, prefersReducedMotion, useGSAP } from "../lib/motion";
import { PAD } from "./type";

/** One mask per word: on phones each word is its own line, on wider screens they share one. */
const words = person.name.split(" ");

/** The name, low-left in an empty full-height field, running off the right edge. */
export function Hero() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    (_, contextSafe) => {
      if (prefersReducedMotion()) return;
      const t0 = performance.now();
      // Hidden until fonts are in, so nothing reflows mid-reveal.
      gsap.set([".hero-word", ".hero-after"], { opacity: 0 });
      const run = contextSafe?.(() => {
        // Lines rise out of their masks 0.4 s after load, however long the fonts took.
        const wait = Math.max(0, 0.4 - (performance.now() - t0) / 1000);
        gsap.fromTo(
          ".hero-word",
          { opacity: 1, yPercent: 105, filter: "blur(8px)" },
          {
            yPercent: 0,
            filter: "blur(0px)",
            duration: 1.1,
            stagger: 0.12,
            delay: wait,
            ease: "power2.inOut",
            clearProps: "filter",
          },
        );
        develop(".hero-after", {
          duration: 1,
          stagger: 0.2,
          delay: wait + 1.1,
          clearProps: "filter",
        });
      });
      document.fonts.ready.then(() => run?.());
    },
    { scope: ref },
  );

  return (
    <section id="top" ref={ref} className="relative h-svh min-h-[34rem] overflow-hidden">
      <div className={`absolute inset-x-0 bottom-[16svh] md:bottom-[14svh] ${PAD}`}>
        <h1 className="t-display t-name -ml-[0.04em]">
          <span className="sr-only">{person.name}</span>
          {words.map((w, i) => (
            <span key={w} aria-hidden>
              {/* Mask padded vertically so the tight display leading never clips ascenders. */}
              <span className="-my-[0.14em] block overflow-hidden py-[0.14em] md:inline-block">
                <span className="hero-word inline-block">{w}</span>
              </span>
              {i < words.length - 1 && " "}
            </span>
          ))}
        </h1>
        <p className="hero-after mt-6 max-w-[34ch] md:mt-10 md:text-[1.1em]">{person.line}</p>
      </div>
      <p
        aria-hidden
        className="hero-after t-label absolute bottom-6 left-1/2 -translate-x-1/2 text-mute"
      >
        Scroll
      </p>
    </section>
  );
}
