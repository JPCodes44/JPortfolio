import { type ReactNode, useRef } from "react";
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

/* Process line */
const LY = 112;
const LX0 = 36;
const LX1 = 604;
const ST = { source: 92, research: 244, evaluate: 400, voice: 548 };

/* Reject chute from the evaluate gate */
const CH0: [number, number] = [ST.evaluate, LY];
const CHC: [number, number] = [ST.evaluate + 6, LY + 44];
const CH1: [number, number] = [ST.evaluate + 34, LY + 58];
const chute = (u: number): [number, number] => {
  const v = 1 - u;
  return [
    v * v * CH0[0] + 2 * v * u * CHC[0] + u * u * CH1[0],
    v * v * CH0[1] + 2 * v * u * CHC[1] + u * u * CH1[1],
  ];
};

/* Dots */
const POOL = 72;
const SPEED = 64; // units per second
const R_DOT = 2.2;
const REJECT = 0.45; // share that fails evaluation (illustrative)
const DROP_TIME = 1.3;

/* Weekly qualified leads, schematic growth from 50 to 800 */
const WEEKS = 12;
const BX0 = 128;
const BSTEP = 30;
const BW = 12;
const BY = 352;
const BH = 96; // height of 800
const weekly = Array.from({ length: WEEKS }, (_, i) => 50 * 16 ** (i / (WEEKS - 1)));
const hOf = (v: number) => (v / 800) * BH;
const lastX = BX0 + (WEEKS - 1) * BSTEP;
const DIMX = lastX + BW + 26;

/** Static arrangement for the first frame and reduced motion. */
const staticDots = (() => {
  const out: { x: number; y: number; o: number }[] = [];
  let k = 0;
  for (let x = LX0 + 8; x < LX1 - 8; x += 15, k++) {
    if (x > ST.evaluate && k % 2 === 0) continue; // fewer pass the gate
    out.push({ x, y: LY, o: 1 });
  }
  for (const u of [0.35, 0.7]) {
    const [x, y] = chute(u);
    out.push({ x, y, o: 1 - u });
  }
  while (out.length < POOL) out.push({ x: LX0, y: LY, o: 0 });
  return out;
})();

type Dot = { x: number; drop: boolean; u: number; alive: boolean };

function Station({
  x,
  label,
  sub,
  children,
}: {
  x: number;
  label: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <g>
      {children}
      <text className="note lp-label" x={x} y={LY - 40} textAnchor="middle">
        {label}
      </text>
      {sub ? (
        <text className="note note-mute lp-label" x={x} y={LY - 28} textAnchor="middle">
          {sub}
        </text>
      ) : null}
    </g>
  );
}

export function LeadPipeline() {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const q = gsap.utils.selector(el);
      const circles = Array.from(el.querySelectorAll<SVGCircleElement>(".lp-dot"));
      const counter = el.querySelector<SVGTextElement>(".lp-count");
      for (const c of circles) c.setAttribute("opacity", "0");

      let started = -1;
      let clock = 0;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: "top 75%", once: true },
        onStart: () => {
          started = clock;
        },
      });
      const n = { v: 50 };
      tl.add(draw(q(".lp-line"), { duration: 0.9 }), 0)
        .add(draw(q(".lp-glyph"), { duration: 0.6, stagger: 0.08 }), 0.2)
        .add(draw(q(".lp-axis"), { duration: 0.6 }), 0.4)
        .fromTo(
          q(".lp-bar"),
          { scaleY: 0, transformOrigin: "50% 100%" },
          {
            scaleY: 1,
            transformOrigin: "50% 100%",
            duration: 0.7,
            stagger: 0.05,
            ease: "power2.inOut",
          },
          0.5,
        )
        .to(
          n,
          {
            v: 800,
            duration: 1.25,
            ease: "power2.inOut",
            onUpdate: () => {
              if (counter) counter.textContent = String(Math.round(n.v));
            },
          },
          0.5,
        )
        .add(draw(q(".lp-dim"), { duration: 0.4 }), 1.3)
        .add(reveal(q(".lp-label"), { duration: 0.6, stagger: 0.03 }), 0.9);

      const dots: Dot[] = circles.map(() => ({ x: 0, drop: false, u: 0, alive: false }));
      let spawnAcc = 0;
      let seq = 0;

      return loopWhileVisible(el, (_t, dt) => {
        clock += dt;
        if (started < 0) return;
        const since = clock - started;
        // Density grows over the first seconds (50 a week becoming 800), then holds.
        const ramp = Math.min(1, since / 6);
        const interval = 1.0 * (1 - ramp) + 0.22 * ramp;
        spawnAcc += dt;
        if (spawnAcc >= interval) {
          spawnAcc = 0;
          const free = dots.find((d) => !d.alive);
          if (free) {
            seq++;
            free.alive = true;
            free.x = LX0;
            free.u = 0;
            // Deterministic pattern so rejections look even, not clumped.
            free.drop = ((seq * 7) % 20) / 20 < REJECT;
          }
        }
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i] as Dot;
          const c = circles[i] as SVGCircleElement;
          if (!d.alive) continue;
          let x = d.x;
          let y = LY;
          let o = 1;
          if (d.drop && d.x >= ST.evaluate) {
            d.u += dt / DROP_TIME;
            [x, y] = chute(Math.min(1, d.u));
            o = 1 - d.u;
            if (d.u >= 1) d.alive = false;
          } else {
            d.x += SPEED * dt;
            x = d.x;
            if (x < LX0 + 16) o = (x - LX0) / 16;
            if (x > LX1 - 24) o = Math.max(0, (LX1 - x) / 24);
            if (x >= LX1) d.alive = false;
          }
          c.setAttribute("cx", x.toFixed(1));
          c.setAttribute("cy", y.toFixed(1));
          c.setAttribute("opacity", d.alive ? o.toFixed(2) : "0");
        }
      });
    },
    { scope: ref },
  );

  const gs = ST.source;
  const gr = ST.research;
  const ge = ST.evaluate;
  const gv = ST.voice;

  return (
    <svg
      ref={ref}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Lead pipeline: leads are sourced from Apollo and Apify, researched, evaluated against gold labels where some are rejected, then qualified by a voice agent. Below, qualified leads per week grow from 50 to 800, sixteen times."
    >
      {/* Line, dots under the stations */}
      <path
        className="ink lp-line"
        d={`M${LX0} ${LY}L${LX1} ${LY}M${LX1 - 6} ${LY - 3.5}L${LX1} ${LY}L${LX1 - 6} ${LY + 3.5}`}
      />
      <path
        className="ink-dash lp-line"
        d={`M${CH0[0]} ${CH0[1]}Q${CHC[0]} ${CHC[1]} ${CH1[0]} ${CH1[1]}`}
      />
      <g>
        {staticDots.map((d, i) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed pool
            key={i}
            className="fill-ink lp-dot"
            cx={d.x}
            cy={d.y}
            r={R_DOT}
            opacity={d.o}
          />
        ))}
      </g>

      {/* 1 Source: database */}
      <Station x={gs} label="Source" sub="Apollo, Apify">
        <path
          className="ink fill-paper lp-glyph"
          d={`M${gs - 12} ${LY - 11}L${gs - 12} ${LY + 11}A12 4 0 0 0 ${gs + 12} ${LY + 11}L${gs + 12} ${LY - 11}A12 4 0 0 0 ${gs - 12} ${LY - 11}Z`}
        />
        <path
          className="ink-thin lp-glyph"
          d={`M${gs - 12} ${LY - 11}A12 4 0 0 0 ${gs + 12} ${LY - 11}M${gs - 12} ${LY - 2}A12 4 0 0 0 ${gs + 12} ${LY - 2}M${gs - 12} ${LY + 6}A12 4 0 0 0 ${gs + 12} ${LY + 6}`}
        />
      </Station>

      {/* 2 Research: lens */}
      <Station x={gr} label="Research">
        <circle className="ink fill-paper lp-glyph" cx={gr - 3} cy={LY - 3} r={10} />
        <path
          className="ink lp-glyph"
          d={`M${gr + 4.5} ${LY + 4.5}L${gr + 12} ${LY + 12}`}
          style={{ strokeWidth: 2 }}
        />
        <path
          className="ink-thin lp-glyph"
          d={`M${gr - 8} ${LY - 6}A6 6 0 0 1 ${gr - 2} ${LY - 9}`}
        />
      </Station>

      {/* 3 Evaluate: decision gate */}
      <Station x={ge} label="Evaluate" sub="vs gold labels">
        <path
          className="ink fill-paper lp-glyph"
          d={`M${ge} ${LY - 14}L${ge + 14} ${LY}L${ge} ${LY + 14}L${ge - 14} ${LY}Z`}
        />
        <path
          className="ink-thin lp-glyph"
          d={`M${ge - 5} ${LY}L${ge - 1.5} ${LY + 3.5}L${ge + 5} ${LY - 4}`}
        />
      </Station>
      <text className="note note-mute lp-label" x={CH1[0] + 6} y={CH1[1] + 3}>
        Rejected
      </text>

      {/* 4 Voice qualification: call waveform */}
      <Station x={gv} label="Voice" sub="qualification">
        <rect
          className="ink fill-paper lp-glyph"
          x={gv - 12}
          y={LY - 12}
          width={24}
          height={24}
          rx={12}
        />
        <path
          className="ink-thin lp-glyph"
          d={`M${gv - 6} ${LY - 2}L${gv - 6} ${LY + 2}M${gv - 2} ${LY - 6}L${gv - 2} ${LY + 6}M${gv + 2} ${LY - 4}L${gv + 2} ${LY + 4}M${gv + 6} ${LY - 1.5}L${gv + 6} ${LY + 1.5}`}
        />
      </Station>
      <text className="note note-mute lp-label" x={LX1} y={LY + 22} textAnchor="end">
        Qualified
      </text>

      {/* Weekly qualified leads */}
      <text className="note lp-label" x={BX0 - 12} y={BY - BH - 30}>
        Qualified leads a week
      </text>
      <path className="ink lp-axis" d={`M${BX0 - 12} ${BY}L${lastX + BW + 12} ${BY}`} />
      {weekly.map((v, i) => {
        const x = BX0 + i * BSTEP;
        const last = i === WEEKS - 1;
        return (
          <rect
            key={x}
            className={`${last ? "hot" : "ink-thin"} lp-bar`}
            x={x}
            y={BY - hOf(v)}
            width={BW}
            height={hOf(v)}
          />
        );
      })}
      <text className="note lp-label" x={BX0 + BW / 2} y={BY - hOf(50) - 6} textAnchor="middle">
        50
      </text>
      <text
        className="note note-hot lp-label lp-count"
        x={lastX + BW / 2}
        y={BY - BH - 6}
        textAnchor="middle"
      >
        800
      </text>
      <text className="note note-mute lp-label" x={lastX + BW + 12} y={BY + 16} textAnchor="end">
        Weeks, schematic
      </text>

      {/* Dimension: 16x */}
      <path
        className="ink-dash lp-dim"
        d={`M${BX0 + BW + 4} ${BY - hOf(50)}L${DIMX + 4} ${BY - hOf(50)}`}
      />
      <path
        className="ink-thin lp-dim"
        d={`M${lastX + BW + 4} ${BY - BH}L${DIMX + 4} ${BY - BH}`}
      />
      <path
        className="ink lp-dim"
        d={`M${DIMX} ${BY - BH}L${DIMX} ${BY - hOf(50)}M${DIMX - 3} ${BY - BH + 5}L${DIMX} ${BY - BH}L${DIMX + 3} ${BY - BH + 5}M${DIMX - 3} ${BY - hOf(50) - 5}L${DIMX} ${BY - hOf(50)}L${DIMX + 3} ${BY - hOf(50) - 5}`}
      />
      <text
        className="note note-hot lp-label"
        x={DIMX + 8}
        y={BY - (BH + hOf(50)) / 2}
        dominantBaseline="central"
        style={{ textTransform: "none" }}
      >
        16×
      </text>
    </svg>
  );
}
