import { useRef } from "react";
import {
  develop,
  drawIn,
  EASE,
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "../lib/motion";

type Pt = [number, number];

/* ---- Streets: straight, slightly tilted lines at uneven spacing, so it reads as a city map ---- */
const COLS = 8;
const ROWS = 7;
const DX = 55; // a typical block, used for the scale bar
const VX = [34, 90, 146, 205, 262, 318, 378, 434];
const VT = [0.07, 0.055, 0.065, 0.06, 0.07, 0.058, 0.066, 0.06];
const HY = [48, 97, 150, 200, 252, 303, 352];
const HS = [-0.03, -0.022, -0.028, -0.035, -0.026, -0.03, -0.024];

/** Intersection of vertical street i (x = a + (y - 200)t) and horizontal street j (y = c + (x - 230)s). */
const P = (i: number, j: number): Pt => {
  const a = VX[i] as number;
  const t = VT[i] as number;
  const c = HY[j] as number;
  const s = HS[j] as number;
  const x = (a + (c - 230 * s - 200) * t) / (1 - s * t);
  return [x, c + (x - 230) * s];
};

/** Street segments left out so the blocks are uneven: "v{col}-{row}" and "h{row}-{col}". */
const GAPS = new Set(["v2-3", "v5-0", "v7-5", "v0-1", "h1-5", "h3-0", "h5-6", "h2-2", "v4-5"]);

const ext = (a: Pt, b: Pt, d: number): Pt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((a[0] - b[0]) / l) * d, a[1] + ((a[1] - b[1]) / l) * d];
};

function street(pts: Pt[], gapKey: (k: number) => string) {
  const ends = [
    ext(pts[0] as Pt, pts[1] as Pt, 14),
    ...pts,
    ext(pts.at(-1) as Pt, pts.at(-2) as Pt, 14),
  ];
  let d = "";
  let pen = false;
  for (let k = 0; k < ends.length; k++) {
    const p = ends[k] as Pt;
    // segment k-1 -> k is lattice segment (k-2) when both ends are lattice points
    const skip = k >= 2 && k <= pts.length && GAPS.has(gapKey(k - 2));
    if (!pen || skip) d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    else d += `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    pen = true;
  }
  return d;
}

const STREETS = [
  ...Array.from({ length: COLS }, (_, i) =>
    street(
      Array.from({ length: ROWS }, (_, j) => P(i, j)),
      (k) => `v${i}-${k}`,
    ),
  ),
  ...Array.from({ length: ROWS }, (_, j) =>
    street(
      Array.from({ length: COLS }, (_, i) => P(i, j)),
      (k) => `h${j}-${k}`,
    ),
  ),
  // one diagonal avenue cutting the blocks
  street([P(0, 5), P(1, 4), P(2, 3), P(3, 2), P(4, 1), P(5, 0)], () => ""),
];

/* ---- Stops: the number is the order they were received, which is the naive route ---- */
const DEPOT = P(1, 5);
const CHARGER = P(6, 4);
const STOPS: { n: number; at: Pt; late?: boolean; lab?: Pt }[] = [
  { n: 1, at: P(4, 5), lab: [-3, 18] },
  { n: 2, at: P(1, 1) },
  { n: 3, at: P(7, 3) },
  { n: 4, at: P(2, 6), lab: [-8, 14] },
  { n: 5, at: P(3, 0) },
  { n: 6, at: P(6, 6), lab: [8, 4] },
  { n: 7, at: P(0, 3) },
  { n: 8, at: P(6, 1), late: true },
  { n: 9, at: P(3, 5) },
  { n: 10, at: P(4, 2), late: true, lab: [6, 17] },
];
const stop = (n: number) => (STOPS.find((s) => s.n === n) as (typeof STOPS)[number]).at;

const NAIVE: Pt[] = [DEPOT, ...STOPS.map((s) => s.at), DEPOT];
/** Visiting order after optimisation: one loop, no crossings, one charging stop. */
const OPT: Pt[] = [
  DEPOT,
  stop(7),
  stop(2),
  stop(5),
  stop(10),
  stop(8),
  stop(3),
  CHARGER,
  stop(6),
  stop(1),
  stop(9),
  stop(4),
  DEPOT,
];
const CHARGER_INDEX = 7;

const poly = (pts: Pt[]) =>
  pts.map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
const lengthOf = (pts: Pt[]) =>
  pts
    .slice(1)
    .reduce((s, p, k) => s + Math.hypot(p[0] - (pts[k] as Pt)[0], p[1] - (pts[k] as Pt)[1]), 0);

const NAIVE_D = poly(NAIVE);
const OPT_D = poly(OPT);
/** Where the charger sits along the optimised route, as a fraction of its length. */
const CHARGE_AT = lengthOf(OPT.slice(0, CHARGER_INDEX + 1)) / lengthOf(OPT);
const ratioText = (r: number) => `${r.toFixed(2)}×`;

const PX = 470; // right-hand note column

/** A map label on a small paper patch so streets do not run through it. */
function Tag({
  x,
  y,
  text,
  end,
  mute,
}: {
  x: number;
  y: number;
  text: string;
  end?: boolean;
  mute?: boolean;
}) {
  const w = text.length * 6.5 + 4;
  return (
    <>
      <rect x={end ? x - w + 2 : x - 2} y={y - 9} width={w} height={12} className="fill-paper" />
      <text
        x={x}
        y={y}
        textAnchor={end ? "end" : undefined}
        className={mute ? "note note-mute" : "note"}
      >
        {text}
      </text>
    </>
  );
}

export function RouteMap() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = root.current;
      if (!svg) return;
      const q = gsap.utils.selector(svg);
      const naive = svg.querySelector<SVGPathElement>("[data-naive]");
      const opt = svg.querySelector<SVGPathElement>("[data-opt]");
      const ratio = svg.querySelector<SVGTextElement>("[data-ratio]");
      if (!naive || !opt) return;
      // relative route length from the paths as drawn
      if (ratio) ratio.textContent = ratioText(opt.getTotalLength() / naive.getTotalLength());
      if (prefersReducedMotion()) return;

      const van = q("[data-van]");
      const bar = q("[data-bar]");
      const chargeRing = q("[data-charge-ring]");

      /* entry: map, stops, then the naive route in grey with its late flags */
      const entry = gsap.timeline({
        scrollTrigger: { trigger: svg, start: "top 75%", once: true },
      });
      entry
        .add(drawIn(q("[data-street]"), { duration: 0.8, stagger: 0.015 }))
        .add(develop(q("[data-stop]"), { duration: 0.6, stagger: 0.03 }), 0.4)
        .add(drawIn(naive, { duration: 1.1, ease: "power2.inOut" }), 0.8)
        .add(develop(q("[data-late]"), { duration: 0.6 }), 1.6)
        .add(develop(q("[data-note-a]"), { duration: 0.7, stagger: 0.05 }), 1.2);

      /* the optimised route: scrubbed by scroll once the entry has played */
      const swap = gsap.timeline({ paused: true });
      swap
        .fromTo(q("[data-naive-g]"), { opacity: 1 }, { opacity: 0.6, duration: 1, ease: EASE }, 0)
        .add(develop(q("[data-charger]"), { duration: 0.4 }), 0)
        .add(drawIn(opt, { duration: 1, ease: "none" }), 0.1)
        .add(develop(q("[data-note-b]"), { duration: 0.4, stagger: 0.05 }), 0.7);

      /* idle: the van runs the loop, the battery drains and refills at the charger */
      gsap.set(van, { opacity: 0 });
      const lap = 22;
      const loop = gsap.timeline({ paused: true, repeat: -1 });
      loop
        .set(bar, { scaleX: 1, transformOrigin: "0% 50%" })
        .to(van, {
          motionPath: { path: opt, align: opt, alignOrigin: [0.5, 0.5], start: 0, end: CHARGE_AT },
          duration: lap * CHARGE_AT,
          ease: EASE,
        })
        .to(bar, { scaleX: 0.2, duration: lap * CHARGE_AT, ease: "none" }, "<")
        .to(chargeRing, { opacity: 1, duration: 0.5, ease: EASE })
        .to(bar, { scaleX: 1, duration: 1.8, ease: EASE }, "<")
        .to(chargeRing, { opacity: 0, duration: 0.5, ease: EASE })
        .to(van, {
          motionPath: { path: opt, align: opt, alignOrigin: [0.5, 0.5], start: CHARGE_AT, end: 1 },
          duration: lap * (1 - CHARGE_AT),
          ease: EASE,
        })
        .to(bar, { scaleX: 0.45, duration: lap * (1 - CHARGE_AT), ease: "none" }, "<")
        .to(bar, { scaleX: 1, duration: 1.6, ease: EASE });

      let drawn = false;
      let visible = true;
      const sync = () => {
        if (drawn && visible) loop.play();
        else loop.pause();
      };
      const vis = ScrollTrigger.create({
        trigger: svg,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          visible = self.isActive;
          sync();
        },
      });

      entry.eventCallback("onComplete", () => {
        ScrollTrigger.create({
          trigger: svg,
          start: "top 70%",
          end: "top 20%",
          scrub: 1,
          animation: swap,
          onUpdate: (self) => {
            const done = self.progress > 0.98;
            if (done === drawn) return;
            drawn = done;
            gsap.to(van, { opacity: done ? 1 : 0, duration: 0.6, ease: EASE });
            sync();
          },
        });
      });

      return () => {
        vis.kill();
        loop.kill();
      };
    },
    { scope: root },
  );

  const ratio = ratioText(lengthOf(OPT) / lengthOf(NAIVE));

  return (
    <svg
      ref={root}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Street map with ten numbered stops. A naive route in grey visits them in the order received and crosses itself; the optimised route in orange is shorter, does not cross, and stops once at a charger."
    >
      {/* streets */}
      <g className="ink-mute">
        {STREETS.map((d) => (
          <path key={d} d={d} className="ink-thin" data-street="" />
        ))}
      </g>

      {/* labels sit under the routes, on paper patches that hide the streets */}
      <g data-stop="">
        <Tag x={DEPOT[0] - 16} y={DEPOT[1] + 21} text="depot" />
        {STOPS.map((s) => (
          <Tag
            key={s.n}
            x={s.at[0] + (s.lab?.[0] ?? -6)}
            y={s.at[1] + (s.lab?.[1] ?? -6)}
            text={String(s.n)}
            end={(s.lab?.[0] ?? -6) < 0}
            mute
          />
        ))}
      </g>
      <g data-charger="">
        <Tag x={CHARGER[0] + 12} y={CHARGER[1] + 15} text="charger" />
      </g>
      {/* naive route: order received */}
      <g data-naive-g="" opacity={0.6}>
        <path d={NAIVE_D} className="ink-thin" data-naive="" />
      </g>

      {/* exception report: late flags on the naive route */}
      {STOPS.filter((s) => s.late).map((s) => (
        <g key={s.n} data-late="">
          <path
            d={`M${s.at[0] + 4} ${s.at[1] - 3}V${s.at[1] - 18}L${s.at[0] + 13} ${s.at[1] - 15}L${s.at[0] + 4} ${s.at[1] - 12}`}
            className="ink-thin"
          />
          <Tag x={s.at[0] + 16} y={s.at[1] - 13} text="late" />
        </g>
      ))}

      {/* optimised route */}
      <path d={OPT_D} className="hot" data-opt="" />

      {/* markers */}
      <rect
        x={DEPOT[0] - 6}
        y={DEPOT[1] - 6}
        width={12}
        height={12}
        className="ink fill-paper"
        data-stop=""
      />
      {STOPS.map((s) => (
        <circle
          key={s.n}
          cx={s.at[0]}
          cy={s.at[1]}
          r={3.6}
          className="ink fill-paper"
          data-stop=""
        />
      ))}
      <g data-charger="">
        <circle
          cx={CHARGER[0]}
          cy={CHARGER[1]}
          r={13}
          className="ink-dash"
          style={{ opacity: 0 }}
          data-charge-ring=""
        />
        <circle cx={CHARGER[0]} cy={CHARGER[1]} r={7.5} className="ink fill-paper" />
        <path
          d={`M${CHARGER[0] + 1.2} ${CHARGER[1] - 4.5}L${CHARGER[0] - 2.2} ${CHARGER[1] + 0.6}H${CHARGER[0] + 2.2}L${CHARGER[0] - 1.2} ${CHARGER[1] + 4.5}`}
          className="ink-thin"
        />
      </g>

      {/* van */}
      <circle
        cx={0}
        cy={0}
        r={3.6}
        className="fill-hot"
        data-van=""
        transform={`translate(${DEPOT[0]} ${DEPOT[1]})`}
        opacity={0}
      />

      {/* ---- note column ---- */}
      <g data-note-a="">
        <path d={`M${PX} 52H${PX + 22}`} className="ink-thin" opacity={0.6} />
        <text x={PX + 30} y={55} className="note">
          naive
        </text>
        <text x={PX + 30} y={67} className="note note-mute">
          order received
        </text>
      </g>
      <g data-note-b="">
        <path d={`M${PX} 86H${PX + 22}`} className="hot" />
        <text x={PX + 30} y={89} className="note">
          optimised
        </text>
      </g>

      <g data-note-a="">
        <text x={PX} y={130} className="note note-mute">
          route length
        </text>
        <path d={`M${PX} 136H${PX + 150}`} className="ink-mute" />
        <text x={PX} y={150} className="note">
          naive
        </text>
        <text x={PX + 150} y={150} textAnchor="end" className="note">
          1.00
        </text>
      </g>
      <g data-note-b="">
        <text x={PX} y={164} className="note">
          optimised
        </text>
        <text x={PX + 150} y={164} textAnchor="end" className="note note-hot" data-ratio="">
          {ratio}
        </text>
      </g>

      <g data-note-b="">
        <text x={PX} y={204} className="note note-mute">
          battery
        </text>
        <rect x={PX} y={212} width={46} height={16} className="ink" />
        <path d={`M${PX + 47.5} 217V223`} className="ink" />
        <rect
          x={PX + 3}
          y={215}
          width={40}
          height={10}
          className="fill-ink"
          opacity={0.75}
          data-bar=""
        />
        <text x={PX} y={262} className="note note-mute">
          constraints
        </text>
        <text x={PX} y={276} className="note">
          battery · payload
        </text>
        <text x={PX} y={290} className="note">
          · charger
        </text>
      </g>

      <g data-note-a="">
        <text x={PX} y={326} className="note note-mute">
          exception report
        </text>
        <text x={PX} y={340} className="note">
          stops 8, 10 late
        </text>
        {/* scale bar: one block */}
        <path d={`M${PX} 368H${PX + DX}M${PX} 364V372M${PX + DX} 364V372`} className="ink-thin" />
        <text x={PX + DX + 8} y={371} className="note note-mute">
          1 block
        </text>
      </g>
    </svg>
  );
}
