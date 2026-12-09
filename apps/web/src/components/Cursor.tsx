import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "../lib/motion";

/*
 * The pointer as a point of ink. A small dot glides after the mouse, a touch slower and smoother than the
 * real pointer and never snapping. Over anything worth knowing about, the dot itself opens into a small ink
 * box with paper type saying what the thing is: where a link goes, which figure a diagram is, what a control
 * does. Things you can act on also get an opal pearl that leans toward them. Hover changes are quick; only
 * the following is slow.
 *
 * Any element can describe itself with `data-cursor="text"` and an optional `data-cursor-kind="prefix"`.
 * Links, buttons and sliders are described from their own href and ARIA when they carry no such attributes.
 *
 * Mouse only: touch and pen keep the system behaviour, and the native cursor is hidden only once a real
 * mouse has moved, so nothing disappears if this never runs. State lives in classes on <html> (styles.css).
 */

const ACTION =
  "a[href], button, summary, label, select, input, textarea, [role='button'], [role='slider']";

/** How much of the remaining distance is covered per 60 Hz frame. Lower is slower and smoother. */
const DOT_FOLLOW = 0.17; // about 0.3 s to settle: just behind the hand, never snapping
const PEARL_FOLLOW = 0.11; // the light arrives just after the ink
/** The pearl leans this far toward the centre of targets no larger than MAGNET_MAX px. */
const MAGNET = 0.3;
const MAGNET_MAX = 260;
/** Resting dot diameter, px. */
const DOT = 7;
/** The open box sits this far from the pointer, so what is under it stays readable, and flips at the edges. */
const BOX_GAP = 12;

/** Frame-rate independent lerp factor equivalent to `per60` per 60 Hz frame. */
const ease = (per60: number, dt: number) => 1 - (1 - per60) ** (dt * 60);

type Info = { el: Element; kind: string; text: string; action: boolean };

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** What to say about whatever is under the pointer, from the innermost element that has something to say. */
function describe(from: Element | null): Info | null {
  const el = from?.closest(`${ACTION}, [data-cursor]`);
  if (!el) return null;
  const action = el.matches(ACTION);
  if (el instanceof HTMLElement && el.dataset.cursor) {
    return { el, kind: el.dataset.cursorKind ?? "", text: el.dataset.cursor, action };
  }
  if (el.getAttribute("role") === "slider") {
    const text = clean(el.getAttribute("aria-valuetext") ?? el.getAttribute("aria-label"));
    return { el, kind: "Drag", text, action };
  }
  if (el instanceof HTMLAnchorElement) {
    const href = el.getAttribute("href") ?? "";
    const label = clean(el.getAttribute("aria-label") ?? el.textContent).replace(/\s*↗$/, "");
    if (href.startsWith("#")) return { el, kind: "Jump to", text: label, action };
    if (href.startsWith("mailto:")) return { el, kind: "Write to", text: href.slice(7), action };
    if (href.startsWith("tel:")) return { el, kind: "Call", text: label, action };
    const text = `${el.hostname.replace(/^www\./, "")}${el.pathname.replace(/\/$/, "")}`;
    return { el, kind: "Open ↗", text, action };
  }
  return { el, kind: "", text: clean(el.getAttribute("aria-label") ?? el.textContent), action };
}

export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const kindRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const halo = haloRef.current;
    const box = boxRef.current;
    const words = wordsRef.current;
    const kindEl = kindRef.current;
    const textEl = textRef.current;
    if (!dot || !halo || !box || !words || !kindEl || !textEl) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const html = document.documentElement;
    const reduced = prefersReducedMotion();
    const pos = { x: 0, y: 0 }; // the real pointer
    const ink = { x: 0, y: 0 }; // the dot, gliding after it
    const trail = { x: 0, y: 0 }; // the pearl, slower still
    const size = { w: 0, h: 0 }; // the open box, measured from its words
    let shape = "";
    let over: Info | null = null;
    let seen = false;
    let running = false;
    let scrollCheck = 0;

    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const setHover = (from: Element | null) => {
      const next = describe(from);
      const changed = next?.kind !== over?.kind || next?.text !== over?.text;
      over = next;
      html.classList.toggle("cursor-hover", Boolean(next?.action));
      html.classList.toggle("cursor-info", Boolean(next?.text));
      if (!next?.text) return; // on leaving, the old words stay while the box closes
      if (changed) {
        kindEl.textContent = next.kind;
        textEl.textContent = next.text;
      }
      // Measured on every pass, not only when the words change: a late webfont changes their size.
      size.w = words.offsetWidth;
      size.h = words.offsetHeight;
    };

    /** Where the pearl wants to be: on the pointer, leaning toward the centre of a small target. */
    const pearlTarget = () => {
      if (!over?.action) return pos;
      const r = over.el.getBoundingClientRect();
      if (r.width > MAGNET_MAX || r.height > MAGNET_MAX) return pos;
      return {
        x: pos.x + (r.left + r.width / 2 - pos.x) * MAGNET,
        y: pos.y + (r.top + r.height / 2 - pos.y) * MAGNET,
      };
    };

    /**
     * The dot's shape: a circle centred on the pointer, or the box of words opening away from it
     * (below-right, flipping at the viewport edges). Only written when it changes, so CSS can ease it.
     */
    const shapeBox = () => {
      const open = Boolean(over?.text);
      const w = open ? size.w : DOT;
      const h = open ? size.h : DOT;
      const right = ink.x + BOX_GAP + size.w <= window.innerWidth - 8;
      const below = ink.y + BOX_GAP + size.h <= window.innerHeight - 8;
      const x = open ? (right ? BOX_GAP : -BOX_GAP - w) : -DOT / 2;
      const y = open ? (below ? BOX_GAP : -BOX_GAP - h) : -DOT / 2;
      const next = `${w}|${h}|${x}|${y}`;
      if (next === shape) return;
      shape = next;
      box.style.width = `${w}px`;
      box.style.height = `${h}px`;
      box.style.translate = `${x}px ${y}px`;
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
      shapeBox();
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
        html.classList.add("has-cursor");
      }
      html.classList.remove("cursor-out");
      setHover(e.target instanceof Element ? e.target : null);
      shapeBox();
      wake();
    };

    // The page can move under a still pointer: re-check what is beneath it, once per frame at most.
    const onScroll = () => {
      if (!seen || scrollCheck) return;
      scrollCheck = requestAnimationFrame(() => {
        scrollCheck = 0;
        setHover(document.elementFromPoint(pos.x, pos.y));
        shapeBox();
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
      html.classList.remove(
        "has-cursor",
        "cursor-hover",
        "cursor-info",
        "cursor-press",
        "cursor-out",
      );
    };
  }, []);

  return (
    <>
      <div ref={haloRef} className="cursor-halo" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot" aria-hidden="true">
        <div ref={boxRef} className="cursor-box">
          <div ref={wordsRef} className="cursor-words t-label">
            <span ref={kindRef} className="cursor-kind" />
            <span ref={textRef} />
          </div>
        </div>
      </div>
    </>
  );
}
