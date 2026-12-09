import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "../lib/motion";

/*
 * The pointer as a point of ink. A small dot glides after the mouse, a touch slower and smoother than the
 * real pointer and never snapping; over anything you can act on, an opal pearl develops around it, trails
 * further behind, and leans toward the thing it is over, like the monolith's light following along.
 * Mouse only: touch and pen keep the system behaviour, and the native cursor is hidden only once a real
 * mouse has moved, so nothing disappears if this never runs. State lives in classes on <html> (styles.css).
 */

const INTERACTIVE =
  "a[href], button, summary, label, select, input, textarea, [role='button'], [role='slider'], [data-cursor]";

/** How much of the remaining distance is covered per 60 Hz frame. Lower is slower and smoother. */
const DOT_FOLLOW = 0.17; // about 0.3 s to settle: just behind the hand, never snapping
const PEARL_FOLLOW = 0.075; // about 0.7 s: the light arrives after the ink
/** The pearl leans this far toward the centre of targets no larger than MAGNET_MAX px. */
const MAGNET = 0.3;
const MAGNET_MAX = 260;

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
    const pos = { x: 0, y: 0 }; // the real pointer
    const ink = { x: 0, y: 0 }; // the dot, gliding after it
    const trail = { x: 0, y: 0 }; // the pearl, slower still
    let over: Element | null = null; // the interactive element under the pointer
    let seen = false;
    let running = false;
    let scrollCheck = 0;

    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const setHover = (el: Element | null) => {
      over = el?.closest(INTERACTIVE) ?? null;
      html.classList.toggle("cursor-hover", Boolean(over));
    };

    /** Where the pearl wants to be: on the pointer, leaning toward the centre of a small target. */
    const pearlTarget = () => {
      const r = over?.getBoundingClientRect();
      if (!r || r.width > MAGNET_MAX || r.height > MAGNET_MAX) return pos;
      return {
        x: pos.x + (r.left + r.width / 2 - pos.x) * MAGNET,
        y: pos.y + (r.top + r.height / 2 - pos.y) * MAGNET,
      };
    };

    // Dot and pearl chase their targets; the ticker stops once both have arrived.
    const tick = (_time: number, deltaMs: number) => {
      const dt = Math.min(0.1, deltaMs / 1000);
      const kDot = reduced ? 1 : ease(DOT_FOLLOW, dt);
      const kPearl = reduced ? 1 : ease(PEARL_FOLLOW, dt);
      const goal = pearlTarget();
      ink.x += (pos.x - ink.x) * kDot;
      ink.y += (pos.y - ink.y) * kDot;
      trail.x += (goal.x - trail.x) * kPearl;
      trail.y += (goal.y - trail.y) * kPearl;
      const rest =
        Math.abs(pos.x - ink.x) + Math.abs(pos.y - ink.y) < 0.1 &&
        Math.abs(goal.x - trail.x) + Math.abs(goal.y - trail.y) < 0.1;
      if (rest) {
        ink.x = pos.x;
        ink.y = pos.y;
        trail.x = goal.x;
        trail.y = goal.y;
        gsap.ticker.remove(tick);
        running = false;
      }
      place(dot, ink.x, ink.y);
      place(halo, trail.x, trail.y);
    };
    const wake = () => {
      if (running) return;
      running = true;
      gsap.ticker.add(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!seen) {
        seen = true;
        ink.x = trail.x = pos.x;
        ink.y = trail.y = pos.y;
        place(dot, pos.x, pos.y);
        place(halo, pos.x, pos.y);
        html.classList.add("has-cursor");
      }
      html.classList.remove("cursor-out");
      setHover(e.target instanceof Element ? e.target : null);
      wake();
    };

    // The page can move under a still pointer: re-check what is beneath it, once per frame at most.
    const onScroll = () => {
      if (!seen || scrollCheck) return;
      scrollCheck = requestAnimationFrame(() => {
        scrollCheck = 0;
        setHover(document.elementFromPoint(pos.x, pos.y));
        wake();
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
