import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "../lib/motion";

/*
 * The pointer as a point of ink. A small dot sits exactly under the mouse; over anything you can act on,
 * an opal pearl develops around it and trails a little behind, like the monolith's light following along.
 * Mouse only: touch and pen keep the system behaviour, and the native cursor is hidden only once a real
 * mouse has moved, so nothing disappears if this never runs. State lives in classes on <html> (styles.css).
 */

const INTERACTIVE =
  "a[href], button, summary, label, select, input, textarea, [role='button'], [role='slider'], [data-cursor]";

/** Frame-rate independent lerp factor equivalent to `per60` per 60 Hz frame. */
const ease = (per60: number, dt: number) => 1 - (1 - per60) ** (dt * 60);

export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const halo = haloRef.current;
    if (!dot || !halo) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const html = document.documentElement;
    const reduced = prefersReducedMotion();
    const pos = { x: 0, y: 0 };
    const trail = { x: 0, y: 0 };
    let seen = false;
    let running = false;
    let scrollCheck = 0;

    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const setHover = (el: Element | null) => {
      html.classList.toggle("cursor-hover", Boolean(el?.closest(INTERACTIVE)));
    };

    // The pearl chases the dot and stops ticking once it has caught up.
    const tick = (_time: number, deltaMs: number) => {
      const k = reduced ? 1 : ease(0.16, Math.min(0.1, deltaMs / 1000));
      trail.x += (pos.x - trail.x) * k;
      trail.y += (pos.y - trail.y) * k;
      if (Math.abs(pos.x - trail.x) < 0.1 && Math.abs(pos.y - trail.y) < 0.1) {
        trail.x = pos.x;
        trail.y = pos.y;
        gsap.ticker.remove(tick);
        running = false;
      }
      place(halo, trail.x, trail.y);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      place(dot, pos.x, pos.y);
      if (!seen) {
        seen = true;
        trail.x = pos.x;
        trail.y = pos.y;
        place(halo, pos.x, pos.y);
        html.classList.add("has-cursor");
      }
      html.classList.remove("cursor-out");
      setHover(e.target instanceof Element ? e.target : null);
      if (!running) {
        running = true;
        gsap.ticker.add(tick);
      }
    };

    // The page can move under a still pointer: re-check what is beneath it, once per frame at most.
    const onScroll = () => {
      if (!seen || scrollCheck) return;
      scrollCheck = requestAnimationFrame(() => {
        scrollCheck = 0;
        setHover(document.elementFromPoint(pos.x, pos.y));
      });
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") html.classList.add("cursor-press");
      else html.classList.add("cursor-out"); // a finger took over
    };
    const onUp = () => html.classList.remove("cursor-press");
    const onLeave = () => html.classList.add("cursor-out");

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("blur", onLeave);
    html.addEventListener("mouseleave", onLeave);

    return () => {
      gsap.ticker.remove(tick);
      cancelAnimationFrame(scrollCheck);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("blur", onLeave);
      html.removeEventListener("mouseleave", onLeave);
      html.classList.remove("has-cursor", "cursor-hover", "cursor-press", "cursor-out");
    };
  }, []);

  return (
    <>
      <div ref={haloRef} className="cursor-halo" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
    </>
  );
}
