import { useRef } from "react";
import {
  develop,
  drawIn,
  gsap,
  loopWhileVisible,
  prefersReducedMotion,
  useGSAP,
} from "../lib/motion";

/* ---- Arterial pulse: one beat as a function of phase 0..1 (0 = foot of the upstroke) ---- */
const PEAK = 0.12;
const NOTCH = 0.3;
const DICROTIC = 0.38;
const half = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
const K = 3.2;
const TAIL_END = Math.exp(-K * (1 - DICROTIC));

function beat(ph: number) {
  if (ph < PEAK) return half(ph / PEAK); // fast systolic upstroke
  if (ph < NOTCH) return 1 - 0.47 * half((ph - PEAK) / (NOTCH - PEAK)); // fall to the notch
  if (ph < DICROTIC) return 0.53 + 0.07 * half((ph - NOTCH) / (DICROTIC - NOTCH)); // dicrotic wave
  return (0.6 * (Math.exp(-K * (ph - DICROTIC)) - TAIL_END)) / (1 - TAIL_END); // diastolic decay
}

/* ---- Monitor geometry (viewBox units) ---- */
const X0 = 336;
const X1 = 620;
const PERIOD = 118;
const FIRST = X0 + 16; // foot of beat 0
const Y_BASE = 176;
const AMP = 92;
const GAP = 16; // the erase gap ahead of the sweep
const SPEED = PERIOD / 1.05; // one beat every 1.05 s
const MARK = 1; // the annotated beat

const beatAt = (x: number) => Math.floor((x - FIRST) / PERIOD);
const xOf = (k: number, ph: number) => FIRST + (k + ph) * PERIOD;
const yOf = (v: number) => Y_BASE - v * AMP;

/** Small beat-to-beat variation, seeded per sweep, so each pass redraws a slightly different trace. */
function sweepParams(seed: number) {
  const r = (n: number) => {
    const s = Math.sin(seed * 91.7 + n * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };
  return { amps: [0, 1, 2, 3, 4].map((n) => 0.95 + r(n) * 0.08), drift: (r(9) - 0.5) * 3 };
}
type Sweep = ReturnType<typeof sweepParams>;

function trace(sw: Sweep, from: number, to: number) {
  let d = "";
  for (let x = from; x <= to; x += 1.5) {
    const k = beatAt(x);
    const ph = (x - FIRST) / PERIOD - k;
    const amp = sw.amps[(k + 1 + 5) % 5] as number;
    const y = yOf(beat(ph) * amp) + sw.drift * Math.sin((x - X0) / 90);
    d += `${d ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/* ---- Trend strip: two slow lines, illustrative only ---- */
const TX0 = 368;
const TX1 = 620;
function trend(base: number, amp: number, t: number, seed: number) {
  let d = "";
  for (let x = TX0; x <= TX1; x += 4) {
    const u = x * 0.02 + t * 0.12;
    const y =
      base +
      amp * (Math.sin(u + seed) * 0.6 + Math.sin(u * 0.43 + seed * 2.1) * 0.9) +
      Math.sin(u * 1.7 + seed) * 0.6;
    d += `${d ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return d;
}

const STATIC = sweepParams(1);
const FULL = trace(STATIC, X0, X1);
const SYS_BASE = 262;
const DIA_BASE = 300;

/* ---- The left wrist, palm up, cut by break lines; radial artery on the thumb side (left) ---- */
const ARM_L = "M117 360C120 320 126 262 131 218C130 204 126 188 125 170C124 158 125 148 126 140";
const ARM_R = "M234 360C231 320 224 262 219 218C220 204 222 188 222 170C222 158 221 148 220 140";
const BREAK_TOP = "M116 141L160 139L164 131L170 149L174 139L229 138";
const BREAK_BOT = "M105 361L162 361L166 353L172 371L176 361L245 360";
const CREASES = "M142 207C160 212 186 212 206 206";
const BAND_TOP = "M128 224C153 231 197 231 222 224";
const BAND_BOT = "M126 249C153 256 197 256 224 249";
const BAND_FILL = `${BAND_TOP}C228 232 229 242 224 249C197 256 153 256 126 249C121 242 122 232 128 224Z`;
const BAND_ENDS = "M128 224C122 232 121 242 126 249M222 224C228 232 229 242 224 249";
const ARTERY = "M150 360C146 320 143 280 142 237C141 212 143 194 147 176";
const FIBRE = "M170 233.5H151A9 9 0 1 0 151 241.5H170";
const LOOP_C = [143.5, 237.5] as const;

function Callout({
  n,
  x,
  y,
  to,
  label,
  left,
}: {
  n: number;
  x: number;
  y: number;
  to: [number, number];
  label: string;
  left?: boolean;
}) {
  const dx = to[0] - x;
  const dy = to[1] - y;
  const l = Math.hypot(dx, dy);
  return (
    <g data-note="">
      <path d={`M${x + (dx / l) * 7} ${y + (dy / l) * 7}L${to[0]} ${to[1]}`} className="ink-thin" />
      <circle cx={to[0]} cy={to[1]} r={1.4} className="fill-ink" />
      <circle cx={x} cy={y} r={7} className="ink-thin" />
      <text x={x} y={y + 3} textAnchor="middle" className="note">
        {n}
      </text>
      <text
        x={left ? x - 12 : x + 12}
        y={y + 3}
        textAnchor={left ? "end" : undefined}
        className="note"
      >
        {label}
      </text>
    </g>
  );
}

export function PulseWave() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = root.current;
      if (!svg || prefersReducedMotion()) return;
      const q = gsap.utils.selector(svg);
      const fresh = svg.querySelector<SVGPathElement>("[data-new]");
      const old = svg.querySelector<SVGPathElement>("[data-old]");
      const head = svg.querySelector<SVGCircleElement>("[data-head]");
      const sys = svg.querySelector<SVGPathElement>("[data-sys]");
      const dia = svg.querySelector<SVGPathElement>("[data-dia]");
      const loopG = svg.querySelector<SVGGElement>("[data-loop]");
      if (!fresh || !old || !head || !sys || !dia || !loopG) return;

      fresh.setAttribute("d", "");
      old.setAttribute("d", "");
      gsap.set(head, { opacity: 0 });

      let stop = () => {};
      const tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: "top 75%", once: true } });
      tl.add(drawIn(q("[data-arm]"), { duration: 1 }))
        .add(develop(q("[data-hidden]"), { duration: 0.8 }), 0.4)
        .add(drawIn(q("[data-band]"), { duration: 0.7 }), 0.5)
        .add(drawIn(q("[data-fibre]"), { duration: 0.8 }), 0.9)
        .add(drawIn(q("[data-axis]"), { duration: 0.7 }), 0.3)
        .add(develop(q("[data-trend]"), { duration: 0.8 }), 0.8)
        .add(develop(q("[data-note]"), { duration: 0.7, stagger: 0.05 }), 1.1)
        .call(
          () => {
            gsap.to(head, { opacity: 1, duration: 0.4 });
            let t0 = -1;
            let sweep = 0;
            let cur = sweepParams(2);
            let prev: Sweep | null = null;
            stop = loopWhileVisible(svg, (t) => {
              if (t0 < 0) t0 = t;
              const run = (t - t0) * SPEED;
              const n = Math.floor(run / (X1 - X0));
              if (n !== sweep) {
                sweep = n;
                prev = cur;
                cur = sweepParams(n + 2);
              }
              const cx = X0 + (run % (X1 - X0));
              fresh.setAttribute("d", trace(cur, X0, cx));
              old.setAttribute("d", prev && cx + GAP < X1 ? trace(prev, cx + GAP, X1) : "");
              const k = beatAt(cx);
              const ph = (cx - FIRST) / PERIOD - k;
              const amp = cur.amps[(k + 6) % 5] as number;
              const hy = yOf(beat(ph) * amp) + cur.drift * Math.sin((cx - X0) / 90);
              head.setAttribute("cx", cx.toFixed(1));
              head.setAttribute("cy", hy.toFixed(1));
              // the fibre loop flexes a little with the pressure under it
              const s = 1 + 0.07 * beat(ph);
              loopG.setAttribute(
                "transform",
                `translate(${LOOP_C[0]} ${LOOP_C[1]}) scale(${s.toFixed(3)}) translate(${-LOOP_C[0]} ${-LOOP_C[1]})`,
              );
              const tt = t - t0;
              sys.setAttribute("d", trend(SYS_BASE, 6, tt, 0.4));
              dia.setAttribute("d", trend(DIA_BASE, 5, tt, 1.9));
            });
          },
          [],
          1.6,
        );

      return () => stop();
    },
    { scope: root },
  );

  const peak: [number, number] = [xOf(MARK, PEAK), yOf(beat(PEAK) * (STATIC.amps[2] as number))];
  const notch: [number, number] = [xOf(MARK, NOTCH), yOf(beat(NOTCH) * (STATIC.amps[2] as number))];
  const trough: [number, number] = [xOf(MARK + 1, 0), yOf(0)];

  return (
    <svg
      ref={root}
      viewBox="0 0 640 400"
      role="img"
      aria-label="A wrist with a band carrying an optical fibre loop over the radial artery, and the arterial pulse waveform it reads, with the systolic peak, dicrotic notch and diastolic trough marked. Below, illustrative systolic and diastolic trend lines."
    >
      {/* ---- wrist ---- */}
      <path d={ARM_L} className="ink" data-arm="" />
      <path d={ARM_R} className="ink" data-arm="" />
      <path d={BREAK_TOP} className="ink-thin" data-arm="" />
      <path d={BREAK_BOT} className="ink-thin" data-arm="" />
      <g className="ink-mute">
        <path d={CREASES} className="ink-thin" data-arm="" />
      </g>
      <path d={BAND_FILL} className="fill-paper" stroke="none" />
      <path d={BAND_TOP} className="ink" data-band="" />
      <path d={BAND_BOT} className="ink" data-band="" />
      <path d={BAND_ENDS} className="ink-thin" data-band="" />
      <path d={ARTERY} className="ink-dash" data-hidden="" />
      <rect x={170} y={229} width={28} height={17} rx={2} className="ink fill-paper" data-band="" />
      <g data-loop="">
        <path d={FIBRE} className="hot" data-fibre="" />
      </g>

      <g data-note="">
        <path d="M198 233H244" className="ink-thin" />
        <text x={248} y={236} className="note">
          light in
        </text>
        <path d="M198 242H236L244 250" className="ink-thin" />
        <text x={248} y={253} className="note">
          light out
        </text>
      </g>
      <Callout n={1} x={92} y={200} to={[138, 232]} label="fibre loop" left />
      <Callout n={2} x={100} y={310} to={[144, 310]} label="radial artery" left />
      <Callout n={3} x={256} y={290} to={[190, 246]} label="module" />

      {/* ---- pulse waveform ---- */}
      <g className="ink-mute">
        <path
          d={`M${X0} ${Y_BASE + 6}H${X1}M${X0} 46V${Y_BASE + 6}`}
          className="ink-thin"
          data-axis=""
        />
      </g>
      <text x={X0} y={36} className="note note-mute" data-note="">
        pulse wave · wrist
      </text>
      <path d={FULL} className="ink" data-new="" />
      <path d="" className="ink" data-old="" />
      <circle cx={X1} cy={Y_BASE} r={2} className="fill-ink" data-head="" />

      <g data-note="">
        <path
          d={`M${peak[0] - 3} ${peak[1] - 3}L${peak[0] - 9} ${peak[1] - 9}H${peak[0] - 14}`}
          className="ink-thin"
        />
        <text x={peak[0] - 17} y={peak[1] - 6} textAnchor="end" className="note">
          systolic peak
        </text>
        <path
          d={`M${notch[0] + 2} ${notch[1] - 5}V${peak[1] - 18}H${notch[0] + 8}`}
          className="ink-thin"
        />
        <text x={notch[0] + 11} y={peak[1] - 15} className="note">
          dicrotic notch
        </text>
        <path
          d={`M${trough[0]} ${trough[1] + 4}V${trough[1] + 16}H${trough[0] - 8}`}
          className="ink-thin"
        />
        <text x={trough[0] - 11} y={trough[1] + 19} textAnchor="end" className="note">
          diastolic trough
        </text>
        {/* dimension: one beat, foot to foot */}
        <path
          d={`M${xOf(MARK, 0)} ${Y_BASE + 31}H${trough[0]}M${xOf(MARK, 0)} ${Y_BASE + 27}V${Y_BASE + 35}M${trough[0]} ${Y_BASE + 27}V${Y_BASE + 35}`}
          className="ink-thin"
        />
        <text
          x={(xOf(MARK, 0) + trough[0]) / 2}
          y={Y_BASE + 46}
          textAnchor="middle"
          className="note note-mute"
        >
          1 beat
        </text>
      </g>

      {/* ---- trend strip ---- */}
      <text x={X0} y={236} className="note note-mute" data-note="">
        trend · illustrative
      </text>
      <g className="ink-mute">
        <path d={`M${X0} 244H${X1}M${X0} 318H${X1}`} className="ink-thin" data-axis="" />
      </g>
      <g data-trend="">
        <text x={X0} y={SYS_BASE + 3} className="note">
          sys
        </text>
        <text x={X0} y={DIA_BASE + 3} className="note">
          dia
        </text>
        <path d={trend(SYS_BASE, 6, 0, 0.4)} className="ink-thin" data-sys="" />
        <path d={trend(DIA_BASE, 5, 0, 1.9)} className="ink-thin" data-dia="" />
      </g>

      <text x={X1} y={390} textAnchor="end" className="note note-mute" data-note="">
        fibre signal → filtering → features → model → sys / dia trend
      </text>
    </svg>
  );
}
