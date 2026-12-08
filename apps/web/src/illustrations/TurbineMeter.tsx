import { useRef } from "react";
import { EASE, gsap, loopWhileVisible, prefersReducedMotion, useGSAP } from "../lib/motion";

/** Develop to each element's own CSS opacity, so muted classes stay muted. */
function reveal(targets: Element[], vars: gsap.TweenVars = {}) {
  const ops = targets.map((t) => Number(getComputedStyle(t).opacity));
  return gsap.fromTo(
    targets,
    { opacity: 0, filter: "blur(8px)" },
    {
      opacity: (i: number) => ops[i] ?? 1,
      filter: "blur(0px)",
      duration: 1,
      stagger: 0.08,
      ease: EASE,
      ...vars,
    },
  );
}

/** Solid strokes draw themselves; dashed and centre lines develop (a dash-offset draw would erase the dashes). */
function draw(targets: Element[], vars: gsap.TweenVars = {}) {
  const isDashed = (t: Element) =>
    /ink-dash|ink-center/.test(t.getAttribute("class") ?? "") || t.hasAttribute("stroke-dasharray");
  const solid = targets.filter((t) => !isDashed(t));
  const dashed = targets.filter(isDashed);
  const ops = solid.map((t) => Number(getComputedStyle(t).opacity));
  // Strokes are non-scaling, so dash lengths are in screen pixels: measure in screen units.
  const lens = solid.map((t) => {
    const g = t as SVGGeometryElement;
    const scale = g.getScreenCTM?.()?.a ?? 1;
    return (g.getTotalLength?.() ?? 0) * scale + 2;
  });
  const tl = gsap.timeline();
  if (solid.length)
    tl.fromTo(
      solid,
      {
        strokeDasharray: (i: number) => `${lens[i]} ${lens[i]}`,
        strokeDashoffset: (i: number) => lens[i] ?? 0,
        opacity: 0.15,
      },
      {
        strokeDashoffset: 0,
        opacity: (i: number) => ops[i] ?? 1,
        clearProps: "strokeDasharray,strokeDashoffset",
        duration: 0.9,
        stagger: 0.06,
        ease: EASE,
        ...vars,
      },
      0,
    );
  if (dashed.length) tl.add(reveal(dashed, { duration: Number(vars.duration ?? 0.9) }), 0);
  return tl;
}

/* Geometry, viewBox units. Longitudinal section on the pipe centreline. */
const C = 232; // centreline
const RB = 26; // bore radius
const RO = 44; // body outer radius
const RT = 34; // threaded end outer radius
const BX0 = 150; // body
const BX1 = 410;
const EX0 = 92; // threaded ends
const EX1 = 468;
const RX = 280; // rotor axial centre

/* Rotor */
const BLADES = 6;
const R_HUB = 8;
const R_TIP = 23;
const LEAD = RX - 10;
const TRAIL = RX + 10;
const TWIST = 0.55;

/* Signal and calibration (example values) */
const K = 40; // pulses per litre
const F0 = 3; // blade-pass frequency, Hz
const WINDOW = 4; // seconds of signal shown
const DUTY = 0.32;
const PX0 = EX0;
const PX1 = EX1;
const P_LO = 356;
const P_HI = 340;
const START_COUNT = 1284;
/** Rotor angle at which a blade's leading edge is under the pickup. */
const THETA0 = Math.PI / 2;

const freqAt = (t: number) => F0 * (1 + 0.08 * Math.sin(t * 0.37) + 0.03 * Math.sin(t * 1.3));

/* End view, same scale as the section */
const EVX = 566;
const EVY = C;

/** Blade outlines for rotor angle theta: side view split by visibility, plus the end view. */
function blades(theta: number) {
  const front: string[] = [];
  const back: string[] = [];
  const end: string[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = theta + (i * Math.PI * 2) / BLADES;
    const pt = (x: number, ang: number, r: number) =>
      `${x.toFixed(1)} ${(C - r * Math.sin(ang)).toFixed(2)}`;
    let d = `M${pt(LEAD, a, R_HUB)}L${pt(LEAD, a, R_TIP)}`;
    for (let k = 1; k <= 4; k++) {
      const f = k / 4;
      d += `L${pt(LEAD + (TRAIL - LEAD) * f, a + TWIST * f, R_TIP)}`;
    }
    d += `L${pt(TRAIL, a + TWIST, R_HUB)}`;
    const visible = Math.cos(a + TWIST / 2) > 0;
    front.push(visible ? d : "");
    back.push(visible ? "" : d);
    const ep = (ang: number, r: number) =>
      `${(EVX + r * Math.cos(ang)).toFixed(2)} ${(EVY - r * Math.sin(ang)).toFixed(2)}`;
    end.push(
      `M${ep(a, R_HUB)}L${ep(a, R_TIP)}A${R_TIP} ${R_TIP} 0 0 0 ${ep(a + TWIST, R_TIP)}L${ep(a + TWIST, R_HUB)}`,
    );
  }
  return { front, back, end };
}

/** Rising-edge times for a deterministic past, for the first frame and reduced motion. */
function staticEdges(now: number) {
  const out: number[] = [];
  for (let t = now; t > now - WINDOW - 1; t -= 1 / F0) out.unshift(t);
  return out;
}

function pulseD(edges: number[], now: number) {
  const xAt = (t: number) => PX1 - ((now - t) / WINDOW) * (PX1 - PX0);
  let d = `M${PX0} ${P_LO}`;
  for (let i = 0; i < edges.length; i++) {
    const t = edges[i] as number;
    const next = edges[i + 1] ?? t + 1 / F0;
    const tf = t + (next - t) * DUTY;
    if (tf < now - WINDOW) continue;
    const xr = Math.max(PX0, xAt(t));
    const xf = Math.min(PX1, xAt(Math.min(tf, now)));
    if (xr > PX0) d += `L${xr.toFixed(1)} ${P_LO}`;
    d += `L${xr.toFixed(1)} ${P_HI}L${xf.toFixed(1)} ${P_HI}`;
    if (tf <= now) d += `L${xf.toFixed(1)} ${P_LO}`;
  }
  const last = edges[edges.length - 1] ?? 0;
  const lastNext = last + 1 / F0;
  if (last + (lastNext - last) * DUTY <= now) d += `L${PX1} ${P_LO}`;
  return d;
}

/** Dimension over the last full period. */
function periodDim(edges: number[], now: number) {
  const xAt = (t: number) => PX1 - ((now - t) / WINDOW) * (PX1 - PX0);
  const n = edges.length;
  const a = xAt(edges[n - 3] ?? 0);
  const b = xAt(edges[n - 2] ?? 0);
  const y = P_HI - 9;
  return {
    d: `M${a.toFixed(1)} ${P_HI - 3}L${a.toFixed(1)} ${y - 4}M${b.toFixed(1)} ${P_HI - 3}L${b.toFixed(1)} ${y - 4}M${a.toFixed(1)} ${y}L${b.toFixed(1)} ${y}M${(a + 4).toFixed(1)} ${y - 2}L${a.toFixed(1)} ${y}L${(a + 4).toFixed(1)} ${y + 2}M${(b - 4).toFixed(1)} ${y - 2}L${b.toFixed(1)} ${y}L${(b - 4).toFixed(1)} ${y + 2}`,
    x: (a + b) / 2,
  };
}

/** Male thread drawn on an end, top and bottom. */
function threadD(x0: number, x1: number) {
  let top = `M${x0} ${C - RT}`;
  let bot = `M${x0} ${C + RT}`;
  const pitch = 5;
  for (let x = x0, k = 0; x < x1 - 0.1; x += pitch / 2, k++) {
    const r = k % 2 === 0 ? RT - 2.6 : RT;
    top += `L${Math.min(x1, x + pitch / 2)} ${C - r}`;
    bot += `L${Math.min(x1, x + pitch / 2)} ${C + r}`;
  }
  return top + bot;
}

/** Outer profile: threaded ends, chamfered body. */
const outlineD = [
  `M${EX0} ${C - RT}L${BX0} ${C - RT}L${BX0} ${C - RO + 4}L${BX0 + 4} ${C - RO}`,
  `L${BX1 - 4} ${C - RO}L${BX1} ${C - RO + 4}L${BX1} ${C - RT}L${EX1} ${C - RT}`,
  `M${EX0} ${C + RT}L${BX0} ${C + RT}L${BX0} ${C + RO - 4}L${BX0 + 4} ${C + RO}`,
  `L${BX1 - 4} ${C + RO}L${BX1} ${C + RO - 4}L${BX1} ${C + RT}L${EX1} ${C + RT}`,
  `M${EX0} ${C - RT}L${EX0} ${C + RT}M${EX1} ${C - RT}L${EX1} ${C + RT}`,
].join("");

/* Pickup sensor: boss on the body, threaded probe, nut. */
const SX0 = RX - 8;
const SX1 = RX + 8;
const S_TIP = C - RB + 1;
const S_TOP = 120;

/** Wall section regions for hatching (top wall has a port for the pickup). */
const wallClip = [
  `M${EX0} ${C - RT}L${BX0} ${C - RT}L${BX0} ${C - RO + 4}L${BX0 + 4} ${C - RO}L${SX0} ${C - RO}L${SX0} ${C - RB}L${EX0} ${C - RB}Z`,
  `M${SX1} ${C - RO}L${BX1 - 4} ${C - RO}L${BX1} ${C - RO + 4}L${BX1} ${C - RT}L${EX1} ${C - RT}L${EX1} ${C - RB}L${SX1} ${C - RB}Z`,
  `M${EX0} ${C + RT}L${BX0} ${C + RT}L${BX0} ${C + RO - 4}L${BX0 + 4} ${C + RO}L${BX1 - 4} ${C + RO}L${BX1} ${C + RO - 4}L${BX1} ${C + RT}L${EX1} ${C + RT}L${EX1} ${C + RB}L${EX0} ${C + RB}Z`,
].join("");

const hatchD = (() => {
  let d = "";
  for (let k = EX0 - 120; k < EX1 + 10; k += 7) d += `M${k} ${C + RO}L${k + 2 * RO} ${C - RO}`;
  return d;
})();

/* Enclosure and electronics */
const EN = { x: 196, y: 44, w: 168, h: 68 };
const MOD = { x: 222, y: 72, w: 96, h: 18 };
const antennaD = (() => {
  let d = `M${MOD.x + 74} ${MOD.y + 14}`;
  for (let i = 0; i < 4; i++) {
    const x = MOD.x + 74 + i * 4.5;
    d += `L${x} ${MOD.y + 5}L${x + 2.25} ${MOD.y + 5}L${x + 2.25} ${MOD.y + 14}L${x + 4.5} ${MOD.y + 14}`;
  }
  return d;
})();
const bleArc = (r: number) => {
  const cx = EN.x + EN.w + 6;
  const cy = 78;
  const a = 0.75;
  return `M${(cx + r * Math.cos(-a)).toFixed(2)} ${(cy + r * Math.sin(-a)).toFixed(2)}A${r} ${r} 0 0 1 ${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
};

function Callout({
  n,
  x,
  y,
  tx,
  ty,
  label,
  side = "right",
}: {
  n: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  label: string;
  side?: "left" | "right";
}) {
  const ang = Math.atan2(ty - y, tx - x);
  return (
    <g>
      <line
        className="ink-thin tm-lead"
        x1={x + Math.cos(ang) * 6.5}
        y1={y + Math.sin(ang) * 6.5}
        x2={tx}
        y2={ty}
      />
      <circle className="fill-ink tm-label" cx={tx} cy={ty} r={1.2} />
      <circle className="ink-thin fill-paper tm-lead" cx={x} cy={y} r={6.5} />
      <text
        className="note tm-label"
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {n}
      </text>
      <text
        className="note tm-label"
        x={side === "right" ? x + 11 : x - 11}
        y={y + 0.5}
        textAnchor={side === "right" ? "start" : "end"}
        dominantBaseline="central"
      >
        {label}
      </text>
    </g>
  );
}

const clock = () => new Date().toTimeString().slice(0, 8);

export function TurbineMeter() {
  const ref = useRef<SVGSVGElement>(null);
  const init = blades(THETA0);
  const initEdges = staticEdges(0);
  const initDim = periodDim(initEdges, 0);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const stamp = el.querySelector<SVGTextElement>(".tm-time");
      if (stamp) stamp.textContent = clock();
      if (prefersReducedMotion()) return;

      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: "top 75%", once: true },
      });
      tl.add(draw(q(".tm-struct"), { duration: 0.8, stagger: 0.03 }), 0)
        .add(reveal(q(".tm-hatch"), { duration: 0.6 }), 0.4)
        .add(reveal(q(".tm-rotor"), { duration: 0.7 }), 0.6)
        .add(reveal(q(".tm-signal"), { duration: 0.7 }), 0.9)
        .add(draw(q(".tm-lead"), { duration: 0.4, stagger: 0.04 }), 1.1)
        .add(reveal(q(".tm-label"), { duration: 0.6, stagger: 0.02 }), 1.2);

      const front = Array.from(el.querySelectorAll<SVGPathElement>(".tm-front"));
      const back = Array.from(el.querySelectorAll<SVGPathElement>(".tm-back"));
      const endv = Array.from(el.querySelectorAll<SVGPathElement>(".tm-end"));
      const pulse = el.querySelector<SVGPathElement>(".tm-pulse");
      const dim = el.querySelector<SVGPathElement>(".tm-dim");
      const dimLabel = el.querySelector<SVGTextElement>(".tm-dimlabel");
      const outCount = el.querySelector<SVGTextElement>(".tm-count");
      const outFlow = el.querySelector<SVGTextElement>(".tm-flow");
      const outTotal = el.querySelector<SVGTextElement>(".tm-total");
      if (!pulse || !dim || !dimLabel || !outCount || !outFlow || !outTotal) return;

      let now = 0;
      let phase = 0; // the first render shows a blade just reaching the pickup
      let count = START_COUNT;
      const edges = staticEdges(0);
      let lastSec = "";

      return loopWhileVisible(el, (_t, dt) => {
        now += dt;
        const f = freqAt(now);
        const before = Math.floor(phase);
        phase += f * dt;
        if (Math.floor(phase) > before) {
          edges.push(now);
          count++;
          while (edges.length && (edges[0] as number) < now - WINDOW - 1) edges.shift();
        }
        const theta = THETA0 + phase * ((Math.PI * 2) / BLADES);
        const b = blades(theta);
        for (let i = 0; i < BLADES; i++) {
          front[i]?.setAttribute("d", b.front[i] as string);
          back[i]?.setAttribute("d", b.back[i] as string);
          endv[i]?.setAttribute("d", b.end[i] as string);
        }
        pulse.setAttribute("d", pulseD(edges, now));
        const pd = periodDim(edges, now);
        dim.setAttribute("d", pd.d);
        dimLabel.setAttribute("x", pd.x.toFixed(1));
        outCount.textContent = `Pulses ${count}`;
        outFlow.textContent = `Flow ${((f / K) * 60).toFixed(2)} L/min`;
        outTotal.textContent = `Total ${(count / K).toFixed(2)} L`;
        const s = clock();
        if (s !== lastSec && stamp) {
          lastSec = s;
          stamp.textContent = s;
        }
      });
    },
    { scope: ref },
  );

  return (
    <svg
      ref={ref}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Section through an inline turbine flow meter: a bladed rotor in the bore, a pickup above it, and an enclosure with an ESP32 Bluetooth module. Each blade pass makes one pulse; the module turns pulses into flow rate and total volume with a timestamp."
    >
      <defs>
        <clipPath id="tm-wall">
          <path d={wallClip} />
        </clipPath>
      </defs>

      {/* Centreline and flow */}
      <line className="ink-center tm-struct" x1={30} y1={C} x2={486} y2={C} />
      <path
        className="ink tm-struct"
        d={`M34 ${C - 54}L78 ${C - 54}M72 ${C - 57}L78 ${C - 54}L72 ${C - 51}`}
      />
      <text className="note tm-label" x={34} y={C - 62}>
        Flow
      </text>

      {/* Body */}
      <path className="ink-thin ink-mute tm-hatch" d={hatchD} clipPath="url(#tm-wall)" />
      <path className="ink tm-struct" d={outlineD} />
      <path className="ink-thin tm-struct" d={threadD(EX0, BX0)} />
      <path className="ink-thin tm-struct" d={threadD(BX1, EX1)} />
      <line className="ink tm-struct" x1={EX0} y1={C - RB} x2={SX0} y2={C - RB} />
      <line className="ink tm-struct" x1={SX1} y1={C - RB} x2={EX1} y2={C - RB} />
      <line className="ink tm-struct" x1={EX0} y1={C + RB} x2={EX1} y2={C + RB} />

      {/* Supports: hubs with straightener vanes */}
      {[
        { x0: 222, x1: 238, nose: 210 },
        { x0: 322, x1: 338, nose: 350 },
      ].map(({ x0, x1, nose }) => {
        const tip = nose < x0 ? x0 : x1;
        return (
          <g key={x0}>
            <path
              className="ink-thin tm-struct"
              d={`M${tip} ${C - R_HUB}L${nose} ${C}L${tip} ${C + R_HUB}`}
            />
            <rect
              className="ink-thin tm-struct"
              x={x0}
              y={C - R_HUB}
              width={x1 - x0}
              height={R_HUB * 2}
            />
            <path
              className="ink-thin tm-struct"
              d={`M${(x0 + x1) / 2 - 1.5} ${C - R_HUB}L${(x0 + x1) / 2 - 1.5} ${C - RB}M${(x0 + x1) / 2 + 1.5} ${C - R_HUB}L${(x0 + x1) / 2 + 1.5} ${C - RB}M${(x0 + x1) / 2 - 1.5} ${C + R_HUB}L${(x0 + x1) / 2 - 1.5} ${C + RB}M${(x0 + x1) / 2 + 1.5} ${C + R_HUB}L${(x0 + x1) / 2 + 1.5} ${C + RB}`}
            />
          </g>
        );
      })}
      <path
        className="ink-thin tm-struct"
        d={`M238 ${C - 2}L${LEAD - 4} ${C - 2}M238 ${C + 2}L${LEAD - 4} ${C + 2}M${TRAIL + 4} ${C - 2}L322 ${C - 2}M${TRAIL + 4} ${C + 2}L322 ${C + 2}`}
      />

      {/* Rotor */}
      <g className="tm-rotor">
        {init.back.map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed blade slots
          <path key={`b${i}`} className="ink-dash tm-back" d={d} />
        ))}
        <rect
          className="ink fill-paper"
          x={LEAD - 4}
          y={C - R_HUB}
          width={TRAIL - LEAD + 8}
          height={R_HUB * 2}
          rx={2}
        />
        {init.front.map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed blade slots
          <path key={`f${i}`} className="ink-thin tm-front" d={d} />
        ))}
      </g>

      {/* End view */}
      <circle className="ink tm-struct" cx={EVX} cy={EVY} r={RT} />
      <circle className="ink-thin tm-struct" cx={EVX} cy={EVY} r={RT - 2.6} strokeDasharray="3 2" />
      <circle className="ink tm-struct" cx={EVX} cy={EVY} r={RB} />
      <path
        className="ink-center tm-struct"
        d={`M${EVX - RT - 8} ${EVY}L${EVX + RT + 8} ${EVY}M${EVX} ${EVY - RT - 8}L${EVX} ${EVY + RT + 8}`}
      />
      <g className="tm-rotor">
        {init.end.map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed blade slots
          <path key={`e${i}`} className="ink-thin fill-paper tm-end" d={d} />
        ))}
        <circle className="ink fill-paper" cx={EVX} cy={EVY} r={R_HUB} />
        <circle className="ink-thin" cx={EVX} cy={EVY} r={2} />
      </g>
      <rect
        className="ink fill-paper tm-struct"
        x={EVX - 4}
        y={EVY - RT - 10}
        width={8}
        height={10 + RT - RB - 1}
      />
      <text className="note note-mute tm-label" x={EVX} y={EVY + RT + 22} textAnchor="middle">
        End view
      </text>

      {/* Pickup */}
      <rect
        className="ink tm-struct"
        x={SX0 - 6}
        y={C - RO - 14}
        width={SX1 - SX0 + 12}
        height={14}
      />
      <path
        className="ink tm-struct"
        d={`M${SX0} ${C - RO - 14}L${SX0} ${S_TIP}L${SX1} ${S_TIP}L${SX1} ${C - RO - 14}`}
      />
      <rect
        className="ink tm-struct"
        x={SX0 - 5}
        y={C - RO - 30}
        width={SX1 - SX0 + 10}
        height={12}
      />
      <path
        className="ink-thin tm-struct"
        d={`M${SX0 - 5} ${C - RO - 24}L${SX1 + 5} ${C - RO - 24}M${SX0 + 3} ${C - RO - 30}L${SX0 + 3} ${S_TOP}L${SX1 - 3} ${S_TOP}L${SX1 - 3} ${C - RO - 30}`}
      />
      <line className="ink-center tm-struct" x1={RX} y1={S_TOP - 4} x2={RX} y2={C + RO + 8} />

      {/* Cable gland and enclosure */}
      <rect className="ink tm-struct" x={RX - 7} y={EN.y + EN.h} width={14} height={8} />
      <rect className="ink tm-struct" x={EN.x} y={EN.y} width={EN.w} height={EN.h} rx={4} />
      <rect
        className="ink-thin tm-struct"
        x={EN.x + 4}
        y={EN.y + 4}
        width={EN.w - 8}
        height={EN.h - 8}
        rx={2}
      />
      <rect className="ink-thin tm-struct" x={EN.x + 14} y={94} width={EN.w - 28} height={4} />
      <path
        className="ink-thin tm-struct"
        d={`M${EN.x + 20} 98L${EN.x + 20} ${EN.y + EN.h - 4}M${EN.x + EN.w - 20} 98L${EN.x + EN.w - 20} ${EN.y + EN.h - 4}`}
      />
      <rect className="ink tm-struct" x={MOD.x} y={MOD.y} width={MOD.w} height={MOD.h + 4} />
      <rect
        className="ink-thin tm-struct"
        x={MOD.x + 4}
        y={MOD.y + 3}
        width={64}
        height={MOD.h - 2}
      />
      <path className="ink-thin tm-struct" d={antennaD} />
      <text
        className="note tm-label"
        x={MOD.x + 36}
        y={MOD.y + 12}
        textAnchor="middle"
        dominantBaseline="central"
      >
        ESP32
      </text>
      {[8, 14, 20].map((r) => (
        <path key={r} className="ink-thin tm-struct" d={bleArc(r)} />
      ))}

      {/* BLE log */}
      <g className="tm-label">
        <text className="note note-mute" x={404} y={58}>
          BLE log
        </text>
        <text className="note tm-time" x={404} y={74}>
          --:--:--
        </text>
        <text className="note tm-count" x={404} y={88}>
          Pulses {START_COUNT}
        </text>
        <text className="note tm-flow" x={404} y={102}>
          Flow {((F0 / K) * 60).toFixed(2)} L/min
        </text>
        <text className="note tm-total" x={404} y={116}>
          Total {(START_COUNT / K).toFixed(2)} L
        </text>
        <text className="note note-mute" x={404} y={134}>
          K = {K} pulses/L, example
        </text>
      </g>

      {/* Pickup signal */}
      <text className="note note-mute tm-label" x={PX0} y={P_HI - 10}>
        Pickup signal
      </text>
      <line className="ink-thin ink-mute tm-struct" x1={PX0} y1={P_LO} x2={PX1} y2={P_LO} />
      <path className="hot tm-signal tm-pulse" d={pulseD(initEdges, 0)} />
      <path className="ink-thin tm-signal tm-dim" d={initDim.d} />
      <text
        className="note tm-signal tm-dimlabel"
        x={initDim.x}
        y={P_HI - 13}
        textAnchor="middle"
        style={{ textTransform: "none" }}
      >
        1/f
      </text>

      <Callout n={1} x={236} y={306} tx={RX - 4} ty={C + 14} label="Rotor" />
      <Callout n={2} x={330} y={150} tx={SX1 - 3} ty={150} label="Pickup" />
      <Callout n={3} x={176} y={70} tx={MOD.x} ty={80} label="ESP32 BLE" side="left" />
      <Callout n={4} x={176} y={110} tx={EN.x} ty={104} label="Enclosure" side="left" />
    </svg>
  );
}
