import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { EASE, gsap, prefersReducedMotion, useGSAP } from "../lib/motion";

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

/* ---------- Shingle cross-section (left third) ---------- */

const SX0 = 44; // section cut, left
const SX1 = 204; // section cut, right
const TOP = 172; // asphalt surface
const MAT = 218; // fibreglass mat centre
const BOT = 262; // back of shingle

/** Deterministic pseudo-random so the drawing is the same on every render. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Pt = [number, number];

/** Angular mineral granules, half embedded in the asphalt. */
const granules: Pt[][] = (() => {
  const rand = rng(7);
  const radii = [9, 11, 8.5, 10, 12, 9, 10.5, 9.5, 11];
  const out: Pt[][] = [];
  let x = SX0 + 2;
  for (const r of radii) {
    const cx = x + r;
    if (cx + r > SX1 - 2) break;
    const cy = TOP - r * 0.15 + (rand() - 0.5) * 2;
    const n = 9 + Math.floor(rand() * 3);
    const a0 = rand() * Math.PI;
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      const rr = r * (0.86 + rand() * 0.24);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    out.push(pts);
    x = cx + r + 1 + rand() * 2.5;
  }
  return out;
})();

const polyD = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

/** Upper envelope of granules and asphalt at x: where the clear coat lies. */
function surfaceY(x: number) {
  let y = TOP;
  for (const g of granules) {
    for (let i = 0; i < g.length; i++) {
      const [x1, y1] = g[i] as Pt;
      const [x2, y2] = g[(i + 1) % g.length] as Pt;
      if ((x1 - x) * (x2 - x) <= 0 && x1 !== x2) {
        const yy = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
        if (yy < y) y = yy;
      }
    }
  }
  return y;
}

const coatD = (() => {
  let d = "";
  for (let x = SX0; x <= SX1; x += 0.5) {
    d += `${d ? "L" : "M"}${x} ${(surfaceY(x) - 1.8).toFixed(2)}`;
  }
  return d;
})();

/** Woven fibreglass mat: two strands out of phase. */
const strand = (phase: number) => {
  let d = "";
  for (let x = SX0; x <= SX1; x += 1) {
    const y = MAT + Math.sin(((x - SX0) / 14) * Math.PI * 2 + phase) * 2.2;
    d += `${d ? "L" : "M"}${x} ${y.toFixed(2)}`;
  }
  return d;
};

/** 45° section hatch over the asphalt. */
const hatchD = (() => {
  let d = "";
  for (let k = SX0 - (BOT - TOP); k < SX1; k += 9) {
    d += `M${k} ${BOT}L${k + (BOT - TOP)} ${TOP}`;
  }
  return d;
})();

/** Break line (section cut) at x. */
const breakD = (x: number) =>
  `M${x} ${TOP - 22}L${x} ${MAT - 14}L${x - 4} ${MAT - 8}L${x + 4} ${MAT - 2}L${x} ${MAT + 4}L${x} ${BOT + 6}`;

/** A UV photon: wavy arrow along a direction. */
function uvD(x: number, y: number, len: number, ang: number) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  let d = "";
  for (let s = 0; s <= len - 6; s += 1) {
    const w = Math.sin((s / 8) * Math.PI * 2) * 2.2;
    const px = x + dx * s - dy * w;
    const py = y + dy * s + dx * w;
    d += `${d ? "L" : "M"}${px.toFixed(2)} ${py.toFixed(2)}`;
  }
  const ex = x + dx * len;
  const ey = y + dy * len;
  const head = (a: number) =>
    `M${ex} ${ey}L${(ex - Math.cos(ang + a) * 5).toFixed(2)} ${(ey - Math.sin(ang + a) * 5).toFixed(2)}`;
  return `${d}L${ex} ${ey}${head(0.45)}${head(-0.45)}`;
}

const UV_ANG = (62 * Math.PI) / 180;
const uvArrows = [104, 136, 168].map((x) => uvD(x, 90, 54, UV_ANG));

/* ---------- Chart (right two-thirds) ---------- */

const CX0 = 290;
const CX1 = 576;
const CY0 = 300; // value 0
const CYT = 80; // value 1.25
const H_MAX = 1500;
const xOf = (h: number) => CX0 + (h / H_MAX) * (CX1 - CX0);
const yOf = (v: number) => CY0 - (v / 1.25) * (CY0 - CYT);
const TAU = 500;
/** Schematic saturating rise, normalised so the existing coating ends at 1.00. */
const rise = (h: number, end: number) =>
  (end * (1 - Math.exp(-h / TAU))) / (1 - Math.exp(-H_MAX / TAU));
const curveD = (end: number) => {
  let d = "";
  for (let h = 0; h <= H_MAX; h += 10) {
    d += `${d ? "L" : "M"}${xOf(h).toFixed(1)} ${yOf(rise(h, end)).toFixed(2)}`;
  }
  return d;
};
const OLD = 1;
const NEW = 0.75;

function Callout({ n, x, y, tx, ty }: { n: number; x: number; y: number; tx: number; ty: number }) {
  const ang = Math.atan2(ty - y, tx - x);
  return (
    <g>
      <line
        className="ink-thin cc-lead"
        x1={x + Math.cos(ang) * 6.5}
        y1={y + Math.sin(ang) * 6.5}
        x2={tx}
        y2={ty}
      />
      <circle className="fill-ink cc-label" cx={tx} cy={ty} r={1.2} />
      <circle className="ink-thin fill-paper cc-lead" cx={x} cy={y} r={6.5} />
      <text
        className="note cc-label"
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {n}
      </text>
    </g>
  );
}

const fmt = (v: number) => v.toFixed(2);

export function CoatingChart() {
  const ref = useRef<SVGSVGElement>(null);
  const [hour, setHour] = useState(H_MAX);
  const dragging = useRef(false);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const q = gsap.utils.selector(el);
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: "top 75%", once: true },
      });
      tl.add(draw(q(".cc-struct"), { duration: 0.7, stagger: 0.02 }), 0)
        .add(reveal(q(".cc-hatch"), { duration: 0.6 }), 0.2)
        .add(draw(q(".cc-uv"), { duration: 0.5, stagger: 0.08 }), 0.4)
        .add(draw(q(".cc-coat"), { duration: 0.8 }), 0.6)
        .add(draw(q(".cc-curve"), { duration: 1, stagger: 0.15, ease: "power2.inOut" }), 0.5)
        .add(draw(q(".cc-lead"), { duration: 0.4, stagger: 0.03 }), 1.1)
        .add(draw(q(".cc-dim"), { duration: 0.4 }), 1.4)
        .add(reveal(q(".cc-label"), { duration: 0.6, stagger: 0.02 }), 1.2)
        .add(reveal(q(".cc-cursor"), { duration: 0.6 }), 1.6);
    },
    { scope: ref },
  );

  const hourAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const pad = (8 / 302) * r.width;
    const f = (e.clientX - r.left - pad) / (r.width - pad * 2);
    setHour(Math.round(Math.min(1, Math.max(0, f)) * H_MAX));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 250 : 50;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? hour + step
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? hour - step
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? H_MAX
              : null;
    if (next === null) return;
    e.preventDefault();
    setHour(Math.min(H_MAX, Math.max(0, next)));
  };

  const cx = xOf(hour);
  const vOld = rise(hour, OLD);
  const vNew = rise(hour, NEW);
  const readRight = cx < (CX0 + CX1) / 2;
  const rx = readRight ? cx + 6 : cx - 6;
  const anchor = readRight ? "start" : "end";

  return (
    <>
      <svg
        ref={ref}
        viewBox="0 0 640 400"
        role="img"
        aria-label="Shingle cross-section with the clear coating on top of the granules, and a chart of carbonyl index rise over 1,500 hours of weathering: the new coating rises 25% less than the existing one."
      >
        <defs>
          <clipPath id="cc-asphalt">
            <rect x={SX0} y={TOP} width={SX1 - SX0} height={BOT - TOP} />
          </clipPath>
        </defs>

        {/* ---- Section ---- */}
        <text className="note note-mute cc-label" x={SX0} y={56}>
          Shingle section, nts
        </text>
        <path className="ink-thin ink-mute cc-hatch" d={hatchD} clipPath="url(#cc-asphalt)" />
        <rect
          className="fill-paper"
          x={SX0}
          y={MAT - 5}
          width={SX1 - SX0}
          height={10}
          stroke="none"
        />
        <path className="ink-thin cc-struct" d={strand(0)} />
        <path className="ink-thin cc-struct" d={strand(Math.PI)} />
        <line className="ink-thin cc-struct" x1={SX0} y1={TOP} x2={SX1} y2={TOP} />
        <line className="ink cc-struct" x1={SX0} y1={BOT} x2={SX1} y2={BOT} />
        {granules.map((g) => (
          <path key={polyD(g)} className="ink-thin fill-paper cc-struct" d={polyD(g)} />
        ))}
        <path className="ink-thin cc-struct" d={breakD(SX0)} />
        <path className="ink-thin cc-struct" d={breakD(SX1)} />
        {uvArrows.map((d) => (
          <path key={d} className="ink-thin cc-uv" d={d} />
        ))}
        <text className="note cc-label" x={186} y={98}>
          UV
        </text>
        <path className="hot cc-coat" d={coatD} />

        <Callout n={1} x={24} y={118} tx={77} ty={surfaceY(77) - 1.8} />
        <Callout n={2} x={24} y={152} tx={55} ty={TOP - 1} />
        <Callout n={3} x={24} y={194} tx={62} ty={196} />
        <Callout n={4} x={24} y={236} tx={70} ty={MAT + 1} />

        <g className="note cc-label">
          <text x={20} y={298}>
            1 Coating: UV absorber
          </text>
          <text x={32} y={310}>
            + HALS
          </text>
          <text x={20} y={326}>
            2 Mineral granules
          </text>
          <text x={20} y={342}>
            3 Asphalt
          </text>
          <text x={20} y={358}>
            4 Fibreglass mat
          </text>
        </g>

        {/* ---- Chart ---- */}
        <text className="note cc-label" x={CX0} y={64}>
          Carbonyl index, rise from t0
        </text>
        <path className="ink cc-struct" d={`M${CX0} ${CYT - 6}L${CX0} ${CY0}L${CX1 + 4} ${CY0}`} />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line className="ink-thin cc-struct" x1={CX0 - 4} y1={yOf(v)} x2={CX0} y2={yOf(v)} />
            <text
              className="note note-mute cc-label"
              x={CX0 - 8}
              y={yOf(v)}
              textAnchor="end"
              dominantBaseline="central"
            >
              {v === 0 ? "0" : fmt(v)}
            </text>
          </g>
        ))}
        {[0, 500, 1000, 1500].map((h) => (
          <g key={h}>
            <line className="ink-thin cc-struct" x1={xOf(h)} y1={CY0} x2={xOf(h)} y2={CY0 + 4} />
            <text className="note note-mute cc-label" x={xOf(h)} y={CY0 + 16} textAnchor="middle">
              {h}
            </text>
          </g>
        ))}
        <text className="note cc-label" x={CX1} y={CY0 + 34} textAnchor="end">
          Weathering time, h
        </text>
        <text className="note note-mute cc-label" x={CX0} y={CY0 + 34}>
          Schematic curve shapes
        </text>

        <path className="ink cc-curve" d={curveD(OLD)} />
        <path className="hot cc-curve" d={curveD(NEW)} />
        <text className="note cc-label" x={430} y={148} textAnchor="end">
          Existing coating
        </text>
        <text className="note note-hot cc-label" x={448} y={214}>
          New coating
        </text>

        {/* Dimension: the measured difference at 1,500 h */}
        <g>
          <line
            className="ink-thin cc-dim"
            x1={CX1 + 3}
            y1={yOf(OLD)}
            x2={CX1 + 20}
            y2={yOf(OLD)}
          />
          <line
            className="ink-thin cc-dim"
            x1={CX1 + 3}
            y1={yOf(NEW)}
            x2={CX1 + 20}
            y2={yOf(NEW)}
          />
          <path
            className="ink cc-dim"
            d={`M${CX1 + 14} ${yOf(OLD)}L${CX1 + 14} ${yOf(NEW)}M${CX1 + 11} ${yOf(OLD) + 5}L${CX1 + 14} ${yOf(OLD)}L${CX1 + 17} ${yOf(OLD) + 5}M${CX1 + 11} ${yOf(NEW) - 5}L${CX1 + 14} ${yOf(NEW)}L${CX1 + 17} ${yOf(NEW) - 5}`}
          />
        </g>
        <text
          className="note note-hot cc-label"
          x={CX1 + 22}
          y={(yOf(OLD) + yOf(NEW)) / 2}
          dominantBaseline="central"
        >
          −25%
        </text>

        {/* Cursor */}
        <g className="cc-cursor">
          <line className="ink-thin" x1={cx} y1={CYT} x2={cx} y2={CY0} />
          <path className="ink-thin fill-paper" d={`M${cx} ${CY0 - 1}l-4 7h8z`} />
          <circle className="fill-ink" cx={cx} cy={yOf(vOld)} r={2} />
          <circle className="fill-hot" cx={cx} cy={yOf(vNew)} r={2} />
          <text className="note" x={rx} y={90} textAnchor={anchor}>
            {hour} h
          </text>
          <text className="note note-mute" x={rx} y={102} textAnchor={anchor}>
            Existing {fmt(vOld)}
          </text>
          <text className="note note-hot" x={rx} y={114} textAnchor={anchor}>
            New {fmt(vNew)}
          </text>
        </g>
      </svg>
      <div style={{ pointerEvents: "none" }}>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Weathering time"
          aria-valuemin={0}
          aria-valuemax={H_MAX}
          aria-valuenow={hour}
          aria-valuetext={`${hour} hours: existing coating ${fmt(vOld)}, new coating ${fmt(vNew)}`}
          onKeyDown={onKey}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            hourAt(e);
          }}
          onPointerMove={(e) => {
            if (dragging.current) hourAt(e);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          style={{
            position: "absolute",
            pointerEvents: "auto",
            cursor: "ew-resize",
            touchAction: "pan-y",
            left: `${((CX0 - 8) / 640) * 100}%`,
            width: `${((CX1 - CX0 + 16) / 640) * 100}%`,
            top: `${(CYT / 400) * 100}%`,
            height: `${((CY0 - CYT + 12) / 400) * 100}%`,
          }}
        />
      </div>
    </>
  );
}
