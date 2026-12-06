import { useRef } from "react";
import { person } from "../content";
import { EASE, gsap, prefersReducedMotion, useGSAP } from "../lib/motion";
import { PAD } from "./type";

const words = person.name.split(" ");

/** A hairline draws across, then the name rises letter by letter, clipped by the page's bottom edge. */
export function Footer() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: ref.current, start: "top 85%", once: true },
      });
      tl.fromTo(".foot-rule", { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: EASE }).fromTo(
        ".foot-char",
        { yPercent: 100 },
        { yPercent: 0, duration: 1.2, stagger: 0.03, ease: "power2.inOut" },
        "-=0.5",
      );
      // Slight parallax: the name settles as the page reaches its end.
      gsap.fromTo(
        ".foot-name",
        { yPercent: -10 },
        {
          yPercent: 0,
          ease: "none",
          scrollTrigger: {
            trigger: ref.current,
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.8,
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <footer ref={ref} className="relative mt-[22vh] overflow-hidden">
      <div className={PAD}>
        <span aria-hidden className="foot-rule block h-px origin-left bg-line" />
        <div className="t-label mt-3 flex justify-between text-mute">
          <span>© 2026</span>
          <span>{person.city}</span>
        </div>
      </div>
      <p
        aria-hidden
        className={`foot-name t-display t-name mt-6 md:mt-10 ${PAD}`}
        style={{ marginBottom: "-0.2em" }}
      >
        {words.map((w, wi) => (
          <span key={w} className="block md:inline">
            {Array.from(w).map((ch, ci) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: letters repeat; position is the identity
                key={ci}
                className="-my-[0.14em] inline-block overflow-hidden py-[0.14em] align-bottom"
              >
                <span className="foot-char inline-block">{ch}</span>
              </span>
            ))}
            {wi < words.length - 1 && " "}
          </span>
        ))}
      </p>
    </footer>
  );
}
