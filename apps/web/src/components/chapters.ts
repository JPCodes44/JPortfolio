import { useEffect, useState } from "react";
import { chapters } from "../content";
import { prefersReducedMotion } from "../lib/motion";

/** Index of the chapter crossing the middle of the viewport. */
export function useCurrentChapter() {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const els = chapters
      .map((c) => document.getElementById(c.id))
      .filter((el): el is HTMLElement => el !== null);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = chapters.findIndex((c) => c.id === e.target.id);
          if (i >= 0) setCurrent(i);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const el of els) io.observe(el);
    return () => io.disconnect();
  }, []);
  return current;
}

export function scrollToChapter(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
