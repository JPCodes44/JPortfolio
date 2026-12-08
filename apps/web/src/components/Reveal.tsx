import { type ReactNode, useRef } from "react";
import { EASE, gsap, prefersReducedMotion, SplitText, useGSAP } from "../lib/motion";

type Mode = "develop" | "lines" | "words";

/**
 * Brings its content in as it scrolls into view.
 * - `develop` (default): out of white with blur and a 16 px rise, once.
 * - `lines`: titles, per line: blur 10 → 0, y 24 → 0, 0.9 s, stagger 0.1 s, at `top 75%`, once.
 * - `words`: lead paragraphs, words 25% → 100% opacity scrubbed with scroll.
 * Under reduced motion everything is shown as it is.
 */
export function Reveal({
  children,
  className,
  mode = "develop",
  each = false,
  select,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  mode?: Mode;
  /** Animate each direct child in turn. */
  each?: boolean;
  /** Or each descendant matching this selector in turn. */
  select?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    (_, contextSafe) => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const targets: Element[] = select
        ? Array.from(el.querySelectorAll(select))
        : each
          ? Array.from(el.children)
          : [el];

      if (mode === "develop") {
        gsap.fromTo(
          targets,
          { opacity: 0, y: 16, filter: "blur(8px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 1,
            stagger: 0.14,
            delay,
            ease: EASE,
            clearProps: "filter,transform",
            scrollTrigger: { trigger: el, start: "top 86%", once: true },
          },
        );
        return;
      }

      // Split only once fonts are in, so line breaks are the real ones.
      const split = contextSafe?.(() => {
        if (!el.isConnected) return;
        if (mode === "lines") {
          const s = SplitText.create(targets, { type: "lines" });
          gsap.set(targets, { opacity: 1 });
          gsap.fromTo(
            s.lines,
            { opacity: 0, y: 24, filter: "blur(10px)" },
            {
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              duration: 0.9,
              stagger: 0.1,
              delay,
              ease: "power2.inOut",
              scrollTrigger: { trigger: el, start: "top 75%", once: true },
              onComplete: () => s.revert(),
            },
          );
        } else {
          const s = SplitText.create(targets, { type: "words" });
          gsap.set(targets, { opacity: 1 });
          gsap.fromTo(
            s.words,
            { opacity: 0.25 },
            {
              opacity: 1,
              stagger: 0.1,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top 80%",
                end: "top 45%",
                scrub: 0.8,
                // Never leave words dim once the reader has passed them.
                onLeave: () => gsap.set(s.words, { opacity: 1 }),
              },
            },
          );
        }
      });
      // Hidden until split so there is no flash of the unsplit text.
      gsap.set(targets, { opacity: 0 });
      document.fonts.ready.then(() => split?.());
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
