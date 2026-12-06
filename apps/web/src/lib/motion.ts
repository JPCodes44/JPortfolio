import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, DrawSVGPlugin, MotionPathPlugin);

/** The site's one easing. Nothing bouncy, ever. */
export const EASE = "sine.inOut";

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Lenis smooth scroll driven by GSAP's ticker so ScrollTrigger stays in sync. */
export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {};
  const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

const ownOpacity = (el: Element) => Number.parseFloat(getComputedStyle(el).opacity) || 1;

/**
 * Line art draws itself: strokes start as pale ghosts and settle to their own ink.
 * Call inside useGSAP. Pass `scrollTrigger` in vars, or add the returned timeline to another timeline.
 * Do not call under reduced motion: the finished drawing is the fallback.
 *
 * Not DrawSVG: our strokes use `vector-effect: non-scaling-stroke`, which makes the browser measure dashes in
 * screen pixels, so the dash length is scaled by the SVG's on-screen size here. Dashed classes (ink-dash,
 * ink-center) keep their pattern and develop instead of drawing. Each element ends at its class opacity.
 */
export function drawIn(targets: gsap.TweenTarget, vars: gsap.TweenVars = {}) {
  const { stagger = 0.06, duration = 0.9, ease = EASE, scrollTrigger, delay, ...rest } = vars;
  const tl = gsap.timeline({
    scrollTrigger,
    delay: typeof delay === "number" ? delay : undefined,
  });
  const step = typeof stagger === "number" ? stagger : 0.06;
  gsap.utils.toArray<SVGGeometryElement>(targets).forEach((el, i) => {
    // Clear anything a previous run left inline (StrictMode runs effects twice) before measuring.
    el.style.strokeDasharray = "";
    el.style.strokeDashoffset = "";
    el.style.opacity = "";
    const style = getComputedStyle(el);
    const own = Number.parseFloat(style.opacity) || 1;
    const dashed = style.strokeDasharray !== "none" || typeof el.getTotalLength !== "function";
    if (dashed) {
      tl.fromTo(
        el,
        { opacity: 0 },
        { opacity: own, duration, ease, clearProps: "opacity", ...rest },
        i * step,
      );
      return;
    }
    const scaled = style.vectorEffect === "non-scaling-stroke";
    const length = el.getTotalLength();
    const state = { p: 0 };
    const render = () => {
      if (state.p >= 1) {
        el.style.strokeDasharray = "";
        el.style.strokeDashoffset = "";
        el.style.opacity = "";
        return;
      }
      const m = scaled ? el.getScreenCTM() : null;
      const len = length * (m ? Math.hypot(m.a, m.b) : 1) + 1;
      el.style.strokeDasharray = `${len} ${len}`;
      el.style.strokeDashoffset = `${len * (1 - state.p)}`;
      el.style.opacity = `${state.p <= 0 ? 0 : own * (0.15 + 0.85 * Math.min(1, state.p * 1.5))}`;
    };
    render();
    tl.to(state, { p: 1, duration, ease, onUpdate: render, ...rest }, i * step);
  });
  return tl;
}

/** Text, numbers and labels develop out of white, each to its own class opacity (so muted stays muted). */
export function develop(targets: gsap.TweenTarget, vars: gsap.TweenVars = {}) {
  const els = gsap.utils.toArray<Element>(targets);
  const own = els.map(ownOpacity);
  return gsap.fromTo(
    els,
    { opacity: 0, filter: "blur(8px)" },
    {
      opacity: (i: number) => own[i] ?? 1,
      filter: "blur(0px)",
      duration: 1,
      stagger: 0.08,
      ease: EASE,
      ...vars,
    },
  );
}

/**
 * Run a per-frame callback only while `el` is on screen and the tab is visible.
 * `cb(t, dt)` gets seconds. Returns a cleanup. Never starts under reduced motion.
 */
export function loopWhileVisible(el: Element, cb: (t: number, dt: number) => void) {
  if (prefersReducedMotion()) return () => {};
  let on = false;
  let last = 0;
  const tick = (time: number) => {
    if (document.hidden) return;
    const dt = Math.min(0.05, last ? time - last : 0.016);
    last = time;
    cb(time, dt);
  };
  const io = new IntersectionObserver(([e]) => {
    if (e?.isIntersecting && !on) {
      on = true;
      last = 0;
      gsap.ticker.add(tick);
    } else if (!e?.isIntersecting && on) {
      on = false;
      gsap.ticker.remove(tick);
    }
  });
  io.observe(el);
  return () => {
    io.disconnect();
    gsap.ticker.remove(tick);
  };
}

/** Size a canvas to its CSS box with DPR capped at 2. Returns the 2D context scaled to CSS px. */
export function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

export { DrawSVGPlugin, gsap, MotionPathPlugin, ScrollTrigger, SplitText, useGSAP };
