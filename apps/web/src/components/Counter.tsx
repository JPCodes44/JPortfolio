import { useRef } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "../lib/motion";

const places = (n: number) => (String(n).split(".")[1] ?? "").length;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * A number whose digits roll into place once it enters the viewport: each digit is a 0-9 column
 * in a 1-digit window. Other characters stay still. The markup is static and React-owned; GSAP
 * only moves the columns. The final value is in the DOM for screen readers and without motion.
 */
export function Counter({
  value,
  decimals,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = `${prefix}${value.toFixed(decimals ?? places(value))}${suffix}`;
  const chars = Array.from(final);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const cols = gsap.utils.toArray<HTMLElement>("[data-digit]", el);
      gsap.fromTo(
        cols,
        { y: 0, yPercent: 0 },
        {
          yPercent: (_i: number, t: HTMLElement) => -Number(t.dataset.digit) * 10,
          duration: 0.9,
          ease: "power2.inOut",
          stagger: { each: 0.05, from: "end" },
          scrollTrigger: { trigger: el, start: "top 80%", once: true },
        },
      );
    },
    { scope: ref, dependencies: [final] },
  );

  return (
    <span className={`tabular-nums ${className ?? ""}`}>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden className="inline-flex items-start whitespace-pre">
        {chars.map((ch, i) => {
          const d = Number(ch);
          const key = `${i}${ch}`;
          if (ch === " " || Number.isNaN(d)) {
            return (
              <span key={key} className="block h-[1.1em] leading-[1.1em]">
                {ch}
              </span>
            );
          }
          return (
            <span key={key} className="block h-[1.1em] overflow-hidden leading-[1.1em]">
              <span
                data-digit={d}
                className="block"
                style={{ transform: `translateY(${-d * 10}%)` }}
              >
                {DIGITS.map((n) => (
                  <span key={n} className="block h-[1.1em]">
                    {n}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
