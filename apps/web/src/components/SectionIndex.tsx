import { useEffect, useRef } from "react";
import { chapters } from "../content";
import { useCurrentChapter } from "./chapters";
import { code } from "./type";

/** Fixed bottom-left "03 / 06" with a 40 px hairline showing page progress. */
export function SectionIndex() {
  const current = useCurrentChapter();
  const bar = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      // Step aside for the giant name at the foot of the page.
      if (box.current)
        box.current.style.opacity = max - window.scrollY < window.innerHeight * 0.6 ? "0" : "1";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      ref={box}
      aria-hidden
      className="t-label pointer-events-none fixed bottom-6 left-12 z-40 hidden items-center gap-4 transition-opacity duration-700 md:flex xl:left-20"
    >
      <span className="t-num">
        <span className="text-ink">{code(current)}</span>
        <span className="text-mute"> / {code(chapters.length - 1)}</span>
      </span>
      <span className="relative block h-px w-10 bg-line">
        <span
          ref={bar}
          className="absolute inset-0 origin-left bg-ink"
          style={{ transform: "scaleX(0)" }}
        />
      </span>
    </div>
  );
}
