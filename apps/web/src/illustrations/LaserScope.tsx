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

/* Screen */
const SX0 = 24;
const SX1 = 472;
const SY0 = 36;
const SY1 = 316;
const DIV_X = (SX1 - SX0) / 10;
const DIV_Y = (SY1 - SY0) / 8;

/* Traces */
const TX0 = SX0 + 10;
const TX1 = SX1 - 10;
const RAW_Y = 108;
const FIL_Y = 196;
const AMP = 26;
const PWM_HI = 258;
const PWM_LO = 284;
const C0 = 3; // cycles across the screen at the start of the sweep
const C1 = 18; // and at the end: f1 = 6 f0
const env = (u: number) => 0.6 + 0.4 * Math.sin(Math.PI * u);

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const chirp = (u: number) => Math.sin(2 * Math.PI * (C0 * u + ((C1 - C0) * u * u) / 2));
const uOf = (x: number) => (x - TX0) / (TX1 - TX0);

const rawD = (() => {
  const rand = rng(11);
  let d = "";
  let drift = 0;
  for (let x = TX0; x <= TX1; x += 1) {
    const u = uOf(x);
    drift = drift * 0.96 + (rand() - 0.5) * 0.12;
    const noise = (rand() + rand() + rand() - 1.5) * 0.36 + drift;
    const y = RAW_Y - AMP * (env(u) * chirp(u) + noise);
    d += `${d ? "L" : "M"}${x} ${y.toFixed(2)}`;
  }
  return d;
})();

const filD = (() => {
  let d = "";
  for (let x = TX0; x <= TX1; x += 0.75) {
    const u = uOf(x);
    d += `${d ? "L" : "M"}${x.toFixed(2)} ${(FIL_Y - AMP * env(u) * chirp(u)).toFixed(2)}`;
  }
  return d;
})();

const envD = (() => {
  let up = "";
  let dn = "";
  for (let x = TX0; x <= TX1; x += 4) {
    const e = AMP * env(uOf(x));
    up += `${up ? "L" : "M"}${x} ${(FIL_Y - e).toFixed(2)}`;
    dn += `${dn ? "L" : "M"}${x} ${(FIL_Y + e).toFixed(2)}`;
  }
  return up + dn;
})();

const pwmD = (() => {
  const period = 22;
  const duty = 0.36;
  let d = `M${TX0} ${PWM_LO}`;
  for (let x = TX0 + 6; x < TX1; x += period) {
    const xf = Math.min(TX1, x + period * duty);
    d += `L${x} ${PWM_LO}L${x} ${PWM_HI}L${xf} ${PWM_HI}L${xf} ${PWM_LO}`;
  }
  return `${d}L${TX1} ${PWM_LO}`;
})();

const gratD = (() => {
  let d = "";
  for (let i = 1; i < 10; i++) d += `M${SX0 + i * DIV_X} ${SY0}L${SX0 + i * DIV_X} ${SY1}`;
  for (let j = 1; j < 8; j++) d += `M${SX0} ${SY0 + j * DIV_Y}L${SX1} ${SY0 + j * DIV_Y}`;
  return d;
})();

/** Minor ticks on the centre axes, like a scope graticule. */
const ticksD = (() => {
  const cx = (SX0 + SX1) / 2;
  const cy = (SY0 + SY1) / 2;
  let d = "";
  for (let x = SX0; x <= SX1; x += DIV_X / 5) d += `M${x} ${cy - 2}L${x} ${cy + 2}`;
  for (let y = SY0; y <= SY1; y += DIV_Y / 5) d += `M${cx - 2} ${y}L${cx + 2} ${y}`;
  return d;
})();

/* Panel controls */
const KX = 506;
const LX = 524;
const knobTicks = (() => {
  let d = "";
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.25 - (i / 6) * 1.5);
    d += `M${(KX + Math.cos(a) * 10).toFixed(2)} ${(128 - Math.sin(a) * 10).toFixed(2)}L${(KX + Math.cos(a) * 12.5).toFixed(2)} ${(128 - Math.sin(a) * 12.5).toFixed(2)}`;
  }
  return d;
})();

const STATIC_U = 0.62;

function Channel({ n, y, label, hot }: { n: number; y: number; label: string; hot?: boolean }) {
  return (
    <g className="ls-label">
      <circle className="ink-thin fill-paper" cx={TX0 + 5} cy={y} r={5.5} />
      <text className="note" x={TX0 + 5} y={y + 0.5} textAnchor="middle" dominantBaseline="central">
        {n}
      </text>
      <text
        className={`note ${hot ? "note-hot" : ""}`}
        x={TX0 + 15}
        y={y + 0.5}
        dominantBaseline="central"
      >
        {label}
      </text>
    </g>
  );
}

export function LaserScope() {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const q = gsap.utils.selector(el);
      const cursor = el.querySelector<SVGGElement>(".ls-cursor");
      const dot = el.querySelector<SVGCircleElement>(".ls-dot");
      const read = el.querySelector<SVGTextElement>(".ls-read");
      if (!cursor || !dot || !read) return;

      let ready = false;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: "top 75%", once: true },
        onComplete: () => {
          ready = true;
        },
      });
      tl.add(draw(q(".ls-frame"), { duration: 0.7 }), 0)
        .add(reveal(q(".ls-grat"), { duration: 0.8 }), 0.1)
        .add(draw(q(".ls-raw"), { duration: 0.9, ease: "power2.inOut" }), 0.4)
        .add(draw(q(".ls-fil"), { duration: 0.9, ease: "power2.inOut" }), 0.8)
        .add(draw(q(".ls-pwm"), { duration: 0.7, ease: "power2.inOut" }), 1.1)
        .add(draw(q(".ls-ctl"), { duration: 0.5, stagger: 0.04 }), 0.9)
        .add(reveal(q(".ls-label"), { duration: 0.6, stagger: 0.03 }), 1.4)
        .add(reveal([cursor], { duration: 0.6 }), 1.6);

      // Scan cursor: slow, eased back-and-forth sweep across the screen.
      const HALF = 9; // seconds per pass
      let t = (Math.acos(1 - 2 * STATIC_U) / Math.PI) * HALF; // start where the static frame shows it
      const place = (u: number) => {
        const x = TX0 + u * (TX1 - TX0);
        cursor.setAttribute(
          "transform",
          `translate(${(x - (TX0 + STATIC_U * (TX1 - TX0))).toFixed(2)} 0)`,
        );
        dot.setAttribute("cy", (FIL_Y - AMP * env(u) * chirp(u)).toFixed(2));
        read.textContent = `${(1 + 5 * u).toFixed(1)} f0`;
        read.setAttribute("text-anchor", u > 0.8 ? "end" : "start");
        read.setAttribute("x", u > 0.8 ? "-5" : "5");
      };
      return loopWhileVisible(el, (_t, dt) => {
        if (!ready) return;
        t += dt;
        place((1 - Math.cos((t / HALF) * Math.PI)) / 2);
      });
    },
    { scope: ref },
  );

  const cx0 = TX0 + STATIC_U * (TX1 - TX0);

  return (
    <svg
      ref={ref}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Signal-acquisition panel drawn as an oscilloscope: a raw quantum cascade laser signal during a frequency sweep, the same signal after the sweep filter, and the PWM drive beneath, with start and stop, frequency, stop criteria and sweep filter controls."
    >
      {/* Bezel and screen */}
      <rect className="ink-thin ls-frame" x={10} y={22} width={620} height={354} rx={6} />
      <rect className="ink ls-frame" x={SX0} y={SY0} width={SX1 - SX0} height={SY1 - SY0} />
      <path className="ink-thin ink-mute ls-grat" d={gratD} />
      <path className="ink-thin ls-grat" d={ticksD} />

      {/* Traces */}
      <path className="ink-thin ls-raw" d={rawD} />
      <path className="ink-dash ls-fil" d={envD} />
      <path className="hot ls-fil" d={filD} />
      <path className="ink ls-pwm" d={pwmD} />

      <Channel n={1} y={SY0 + 16} label="QCL signal, raw" />
      <Channel n={2} y={SY0 + DIV_Y * 3 + 16} label="After sweep filter" hot />
      <Channel n={3} y={SY0 + DIV_Y * 6 + 6} label="PWM" />

      {/* Scan cursor */}
      <g className="ls-cursor">
        <line className="ink-thin" x1={cx0} y1={SY0} x2={cx0} y2={SY1} />
        <circle
          className="fill-hot ls-dot"
          cx={cx0}
          cy={FIL_Y - AMP * env(STATIC_U) * chirp(STATIC_U)}
          r={2.2}
        />
        <g transform={`translate(${cx0} ${SY1 - 8})`}>
          <text className="note ls-read" x={5} y={0} style={{ textTransform: "none" }}>
            {`${(1 + 5 * STATIC_U).toFixed(1)} f0`}
          </text>
        </g>
      </g>

      {/* Sweep axis */}
      <path
        className="ink-thin ls-frame"
        d={`M${TX0} ${SY1 + 18}L${TX1} ${SY1 + 18}M${TX1 - 6} ${SY1 + 15}L${TX1} ${SY1 + 18}L${TX1 - 6} ${SY1 + 21}M${TX0} ${SY1 + 14}L${TX0} ${SY1 + 22}`}
      />
      <text
        className="note ls-label"
        x={TX0}
        y={SY1 + 34}
        textAnchor="start"
        style={{ textTransform: "none" }}
      >
        f0
      </text>
      <text
        className="note ls-label"
        x={TX1}
        y={SY1 + 34}
        textAnchor="end"
        style={{ textTransform: "none" }}
      >
        f1 = 6 f0
      </text>
      <text className="note ls-label" x={(TX0 + TX1) / 2} y={SY1 + 34} textAnchor="middle">
        Frequency sweep
      </text>
      <text className="note note-mute ls-label" x={TX0} y={SY1 + 50}>
        Schematic, relative units
      </text>

      {/* Controls */}
      <line className="ink-thin ls-frame" x1={486} y1={SY0} x2={486} y2={SY1} />
      <g>
        <circle className="ink ls-ctl" cx={KX} cy={66} r={9} />
        <rect className="ink-thin ls-ctl" x={KX - 3} y={63} width={6} height={6} />
        <text className="note ls-label" x={LX} y={66} dominantBaseline="central">
          Start / Stop
        </text>
      </g>
      <g>
        <circle className="ink ls-ctl" cx={KX} cy={128} r={8} />
        <path className="ink-thin ls-ctl" d={knobTicks} />
        <path className="ink ls-ctl" d={`M${KX} 128L${KX + 4.5} 121.5`} />
        <text className="note ls-label" x={LX} y={128} dominantBaseline="central">
          Frequency
        </text>
      </g>
      <g>
        <rect className="ink ls-ctl" x={KX - 11} y={183} width={22} height={14} rx={1} />
        <path className="ink-thin ls-ctl" d={`M${KX - 6} 186.5L${KX - 6} 193.5`} />
        <text className="note ls-label" x={LX} y={190} dominantBaseline="central">
          Stop criteria
        </text>
      </g>
      <g>
        <rect className="ink ls-ctl" x={KX - 12} y={246} width={24} height={12} rx={6} />
        <circle className="fill-ink ls-label" cx={KX + 6} cy={252} r={3.5} />
        <text className="note ls-label" x={LX} y={252} dominantBaseline="central">
          Sweep filter: on
        </text>
      </g>
    </svg>
  );
}
