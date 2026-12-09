import { useId, useRef } from "react";
import {
  develop,
  drawIn,
  EASE,
  fitCanvas,
  gsap,
  loopWhileVisible,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "../lib/motion";
import {
  BETA,
  boreBottomY,
  boreTopY,
  type Channel,
  hMm,
  isoVelocityPath,
  locate,
  MM,
  offMm,
  outerMm,
  Q0,
  R_PIPE,
  R_THROAT,
  readouts,
  speed,
  streamlinePath,
  streamPoint,
  U_PEAK,
  wallPaths,
  X_END,
  X_START,
  X_TAP1,
  X_TAP2,
  xView,
  Y0,
} from "./flowModel";

/* =====================================================================================
 * Isometric outline, built from a small 3D model (mm) and projected on true 30° axes.
 * X runs along the tube (inlet at -X), Y across it, Z up. The viewer sits at (-1, -1, 1),
 * so the -X, -Y and +Z faces are the visible ones. Occlusion is painter's order with
 * paper-filled silhouettes, far to near.
 * ===================================================================================== */

type P2 = [number, number];
type P3 = [number, number, number];
const C30 = Math.cos(Math.PI / 6);
const proj = ([X, Y, Z]: P3): P2 => [C30 * (X - Y), -0.5 * (X + Y) - Z];
const DEG = Math.PI / 180;

type Shape = { layer: "fill" | "edge" | "thin" | "hidden" | "center"; pts: P2[]; closed?: boolean };
const shapes: Shape[] = [];
const fill = (pts: P2[]) => shapes.push({ layer: "fill", pts, closed: true });
const edge = (pts: P2[], closed = false) => shapes.push({ layer: "edge", pts, closed });
const hidden = (pts: P2[]) => shapes.push({ layer: "hidden", pts });
const center = (pts: P2[]) => shapes.push({ layer: "center", pts });

const steps = (a: number, b: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

type Tube = {
  x0: number;
  x1: number;
  r: (X: number) => number;
  y?: (X: number) => number;
  z?: (X: number) => number;
  start?: "full" | "outer" | "none";
  end?: "outer" | "none";
  rings?: number[];
  n?: number;
};

function ringPt(X: number, th: number, t: Tube): P2 {
  const r = t.r(X);
  return proj([X, (t.y?.(X) ?? 0) + r * Math.cos(th), (t.z?.(X) ?? 0) + r * Math.sin(th)]);
}
function arc(X: number, a: number, b: number, t: Tube) {
  return steps(a * DEG, b * DEG, 48).map((th) => ringPt(X, th, t));
}

/** A tube of revolution about a (possibly offset) axis along X. */
function tube(t: Tube) {
  const xs = steps(t.x0, t.x1, t.n ?? 60);
  const silA = xs.map((X) => ringPt(X, 45 * DEG, t));
  const silB = xs.map((X) => ringPt(X, 225 * DEG, t));
  fill([...arc(t.x0, 225, 405, t), ...silA, ...arc(t.x1, 45, 225, t), ...[...silB].reverse()]);
  edge(silA);
  edge(silB);
  if (t.start === "full") edge(arc(t.x0, 0, 360, t), true);
  if (t.start === "outer") edge(arc(t.x0, 225, 405, t));
  if (t.end === "outer") edge(arc(t.x1, 45, 225, t));
  for (const X of t.rings ?? []) shapes.push({ layer: "thin", pts: arc(X, 45, 225, t) });
}

/** Convex hull (monotone chain) of projected points. */
function hull(points: P2[]) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower.at(-2) as P2, lower.at(-1) as P2, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2) as P2, upper.at(-1) as P2, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

type Rect = { cx: number; cy: number; lx: number; ly: number; z: number };
const corners = (r: Rect) => {
  const a = r.cx - r.lx / 2;
  const b = r.cx + r.lx / 2;
  const c = r.cy - r.ly / 2;
  const d = r.cy + r.ly / 2;
  // order: (-X,-Y), (+X,-Y), (+X,+Y), (-X,+Y)
  return [
    [a, c, r.z],
    [b, c, r.z],
    [b, d, r.z],
    [a, d, r.z],
  ] as P3[];
};

/** A box or frustum between two horizontal rectangles; draws visible edges, dashes hidden ones. */
function prism(bot: Rect, top: Rect, opts: { topEdges?: boolean; hiddenEdges?: boolean } = {}) {
  const B = corners(bot).map(proj);
  const T = corners(top).map(proj);
  fill(hull([...B, ...T]));
  const [b0, b1, b2, b3] = B as [P2, P2, P2, P2];
  const [t0, t1, t2, t3] = T as [P2, P2, P2, P2];
  if (opts.topEdges !== false) edge([t0, t1, t2, t3], true);
  edge([b3, b0, b1]);
  edge([b0, t0]);
  edge([b1, t1]);
  edge([b3, t3]);
  if (opts.hiddenEdges) {
    hidden([b1, b2, b3]);
  }
}

/* ---- The part (dimensions in mm, read off the CAD views) ---- */
const R_OUT = R_PIPE + 2.5; // pipe outer radius
const LOBE_Z = () => 0;
/** Where the lobes leave the pipe silhouette (the pipe is drawn up to here). */
const X_JOIN = (() => {
  let X = -100;
  while (offMm(X) * Math.SQRT1_2 + outerMm(X) < R_OUT && X < -60) X += 0.25;
  return -X;
})();
const TRAY_X = 30;

// Base box and tapered neck (farthest)
const BOX = { cx: TRAY_X, cy: 0, lx: 70, ly: 60 };
prism({ ...BOX, z: -58 }, { ...BOX, z: -28 }, { hiddenEdges: true });
prism({ ...BOX, lx: 52, ly: 44, z: -28 }, { ...BOX, lx: 34, ly: 24, z: -6 });

// Twin lobes: far (+Y) then near (-Y)
for (const sgn of [1, -1]) {
  tube({
    x0: -100,
    x1: 100,
    r: outerMm,
    y: (X) => sgn * offMm(X),
    z: LOBE_Z,
    start: "none",
    end: "none",
    n: 120,
    rings: [-54, 0, 46],
  });
}

// Outlet collar and pipe, inlet pipe and collar
tube({ x0: 136, x1: 150, r: () => R_OUT + 2, start: "full", end: "outer", n: 8 });
tube({ x0: X_JOIN, x1: 136, r: () => R_OUT, start: "none", end: "none", n: 20 });
tube({ x0: -136, x1: -X_JOIN, r: () => R_OUT, start: "none", end: "none", n: 20 });
tube({ x0: -150, x1: -136, r: () => R_OUT + 2, start: "full", end: "outer", n: 8 });
// Bore of the inlet, seen through the open end
edge(arc(-150, 0, 360, { x0: 0, x1: 0, r: () => R_PIPE }), true);

// Sensor bosses near each end
for (const bx of [-114, 114]) {
  prism(
    { cx: bx, cy: 0, lx: 12, ly: 10, z: R_OUT - 1.5 },
    { cx: bx, cy: 0, lx: 12, ly: 10, z: R_OUT + 4 },
  );
}

// Hopper tray on top: tapered underside, vertical rim band, open top
const TRAY = { cx: TRAY_X, cy: 0, lx: 60, ly: 52 };
const TRAY_TOP = 40;
prism({ ...TRAY, lx: 40, ly: 34, z: 15 }, { ...TRAY, z: 29 }, { topEdges: false });
prism({ ...TRAY, z: 29 }, { ...TRAY, z: TRAY_TOP });
{
  const inner = corners({ ...TRAY, lx: TRAY.lx - 8, ly: TRAY.ly - 8, z: TRAY_TOP }).map(proj);
  const floor = corners({ ...TRAY, lx: 18, ly: 14, z: 27 }).map(proj);
  const [i0, i1, i2, i3] = inner as [P2, P2, P2, P2];
  const [f0, f1, f2, f3] = floor as [P2, P2, P2, P2];
  edge([i0, i1, i2, i3], true);
  edge([f1, f2, f3]);
  edge([i1, f1]);
  edge([i2, f2]);
  edge([i3, f3]);
  hidden([f3, f0, f1]);
  hidden([i0, f0]);
}

// Pressure taps: one on the inlet pipe, one at the throat of the near lobe
const NEAR_LOBE: Tube = { x0: 0, x1: 0, r: outerMm, y: (X) => -offMm(X), z: LOBE_Z };
const TAP_A = ringPt(-124, 120 * DEG, { x0: 0, x1: 0, r: () => R_OUT });
const TAP_B = ringPt(0, 125 * DEG, NEAR_LOBE);

// Hidden: the bore of the near lobe (shows the throat), and the inlet bore
{
  const bore: Tube = { x0: -98, x1: 98, r: hMm, y: (X) => -offMm(X), z: LOBE_Z };
  const xs = steps(-96, 96, 96);
  hidden(xs.map((X) => ringPt(X, 45 * DEG, bore)));
  hidden(xs.map((X) => ringPt(X, 225 * DEG, bore)));
}

// Centrelines: tube axis, and crosshair on the inlet opening
center([proj([-166, 0, 0]), proj([166, 0, 0])]);
center([proj([-150, -R_OUT - 8, 0]), proj([-150, R_OUT + 8, 0])]);
center([proj([-150, 0, -R_OUT - 8]), proj([-150, 0, R_OUT + 8])]);

/* ---- Fit into the plate and stringify ---- */
const ISO_BOX = { x0: 70, x1: 610, y0: 54, y1: 342 };
const fitIso = (() => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of shapes) {
    if (s.layer === "center") continue;
    for (const [x, y] of s.pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const k = Math.min(
    (ISO_BOX.x1 - ISO_BOX.x0) / (maxX - minX),
    (ISO_BOX.y1 - ISO_BOX.y0) / (maxY - minY),
  );
  const ox = (ISO_BOX.x0 + ISO_BOX.x1) / 2 - (k * (minX + maxX)) / 2;
  const oy = (ISO_BOX.y0 + ISO_BOX.y1) / 2 - (k * (minY + maxY)) / 2;
  return (p: P2): P2 => [ox + k * p[0], oy + k * p[1]];
})();
const pathD = (pts: P2[], closed?: boolean) =>
  `${pts
    .map((p, i) => {
      const [x, y] = fitIso(p);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("")}${closed ? "Z" : ""}`;

/** Painter's order: each solid is its paper fill followed by its edges. */
const ISO_SOLID = shapes
  .filter((s) => s.layer === "fill" || s.layer === "edge" || s.layer === "thin")
  .map((s, i) => ({ id: `s${i}`, kind: s.layer, d: pathD(s.pts, s.closed) }));
const ISO_HIDDEN = shapes.filter((s) => s.layer === "hidden").map((s) => pathD(s.pts));
const ISO_CENTER = shapes.filter((s) => s.layer === "center").map((s) => pathD(s.pts));

const isoPt = (p: P3) => fitIso(proj(p));
const FAR_LOBE: Tube = { x0: 0, x1: 0, r: outerMm, y: offMm, z: LOBE_Z };
const callout = (n: number, at: P2[], to: (at: P2[]) => P2) => ({ n, at, to: to(at) });
const CALLOUTS = [
  callout(1, [fitIso(ringPt(-150, 0, { x0: 0, x1: 0, r: () => R_OUT + 2 }))], ([a]) => [
    (a?.[0] ?? 0) - 26,
    (a?.[1] ?? 0) + 22,
  ]),
  callout(2, [fitIso(ringPt(-60, 45 * DEG, FAR_LOBE))], ([a]) => [
    (a?.[0] ?? 0) - 26,
    (a?.[1] ?? 0) - 40,
  ]),
  callout(3, [fitIso(TAP_A), fitIso(TAP_B)], ([a, b]) => [
    ((a?.[0] ?? 0) + (b?.[0] ?? 0)) / 2 + 10,
    Math.max(a?.[1] ?? 0, b?.[1] ?? 0) + 46,
  ]),
  callout(4, [isoPt([TRAY_X + 30, -26, 34]), isoPt([TRAY_X + 35, -30, -42])], ([a, b]) => [
    Math.max(a?.[0] ?? 0, b?.[0] ?? 0) + 34,
    ((a?.[1] ?? 0) + (b?.[1] ?? 0)) / 2,
  ]),
];
const TAP_VIEW = [fitIso(TAP_A), fitIso(TAP_B)];
const CALLOUT_TEXT = ["Inlet", "Twin Venturi channels", "Pressure taps", "Sensor tray and base"];

/* =====================================================================================
 * Plan section: everything from flowModel.
 * ===================================================================================== */
const WALLS = wallPaths();
const ISO_LEVELS = [0.5, 0.68, 0.86].map((f) => f * U_PEAK);
const ISO_LINES = ISO_LEVELS.flatMap((u) => [isoVelocityPath(u, 0), isoVelocityPath(u, 1)]);
const STREAM_S = Array.from({ length: 7 }, (_, i) => -1 + (2 * (i + 0.5)) / 7);
const STREAMLINES = ([0, 1] as const).flatMap((ch) => STREAM_S.map((s) => streamlinePath(s, ch)));
const fluidPath = WALLS.fluid;

const NOMINAL = readouts(Q0);
const fmt = {
  u1: (v: number) => v.toFixed(2),
  u2: (v: number) => v.toFixed(2),
  dP: (v: number) => v.toFixed(1),
  mdot: (v: number) => (v * 1000).toFixed(2),
};
// In the readout row, so nothing sits below y = 350 (the fullscreen plate only guarantees 14..350).
const LEGEND = { x: 488, y: 328, w: 104, h: 5 };
const U_LEGEND_MAX = U_PEAK.toFixed(1);

const TAP1_X = xView(X_TAP1);
const TAP2_X = xView(X_TAP2);
const D_X = 26;
const THROAT_X = xView(0);
const DP_Y = 108;
const NOCAPS = { textTransform: "none" } as const;

/* ---- Colour: read the tokens, so nothing is hard-coded here ---- */
type RGB = [number, number, number];
function token(name: string, fallback: RGB): RGB {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#?([0-9a-f]{6})$/i.exec(v);
  if (!m?.[1]) return fallback;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
function makeColormap() {
  const paper = token("--color-paper", [247, 246, 243]);
  const accent = token("--color-accent", [232, 100, 44]);
  // A very faint cool pearl, pulled from the paper itself.
  const pearl: RGB = [paper[0] - 17, paper[1] - 10, paper[2] - 2];
  return (t: number): RGB => {
    if (t < 0.84) return mix(paper, pearl, smooth(t / 0.84));
    return mix(pearl, accent, 0.72 * smooth((t - 0.84) / 0.16) ** 1.6);
  };
}

/** Paint the static field layer: velocity contour, streamlines, legend strip. */
function paintField(canvas: HTMLCanvasElement) {
  const { ctx, width } = fitCanvas(canvas);
  if (!ctx || width === 0) return;
  const dpr = canvas.width / width;
  const sc = width / 640;
  const ink = token("--color-ink", [17, 17, 17]);
  const cmap = makeColormap();

  // Contour on a small offscreen grid, drawn scaled up and clipped to the bore.
  const G = 2;
  const gw = 640 / G;
  const gh = 400 / G;
  const off = document.createElement("canvas");
  off.width = gw;
  off.height = gh;
  const octx = off.getContext("2d");
  if (!octx) return;
  const img = octx.createImageData(gw, gh);
  for (let j = 0; j < gh; j++) {
    const y = (j + 0.5) * G;
    if (y < Y0 - 70 || y > Y0 + 70) continue;
    for (let i = 0; i < gw; i++) {
      const x = (i + 0.5) * G;
      const loc = locate(x, y);
      if (!loc) continue;
      const t = speed(x, Math.max(-0.999, Math.min(0.999, loc.s)), loc.ch) / U_PEAK;
      const c = cmap(t);
      const k = (j * gw + i) * 4;
      img.data[k] = c[0];
      img.data[k + 1] = c[1];
      img.data[k + 2] = c[2];
      img.data[k + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);

  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0);
  ctx.clearRect(0, 0, 640, 400);
  ctx.save();
  ctx.clip(new Path2D(fluidPath), "evenodd");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.globalAlpha = 0.7;
  ctx.drawImage(off, 0, 0, 640, 400);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = `rgba(${ink.join(",")},0.2)`;
  ctx.lineWidth = 0.6 / sc;
  for (const d of STREAMLINES) ctx.stroke(new Path2D(d));
  ctx.restore();

  // Legend strip
  for (let i = 0; i < LEGEND.w; i++) {
    const c = cmap(i / (LEGEND.w - 1));
    ctx.fillStyle = `rgb(${c.map(Math.round).join(",")})`;
    ctx.fillRect(LEGEND.x + i, LEGEND.y, 1.2, LEGEND.h);
  }
}

/* ---- Particles ---- */
type Particle = { x: number; s: number; ch: Channel };
function spawn(anywhere: boolean): Particle {
  const ch: Channel = Math.random() < 0.5 ? 0 : 1;
  const s = (Math.random() * 2 - 1) * 0.97;
  if (!anywhere) return { x: X_START + Math.random() * 3, s, ch };
  // Flux-uniform start: density along x proportional to 1 / u.
  const uMin = 0.3;
  for (;;) {
    const x = X_START + Math.random() * (X_END - X_START);
    if (Math.random() < uMin / speed(x, s, ch)) return { x, s, ch };
  }
}
/** viewBox units per second for 1 m/s. */
const VIS = 24;

export function FlowScene() {
  const svgRef = useRef<SVGSVGElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const partRef = useRef<HTMLCanvasElement>(null);
  const u1Ref = useRef<SVGTSpanElement>(null);
  const u2Ref = useRef<SVGTSpanElement>(null);
  const dpRef = useRef<SVGTSpanElement>(null);
  const mRef = useRef<SVGTSpanElement>(null);
  const uid = useId().replace(/:/g, "");
  const hatchId = `hatch-${uid}`;

  useGSAP(
    () => {
      const svg = svgRef.current;
      const field = fieldRef.current;
      const part = partRef.current;
      if (!svg || !field || !part) return;
      const q = gsap.utils.selector(svg);

      paintField(field);
      let pctx: CanvasRenderingContext2D | null = null;
      let sc = 1;
      const fitParticles = () => {
        const fit = fitCanvas(part);
        pctx = fit.ctx;
        sc = fit.width / 640;
        const dpr = fit.width ? part.width / fit.width : 1;
        pctx?.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0);
      };
      fitParticles();
      let lastW = field.getBoundingClientRect().width;
      const ro = new ResizeObserver(() => {
        const w = field.getBoundingClientRect().width;
        if (Math.abs(w - lastW) < 1) return;
        lastW = w;
        paintField(field);
        fitParticles();
      });
      ro.observe(field);

      if (prefersReducedMotion()) {
        gsap.set(q(".iso"), { opacity: 0 });
        gsap.set([q(".plan"), field], { opacity: 1 });
        gsap.set(part, { opacity: 0 });
        gsap.set(q(".stage"), { opacity: 0.35 });
        gsap.set(q(".stage-3"), { opacity: 1 });
        return () => ro.disconnect();
      }

      /* ---- Particle loop ---- */
      const state = { flow: 0 };
      const small = window.innerWidth < 600;
      const count = small ? 260 : 680;
      const ps: Particle[] = Array.from({ length: count }, () => spawn(true));
      const ink = token("--color-ink", [17, 17, 17]);
      let clock = 0;
      let lastText = 0;
      let lastScrub = 0;
      let noise = 0;
      let wasOn = false;
      const setText = (Q: number) => {
        const r = readouts(Q);
        if (u1Ref.current) u1Ref.current.textContent = fmt.u1(r.u1);
        if (u2Ref.current) u2Ref.current.textContent = fmt.u2(r.u2);
        if (dpRef.current) dpRef.current.textContent = fmt.dP(r.dP);
        if (mRef.current) mRef.current.textContent = fmt.mdot(r.mdot);
      };
      const stopLoop = loopWhileVisible(svg, (_t, dt) => {
        const ctx = pctx;
        if (!ctx) return;
        const on = state.flow > 0.01;
        if (!on) {
          if (wasOn) ctx.clearRect(0, 0, 640, 400);
          wasOn = false;
          return;
        }
        if (!wasOn) ctx.clearRect(0, 0, 640, 400);
        wasOn = true;
        clock += dt;
        // Slow, physically plausible drift of the flow: two slow sines and a damped random walk.
        noise += (Math.random() - 0.5) * 0.02 - noise * 0.04;
        const qf =
          1 +
          0.035 * Math.sin((2 * Math.PI * clock) / 6.3) +
          0.012 * Math.sin((2 * Math.PI * clock) / 2.1 + 1.3) +
          noise;
        if (clock - lastText > 0.3) {
          lastText = clock;
          setText(Q0 * qf);
        }

        // Fade the old trails toward the paper underneath.
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 5)})`;
        ctx.fillRect(0, 0, 640, 400);
        // Periodic scrub: a stronger pass removes the faint residue that 8-bit fades leave.
        if (clock - lastScrub > 2.5) {
          lastScrub = clock;
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(0, 0, 640, 400);
        }
        ctx.globalCompositeOperation = "source-over";

        ctx.strokeStyle = `rgba(${ink.join(",")},${((small ? 0.45 : 0.62) * state.flow).toFixed(3)})`;
        ctx.lineWidth = (small ? 0.8 : 1.05) / sc;
        ctx.lineCap = "round";
        ctx.beginPath();
        const k = VIS * qf * dt;
        for (let i = 0; i < ps.length; i++) {
          const p = ps[i] as Particle;
          const [x0, y0] = streamPoint(p.x, p.s, p.ch);
          // Midpoint step keeps the particle honest through the steep throat gradient.
          const u0 = speed(p.x, p.s, p.ch);
          const xm = p.x + 0.5 * u0 * k;
          p.x += speed(Math.min(X_END, xm), p.s, p.ch) * k;
          if (p.x >= X_END) {
            ps[i] = spawn(false);
            continue;
          }
          const [x1, y1] = streamPoint(p.x, p.s, p.ch);
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1 + 0.01, y1);
        }
        ctx.stroke();
      });

      /* ---- Timeline: outline, section, flow ---- */
      const mm = gsap.matchMedia();
      mm.add({ desktop: "(min-width: 900px)", mobile: "(max-width: 899.98px)" }, (c) => {
        const tl = gsap.timeline({ paused: true, defaults: { ease: EASE } });
        gsap.set(q(".plan"), { opacity: 0 });
        gsap.set([field, part], { opacity: 0 });
        gsap.set(q(".stage"), { opacity: 0.3 });
        state.flow = 0;
        setText(Q0);

        tl.to(q(".stage-1"), { opacity: 1, duration: 0.4 }, 0);
        tl.add(drawIn(q(".iso-edge"), { duration: 0.9, stagger: 0.012 }), 0);
        tl.add(develop(q(".iso-hidden"), { duration: 0.7, stagger: 0.05 }), 1.3);
        tl.add(develop(q(".iso-center"), { duration: 0.6, stagger: 0.05 }), 1.7);
        tl.add(drawIn(q(".iso-leader"), { duration: 0.5, stagger: 0.12 }), 2.0);
        tl.add(develop(q(".iso-note"), { duration: 0.6, stagger: 0.08 }), 2.2);
        // Fade through white to the plan section.
        tl.to(q(".iso"), { opacity: 0, filter: "blur(6px)", duration: 0.8 }, 3.6);
        tl.to(q(".stage-1"), { opacity: 0.3, duration: 0.4 }, 3.6);
        tl.to(q(".stage-2"), { opacity: 1, duration: 0.4 }, 4.0);
        tl.set(q(".plan"), { opacity: 1 }, 4.3);
        tl.add(drawIn(q(".plan-wall"), { duration: 1, stagger: 0.08 }), 4.3);
        tl.add(develop(q(".plan-center"), { duration: 0.6 }), 4.6);
        tl.fromTo(q(".plan-hatch"), { opacity: 0 }, { opacity: 0.45, duration: 0.6 }, 5.0);
        tl.add(drawIn(q(".plan-dim"), { duration: 0.5, stagger: 0.04 }), 5.2);
        tl.add(develop(q(".plan-note"), { duration: 0.6, stagger: 0.05 }), 5.5);
        tl.to(q(".stage-2"), { opacity: 0.3, duration: 0.4 }, 6.4);
        tl.to(q(".stage-3"), { opacity: 1, duration: 0.4 }, 6.4);
        tl.to(field, { opacity: 1, duration: 1 }, 6.4);
        tl.to(part, { opacity: 1, duration: 0.2 }, 6.6);
        tl.to(state, { flow: 1, duration: 1.2 }, 6.6);
        tl.add(develop(q(".plan-iso"), { duration: 0.8, stagger: 0.06 }), 7.0);
        tl.add(develop(q(".plan-read"), { duration: 0.6, stagger: 0.06 }), 7.2);
        tl.to({}, { duration: 1 }, 7.8);

        if (c.conditions?.desktop) {
          // The frame fills the viewport (styles.css, .plate-fill): pin the plate when the frame reaches the top.
          const pinEl = (svg.closest(".plate") as HTMLElement | null) ?? svg.parentElement;
          ScrollTrigger.create({
            trigger: svg.parentElement,
            pin: pinEl,
            start: "top top",
            end: () => `+=${window.innerHeight * 2.5}`,
            scrub: 0.6,
            animation: tl,
            invalidateOnRefresh: true,
          });
        } else {
          ScrollTrigger.create({
            trigger: svg,
            start: "top 75%",
            once: true,
            onEnter: () => {
              tl.play();
            },
          });
        }
      });

      return () => {
        mm.revert();
        stopLoop();
        ro.disconnect();
      };
    },
    { scope: svgRef },
  );

  const tick = (x: number, y: number, len = 3) => `M${x - len} ${y + len}L${x + len} ${y - len}`;
  const throatBot = { a: boreBottomY(THROAT_X) - 2 * R_THROAT * MM, b: boreBottomY(THROAT_X) };

  return (
    <>
      <canvas ref={fieldRef} aria-hidden />
      <canvas ref={partRef} aria-hidden />
      <svg
        ref={svgRef}
        viewBox="0 0 640 400"
        role="img"
        aria-label="Venturi air mass-flow meter: an isometric outline of the twin-channel tube with its sensor tray and base, then a plan section with an illustrative flow field that speeds up through the two throats."
      >
        <defs>
          <pattern
            id={hatchId}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="5" className="ink-thin" />
          </pattern>
        </defs>

        {/* Stage rail */}
        <g className="note">
          {["01 outline", "02 section", "03 flow"].map((s, i) => (
            <text
              key={s}
              className={`stage stage-${i + 1}`}
              x={612}
              y={30 + i * 13}
              textAnchor="end"
            >
              {s}
            </text>
          ))}
        </g>

        {/* ---------------- Stage 1: isometric ---------------- */}
        <g className="iso">
          {ISO_SOLID.map((s) => (
            <path
              key={s.id}
              d={s.d}
              className={
                s.kind === "fill"
                  ? "fill-paper"
                  : `${s.kind === "thin" ? "ink-thin" : "ink"} iso-edge`
              }
            />
          ))}
          {ISO_HIDDEN.map((d) => (
            <path key={d} d={d} className="ink-dash iso-hidden" />
          ))}
          {ISO_CENTER.map((d) => (
            <path key={d} d={d} className="ink-center iso-center" />
          ))}
          {TAP_VIEW.map((p) => (
            <circle key={p[0]} cx={p[0]} cy={p[1]} r={1.6} className="fill-ink iso-note" />
          ))}
          {CALLOUTS.map((c) => (
            <g key={c.n}>
              <path
                d={c.at
                  .map(
                    (p) =>
                      `M${c.to[0].toFixed(1)} ${c.to[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}`,
                  )
                  .join("")}
                className="ink-thin iso-leader"
              />
              <g className="iso-note">
                {c.at.map((p) => (
                  <circle key={p[0]} cx={p[0]} cy={p[1]} r={1.3} className="fill-ink" />
                ))}
                <circle cx={c.to[0]} cy={c.to[1]} r={7} className="ink-thin fill-paper" />
                <text x={c.to[0]} y={c.to[1] + 3} textAnchor="middle" className="note">
                  {c.n}
                </text>
              </g>
            </g>
          ))}
          <g className="iso-note note">
            <text x={28} y={30} className="note-mute">
              Isometric
            </text>
            {CALLOUT_TEXT.map((t, i) => (
              <text key={t} x={28} y={52 + i * 13}>
                {i + 1}&#8194;{t}
              </text>
            ))}
          </g>
          {/* Axis triad */}
          <g className="iso-note" transform="translate(586 330)">
            {(
              [
                ["x", [C30, -0.5]],
                ["y", [-C30, -0.5]],
                ["z", [0, -1]],
              ] as const
            ).map(([l, [dx, dy]]) => (
              <g key={l}>
                <path d={`M0 0L${dx * 18} ${dy * 18}`} className="ink-thin" />
                <text x={dx * 26} y={dy * 26 + 3} textAnchor="middle" className="note note-mute">
                  {l}
                </text>
              </g>
            ))}
          </g>
        </g>

        {/* ---------------- Stage 2 and 3: plan section ---------------- */}
        <g className="plan">
          <path
            d={WALLS.material}
            fillRule="evenodd"
            fill={`url(#${hatchId})`}
            className="plan-hatch"
            opacity={0.45}
          />
          <path d={WALLS.outerTop} className="ink-thin plan-wall" />
          <path d={WALLS.outerBottom} className="ink-thin plan-wall" />
          <path d={WALLS.boreTop} className="ink plan-wall" />
          <path d={WALLS.boreBottom} className="ink plan-wall" />
          <path d={WALLS.septum} className="ink plan-wall" />
          <path d={WALLS.cuts} className="ink-thin plan-wall" />
          <path
            d={`M${X_START - 14} ${Y0}L${X_END + 14} ${Y0}`}
            className="ink-center plan-center"
          />

          {/* D at the inlet */}
          <path
            d={`M${X_START - 2} ${Y0 - R_PIPE * MM}L${D_X - 6} ${Y0 - R_PIPE * MM}M${X_START - 2} ${Y0 + R_PIPE * MM}L${D_X - 6} ${Y0 + R_PIPE * MM}M${D_X} ${Y0 - R_PIPE * MM}L${D_X} ${Y0 + R_PIPE * MM}${tick(D_X, Y0 - R_PIPE * MM)}${tick(D_X, Y0 + R_PIPE * MM)}`}
            className="ink-thin plan-dim"
          />
          <text
            className="note plan-note"
            transform={`translate(${D_X - 5} ${Y0}) rotate(-90)`}
            textAnchor="middle"
          >
            D 22
          </text>

          {/* d at the lower throat */}
          <path
            d={`M${THROAT_X} ${throatBot.a}L${THROAT_X} ${throatBot.b + 34}${tick(THROAT_X, throatBot.a)}${tick(THROAT_X, throatBot.b)}`}
            className="ink-thin plan-dim"
          />
          <text x={THROAT_X + 6} y={throatBot.b + 32} className="note plan-note">
            <tspan style={NOCAPS}>d</tspan> 8 · <tspan style={NOCAPS}>β = d/D</tspan> ={" "}
            {BETA.toFixed(2)}
          </text>

          {/* Pressure taps and the ΔP bracket */}
          {[
            { x: TAP1_X, wall: boreTopY(TAP1_X), label: "P1", sub: "inlet" },
            { x: TAP2_X, wall: boreTopY(TAP2_X), label: "P2", sub: "throat" },
          ].map((t) => (
            <g key={t.label}>
              <path
                d={`M${t.x - 1.6} ${t.wall}L${t.x - 1.6} ${DP_Y + 10}M${t.x + 1.6} ${t.wall}L${t.x + 1.6} ${DP_Y + 10}`}
                className="ink-thin plan-dim"
              />
              <circle cx={t.x} cy={DP_Y + 4} r={6} className="ink-thin plan-dim" />
              <text x={t.x + 11} y={DP_Y + 7} className="note plan-note">
                {t.label}
                <tspan className="note-mute"> {t.sub}</tspan>
              </text>
            </g>
          ))}
          <path
            d={`M${TAP1_X} ${DP_Y - 6}L${TAP1_X} ${DP_Y - 14}L${TAP2_X} ${DP_Y - 14}L${TAP2_X} ${DP_Y - 6}`}
            className="ink-thin plan-dim"
          />
          <text
            x={(TAP1_X + TAP2_X) / 2}
            y={DP_Y - 19}
            textAnchor="middle"
            className="note plan-note"
          >
            ΔP = P1 − P2
          </text>
          <text x={28} y={30} className="note note-mute plan-note">
            Section A–A, plan
          </text>
          <text x={28} y={43} className="note note-mute plan-note">
            Air, <tspan style={NOCAPS}>ρ = 1.2 kg/m³</tspan>
          </text>
          <text x={X_END - 2} y={Y0 - 36} textAnchor="end" className="note note-mute plan-note">
            flow →
          </text>

          {/* Scale bar: 20 mm, top right under the stage rail */}
          <g className="plan-note">
            <path
              d={`M${612 - 20 * MM} 74L612 74M${612 - 20 * MM} 71L${612 - 20 * MM} 77M612 71L612 77`}
              className="ink-thin"
            />
            <text x={612 - 20 * MM - 6} y={77} textAnchor="end" className="note note-mute">
              20 <tspan style={NOCAPS}>mm</tspan>
            </text>
          </g>

          {/* Stage 3: iso-velocity lines and readouts */}
          {ISO_LINES.filter(Boolean).map((d) => (
            <path key={d} d={d} className="ink-dash plan-iso" />
          ))}
          <g className="note">
            {[
              { k: "Inlet", unit: "u, m/s", ref: u1Ref, v: fmt.u1(NOMINAL.u1), hot: false },
              { k: "Throat", unit: "u, m/s", ref: u2Ref, v: fmt.u2(NOMINAL.u2), hot: true },
              { k: "ΔP,", unit: "Pa", ref: dpRef, v: fmt.dP(NOMINAL.dP), hot: false },
              { k: "Mass flow,", unit: "g/s", ref: mRef, v: fmt.mdot(NOMINAL.mdot), hot: false },
            ].map((r, i) => (
              <g key={r.k} className="plan-read" transform={`translate(${28 + i * 112} 318)`}>
                <text className="note note-mute">
                  {r.k} <tspan style={NOCAPS}>{r.unit}</tspan>
                </text>
                <text y={22} className={r.hot ? "note note-hot" : "note"} style={{ fontSize: 17 }}>
                  <tspan ref={r.ref}>{r.v}</tspan>
                </text>
              </g>
            ))}
          </g>
          <g className="plan-read">
            <rect
              x={LEGEND.x}
              y={LEGEND.y}
              width={LEGEND.w}
              height={LEGEND.h}
              className="ink-thin"
            />
            <text x={LEGEND.x} y={LEGEND.y - 5} className="note note-mute">
              <tspan style={NOCAPS}>u, m/s</tspan>
            </text>
            <text x={LEGEND.x} y={LEGEND.y + 16} className="note note-mute">
              0
            </text>
            <text
              x={LEGEND.x + LEGEND.w}
              y={LEGEND.y + 16}
              textAnchor="end"
              className="note note-mute"
            >
              {U_LEGEND_MAX}
            </text>
          </g>
        </g>
      </svg>
    </>
  );
}
