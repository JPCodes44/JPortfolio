/**
 * Quasi-1D model of the twin-channel Venturi flow meter (plan section).
 *
 * Pure functions, no DOM. Geometry is described along the axis in millimetres and exposed in
 * viewBox units (640 x 400) so the SVG walls and the canvas flow field share one source of truth.
 *
 * Each of the two channels is a centre line yc(x) and a half-width h(x). Streamline s in [-1, 1]
 * sits at y = yc(x) + s * h(x). In the inlet and outlet pipe the two channels are the two halves
 * of one round bore; in the middle they are two separate round bores that bulge, neck to a throat
 * and recover. Mean speed follows continuity, u = Q / A(x); pressure follows Bernoulli.
 */

/** viewBox units per millimetre. */
export const MM = 2;
/** Axis of the plan section, viewBox y. */
export const Y0 = 204;
/** viewBox x of the throat (axial origin). */
export const X_MID = 320;
/** Half of the length shown in the section, mm. */
export const HALF_LEN = 140;

export const xView = (X: number) => X_MID + X * MM;
export const xMm = (x: number) => (x - X_MID) / MM;
export const X_START = xView(-HALF_LEN);
export const X_END = xView(HALF_LEN);

/** Bore radius of the inlet and outlet pipe, mm (D = 22 mm). */
export const R_PIPE = 11;
/** Bore radius of each throat, mm (d = 8 mm). */
export const R_THROAT = 4;
/** Axial positions of the pressure taps, mm. */
export const X_TAP1 = -118;
export const X_TAP2 = 0;
/** Wall thickness of the pipe, mm. */
export const WALL = 2.5;

type Knots = { x: number[]; v: number[] };
const knots = (pairs: [number, number][]): Knots => ({
  x: pairs.map((p) => p[0]),
  v: pairs.map((p) => p[1]),
});

/** Piecewise cosine blend between knots: smooth, with zero slope at every knot. */
function blend(k: Knots, X: number) {
  const n = k.x.length;
  if (X <= (k.x[0] ?? 0)) return k.v[0] ?? 0;
  for (let i = 1; i < n; i++) {
    const x1 = k.x[i] ?? 0;
    if (X <= x1) {
      const x0 = k.x[i - 1] ?? 0;
      const v0 = k.v[i - 1] ?? 0;
      const v1 = k.v[i] ?? 0;
      const t = (X - x0) / (x1 - x0);
      return v0 + ((v1 - v0) * (1 - Math.cos(Math.PI * t))) / 2;
    }
  }
  return k.v[n - 1] ?? 0;
}

const HALF = R_PIPE / 2;
const OFF_SPLIT = 15;

/** Bore half-width of each channel along the axis, mm. */
const H = knots([
  [-HALF_LEN - 20, HALF],
  [-100, HALF],
  [-72, 11.5],
  [-38, 11.5],
  [-6, R_THROAT],
  [6, R_THROAT],
  [60, 9],
  [72, 9],
  [100, HALF],
  [HALF_LEN + 20, HALF],
]);
/** Distance of each channel centre from the axis, mm. */
const OFF = knots([
  [-HALF_LEN - 20, HALF],
  [-100, HALF],
  [-70, OFF_SPLIT],
  [68, OFF_SPLIT],
  [100, HALF],
  [HALF_LEN + 20, HALF],
]);
/** Outer radius of each lobe, mm (the pipe is two half-lobes of radius HALF + WALL). */
const OUTER = knots([
  [-HALF_LEN - 20, HALF + WALL],
  [-100, HALF + WALL],
  [-72, 14.5],
  [-36, 14.5],
  [0, 12.5],
  [56, 14],
  [72, 14],
  [100, HALF + WALL],
  [HALF_LEN + 20, HALF + WALL],
]);

/** Model quantities in millimetres at axial position X (mm). */
export const hMm = (X: number) => blend(H, X);
export const offMm = (X: number) => blend(OFF, X);
export const outerMm = (X: number) => blend(OUTER, X);
/** 0 in the single pipe, 1 where the two channels are fully separate. */
export const splitMm = (X: number) =>
  Math.min(1, Math.max(0, (offMm(X) - HALF) / (OFF_SPLIT - HALF)));

/** Channel index: 0 is the upper channel (smaller y), 1 the lower. */
export type Channel = 0 | 1;
const side = (ch: Channel) => (ch === 0 ? -1 : 1);

/** Centre line of a channel, viewBox y at viewBox x. */
export const channelY = (x: number, ch: Channel) => Y0 + side(ch) * offMm(xMm(x)) * MM;
/** Half-width of a channel, viewBox units. */
export const halfWidth = (x: number) => hMm(xMm(x)) * MM;

/** Point on streamline s of channel ch at viewBox x. */
export function streamPoint(x: number, s: number, ch: Channel): [number, number] {
  return [x, channelY(x, ch) + s * halfWidth(x)];
}

/** Open cross-section in m^2: one round bore blending into two round bores. */
export function areaM2(x: number) {
  const X = xMm(x);
  const h = hMm(X) * 1e-3;
  const sig = splitMm(X);
  return Math.PI * h * h * (4 - 2 * sig);
}

export const A1 = Math.PI * (R_PIPE * 1e-3) ** 2;
export const A2 = 2 * Math.PI * (R_THROAT * 1e-3) ** 2;
/** Diameter ratio d/D of one throat. */
export const BETA = R_THROAT / R_PIPE;

/** Air density, kg/m^3. */
export const RHO = 1.2;
/** Nominal volume flow, m^3/s (0.6 L/s, a calm breath). */
export const Q0 = 0.6e-3;
/** Discharge coefficient. */
export const CD = 0.98;

/** Mean axial speed at viewBox x, m/s. */
export const meanSpeed = (x: number, Q = Q0) => Q / areaM2(x);

const PROFILE_N = 1 / 7;
const prof = (s: number) => Math.max(0, 1 - s * s) ** PROFILE_N;
/** Mean of the wall profile over s in [-1, 1], so the profile keeps the mean speed. */
const PROFILE_MEAN = (() => {
  let sum = 0;
  const n = 400;
  for (let i = 0; i < n; i++) sum += prof(-1 + (2 * (i + 0.5)) / n);
  return sum / n;
})();

/**
 * Wall profile factor at streamline s. In the single pipe the profile spans the whole bore,
 * so it is blended with a profile across the pipe (where channel s maps to pipe coordinate sp).
 */
export function profile(x: number, s: number, ch: Channel) {
  const sig = splitMm(xMm(x));
  const sp = (s + side(ch)) / 2;
  return ((1 - sig) * prof(sp) + sig * prof(s)) / PROFILE_MEAN;
}

/** Local axial speed on streamline s of channel ch, m/s. */
export const speed = (x: number, s: number, ch: Channel, Q = Q0) =>
  meanSpeed(x, Q) * profile(x, s, ch);

/** Static pressure from Bernoulli relative to the stagnation pressure p0, Pa. */
export const pressure = (x: number, Q = Q0, p0 = 0) => p0 - 0.5 * RHO * meanSpeed(x, Q) ** 2;

/**
 * Mass flow from the measured pressure difference, kg/s:
 * mdot = Cd * A2 * sqrt(2 * rho * dP / (1 - beta^4)).
 * With two throats the area ratio A2/A1 stands in for beta^2.
 */
export function massFlow(dP: number, a2 = A2, betaPow4 = (A2 / A1) ** 2, rho = RHO, cd = CD) {
  return cd * a2 * Math.sqrt((2 * rho * Math.max(0, dP)) / (1 - betaPow4));
}

/** What the instrument would read at volume flow Q. */
export function readouts(Q = Q0) {
  const u1 = meanSpeed(xView(X_TAP1), Q);
  const u2 = meanSpeed(xView(X_TAP2), Q);
  const dP = pressure(xView(X_TAP1), Q) - pressure(xView(X_TAP2), Q);
  return { u1, u2, dP, mdot: massFlow(dP) };
}

/** Peak speed in the field at Q0 (throat centre), m/s. */
export const U_PEAK = speed(xView(0), 0, 0);

/* ---------- Paths, built from the same functions ---------- */

const STEP = 2;
const f1 = (n: number) => n.toFixed(1);

function polyline(xs: number[], y: (x: number) => number, move = true) {
  return xs.map((x, i) => `${i === 0 && move ? "M" : "L"}${f1(x)} ${f1(y(x))}`).join("");
}
function range(a: number, b: number, step = STEP) {
  const out: number[] = [];
  const n = Math.max(1, Math.round(Math.abs(b - a) / step));
  for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
  return out;
}

const XS = range(X_START, X_END);
const SEPTUM_A = xView(-100);
const SEPTUM_B = xView(100);
const XS_SEPTUM = range(SEPTUM_A, SEPTUM_B);

const topBore = (x: number) => channelY(x, 0) - halfWidth(x);
const botBore = (x: number) => channelY(x, 1) + halfWidth(x);
const septTop = (x: number) => channelY(x, 0) + halfWidth(x);
const septBot = (x: number) => channelY(x, 1) - halfWidth(x);
const topOuter = (x: number) => Y0 - (offMm(xMm(x)) + outerMm(xMm(x))) * MM;
const botOuter = (x: number) => Y0 + (offMm(xMm(x)) + outerMm(xMm(x))) * MM;

/** Wall paths of the plan section, viewBox units. */
export function wallPaths() {
  const rev = [...XS].reverse();
  const revS = [...XS_SEPTUM].reverse();
  const septum = `${polyline(XS_SEPTUM, septTop)}${polyline(revS, septBot, false)}Z`;
  const fluid = `${polyline(XS, topBore)}${polyline(rev, botBore, false)}Z${septum}`;
  const outer = `${polyline(XS, topOuter)}${polyline(rev, botOuter, false)}Z`;
  return {
    /** Bore wall of the upper channel / pipe top. */
    boreTop: polyline(XS, topBore),
    /** Bore wall of the lower channel / pipe bottom. */
    boreBottom: polyline(XS, botBore),
    /** The island between the two channels, closed. */
    septum,
    /** Outer surface, top and bottom. */
    outerTop: polyline(XS, topOuter),
    outerBottom: polyline(XS, botOuter),
    /** Section cuts at the two ends (bore to outer surface). */
    cuts: [X_START, X_END]
      .map(
        (x) =>
          `M${f1(x)} ${f1(topOuter(x))}L${f1(x)} ${f1(topBore(x))}M${f1(x)} ${f1(botBore(x))}L${f1(x)} ${f1(botOuter(x))}`,
      )
      .join(""),
    /** Closed fluid region including the septum hole (use evenodd). */
    fluid,
    /** Material in section: outer contour, minus fluid, plus septum (use evenodd). */
    material: `${outer}${polyline(XS, topBore)}${polyline(rev, botBore, false)}Z${septum}`,
  };
}

/** Streamline path for channel ch at s. */
export const streamlinePath = (s: number, ch: Channel) =>
  polyline(XS, (x) => streamPoint(x, s, ch)[1]);

/** Find x in [a, b] where g(x) crosses zero (g monotone on the interval). */
function bisect(g: (x: number) => number, a: number, b: number) {
  let lo = a;
  let hi = b;
  const glo = g(lo);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (g(mid) * glo > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Closed iso-velocity lines u(x, s) = level around each throat, viewBox paths.
 * Converging side is searched between the bulge and the throat, diverging side after it.
 */
export function isoVelocityPath(level: number, ch: Channel, Q = Q0) {
  const a = xView(-38);
  const t = xView(0);
  const b = xView(64);
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const s = -0.995 + (1.99 * i) / n;
    if (speed(t, s, ch, Q) <= level) continue;
    const g = (x: number) => speed(x, s, ch, Q) - level;
    const xl = bisect(g, a, t);
    const xr = bisect(g, t, b);
    left.push(streamPoint(xl, s, ch));
    right.push(streamPoint(xr, s, ch));
  }
  if (left.length < 2) return "";
  const pts = [...left, ...right.reverse()];
  return `${pts.map((p, i) => `${i === 0 ? "M" : "L"}${f1(p[0])} ${f1(p[1])}`).join("")}Z`;
}

/** Which channel and streamline coordinate a viewBox point lies on, or null outside the bore. */
export function locate(x: number, y: number): { ch: Channel; s: number } | null {
  if (x < X_START || x > X_END) return null;
  const h = halfWidth(x);
  for (const ch of [0, 1] as const) {
    const s = (y - channelY(x, ch)) / h;
    if (s >= -1 && s <= 1) return { ch, s };
  }
  return null;
}

/** Top bore wall y at viewBox x (for tap placement). */
export const boreTopY = topBore;
export const boreBottomY = botBore;
export const outerTopY = topOuter;
export const outerBottomY = botOuter;
