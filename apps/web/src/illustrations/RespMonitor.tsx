import { useRef } from "react";
import {
  develop,
  drawIn,
  gsap,
  loopWhileVisible,
  prefersReducedMotion,
  useGSAP,
} from "../lib/motion";

/* ---- Schematic waveforms, phase in [0, 1) ---- */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const frac = (x: number) => x - Math.floor(x);
const BREATH = 4.2; // s
const BEAT = 0.86; // s

/** Capnogram: baseline on inspiration, sharp upstroke, sloped alveolar plateau, sharp fall. */
function capno(t: number) {
  const p = frac(t / BREATH);
  if (p < 0.4) return 0;
  const rise = smooth(0.4, 0.47, p);
  const plateau = 0.86 + 0.14 * smooth(0.47, 0.94, p);
  const fall = 1 - smooth(0.94, 0.985, p);
  return rise * plateau * fall;
}
/** Expired O2 mirrors CO2. */
const oxygen = (t: number) => 1 - 0.8 * capno(t);
/** PPG: systolic peak and dicrotic wave, with a slight respiratory baseline swing. */
function ppg(t: number) {
  const p = frac(t / BEAT);
  const g = (c: number, w: number) => Math.exp(-(((p - c) / w) ** 2));
  return (
    0.12 + 0.75 * g(0.18, 0.08) + 0.28 * g(0.46, 0.09) + 0.08 * Math.sin((2 * Math.PI * t) / BREATH)
  );
}
/** Airway pressure: small negative on inspiration, positive on expiration. */
function airway(t: number) {
  const p = frac(t / BREATH);
  if (p < 0.4) return 0.5 - 0.32 * Math.sin((Math.PI * p) / 0.4);
  return 0.5 + 0.42 * Math.sin((Math.PI * (p - 0.4)) / 0.6) ** 1.4;
}

const TX0 = 384;
const TX1 = 612;
const WINDOW = 7; // seconds on screen
const ROWS = [
  { label: "CO₂", f: capno, y: 104 },
  { label: "O₂", f: oxygen, y: 176 },
  { label: "PPG", f: ppg, y: 248 },
  { label: "Airway pressure", f: airway, y: 320 },
];
const AMP = 38;
const N = 150;

/** Trace path at time t: newest sample at the right edge. */
function tracePath(f: (t: number) => number, y: number, t: number) {
  let d = "";
  for (let i = 0; i <= N; i++) {
    const x = TX0 + ((TX1 - TX0) * i) / N;
    const ts = t - WINDOW * (1 - i / N);
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${(y - AMP * f(ts)).toFixed(1)}`;
  }
  return d;
}

/* ---- Device geometry ---- */
const BODY = { x: 70, y: 120, w: 230, h: 170, r: 28 };
const AIR_Y = 204;
const ANT = { x: 286, y: 236 };
const ARCS = [10, 20, 30, 40];
const ARC_X = 304;
const arcD = (r: number) => {
  const a = (48 * Math.PI) / 180;
  const x0 = ARC_X + r * Math.cos(-a);
  const y0 = ANT.y + r * Math.sin(-a);
  const x1 = ARC_X + r * Math.cos(a);
  const y1 = ANT.y + r * Math.sin(a);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

const SENSORS = [
  { n: 1, name: "CO₂", bus: "I²C", at: [125, 152], label: [125, 70] },
  { n: 2, name: "O₂", bus: "UART", at: [186, 156], label: [186, 96], left: true },
  { n: 3, name: "SpO₂ / PPG", bus: "I²C", at: [250, 144], label: [250, 70] },
  { n: 4, name: "Pressure", bus: "analog / SPI", at: [119, 250], label: [119, 334] },
] as const;

export function RespMonitor() {
  const svgRef = useRef<SVGSVGElement>(null);
  const traceRefs = useRef<(SVGPathElement | null)[]>([]);
  const arcRefs = useRef<(SVGPathElement | null)[]>([]);

  useGSAP(
    () => {
      const svg = svgRef.current;
      if (!svg) return;
      const q = gsap.utils.selector(svg);
      const paint = (t: number) => {
        ROWS.forEach((r, i) => {
          traceRefs.current[i]?.setAttribute("d", tracePath(r.f, r.y, t));
        });
      };
      paint(0);
      if (prefersReducedMotion()) return;

      const tl = gsap.timeline({
        scrollTrigger: { trigger: svg, start: "top 75%", once: true },
      });
      tl.add(drawIn(q(".rm-body"), { duration: 1, stagger: 0.08 }), 0);
      tl.add(drawIn(q(".rm-part"), { duration: 0.6, stagger: 0.04 }), 0.5);
      tl.add(drawIn(q(".rm-axis"), { duration: 0.6, stagger: 0.05 }), 0.4);
      tl.add(drawIn(q(".rm-lead"), { duration: 0.45, stagger: 0.06 }), 1.0);
      tl.add(develop(q(".rm-note"), { duration: 0.6, stagger: 0.04 }), 1.2);
      tl.add(develop(q(".rm-trace"), { duration: 0.8, stagger: 0.1 }), 1.0);
      tl.add(develop(q(".rm-arcs"), { duration: 0.6 }), 1.4);

      // Idle: traces scroll like a monitor; the Bluetooth arcs breathe outward.
      let clock = 0;
      const stop = loopWhileVisible(svg, (_t, dt) => {
        clock += dt;
        paint(clock);
        arcRefs.current.forEach((el, i) => {
          if (!el) return;
          const w = 0.5 + 0.5 * Math.sin(((clock - i * 0.45) * 2 * Math.PI) / 3.2);
          el.style.opacity = (0.25 + 0.75 * w * w).toFixed(3);
        });
      });
      return stop;
    },
    { scope: svgRef },
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Handheld respiratory monitor with CO2, O2, SpO2 and pressure sensors on one board, streaming over Bluetooth, beside four schematic live traces."
    >
      {/* Device: depth outline behind the face, then the face */}
      <rect
        x={BODY.x + 7}
        y={BODY.y + 7}
        width={BODY.w}
        height={BODY.h}
        rx={BODY.r}
        className="ink-thin fill-paper rm-body"
      />
      <rect
        x={BODY.x}
        y={BODY.y}
        width={BODY.w}
        height={BODY.h}
        rx={BODY.r}
        className="ink fill-paper rm-body"
      />
      {/* Mouthpiece and tube */}
      <path
        d={`M${BODY.x} ${AIR_Y - 11}L34 ${AIR_Y - 11}L22 ${AIR_Y - 17}L10 ${AIR_Y - 17}L10 ${AIR_Y + 17}L22 ${AIR_Y + 17}L34 ${AIR_Y + 11}L${BODY.x} ${AIR_Y + 11}`}
        className="ink fill-paper rm-body"
      />
      <path d={`M34 ${AIR_Y - 11}L34 ${AIR_Y + 11}`} className="ink-thin rm-part" />
      <path d={`M2 ${AIR_Y}L${BODY.x + 82} ${AIR_Y}`} className="ink-center rm-part" />
      {/* Internal board and air path */}
      <rect x={88} y={138} width={194} height={134} rx={6} className="ink-dash rm-part" />
      <path
        d={`M${BODY.x} ${AIR_Y - 6}L150 ${AIR_Y - 6}L150 ${AIR_Y + 6}L${BODY.x} ${AIR_Y + 6}`}
        className="ink-dash rm-part"
      />
      {/* CO2: NDIR cell with lamp and detector */}
      <rect x={100} y={152} width={50} height={26} rx={3} className="ink-thin rm-part" />
      <circle cx={107} cy={165} r={3} className="ink-thin rm-part" />
      <rect x={140} y={161} width={6} height={8} className="ink-thin rm-part" />
      {/* O2: round cell */}
      <circle cx={186} cy={170} r={14} className="ink-thin rm-part" />
      <circle cx={186} cy={170} r={5} className="ink-thin rm-part" />
      {/* SpO2 / PPG: window in the top face and the optical chip */}
      <path d="M234 120L266 120" className="ink rm-part" />
      <rect x={238} y={144} width={24} height={16} rx={2} className="ink-thin rm-part" />
      <circle cx={245} cy={152} r={2.4} className="ink-thin rm-part" />
      <circle cx={255} cy={152} r={2.4} className="ink-thin rm-part" />
      {/* Pressure: sensor with a tap to the air path */}
      <rect x={108} y={228} width={22} height={22} rx={2} className="ink-thin rm-part" />
      <path d={`M119 228L119 ${AIR_Y + 6}`} className="ink-thin rm-part" />
      {/* MCU with BLE radio and antenna */}
      <rect x={196} y={214} width={70} height={44} rx={3} className="ink-thin rm-part" />
      <path
        d={`M266 ${ANT.y - 12}L272 ${ANT.y - 12}L272 ${ANT.y - 6}L278 ${ANT.y - 6}L278 ${ANT.y}L272 ${ANT.y}L272 ${ANT.y + 6}L278 ${ANT.y + 6}L278 ${ANT.y + 12}L266 ${ANT.y + 12}`}
        className="ink-thin rm-part"
      />
      <text x={231} y={240} textAnchor="middle" className="note note-mute rm-note">
        MCU · BLE
      </text>
      {/* Bluetooth arcs: the one live element */}
      <g className="rm-arcs">
        {ARCS.map((r, i) => (
          <path
            key={r}
            ref={(el) => {
              arcRefs.current[i] = el;
            }}
            d={arcD(r)}
            className="hot"
          />
        ))}
      </g>
      <text x={ARC_X + 54} y={ANT.y + 3} className="note rm-note">
        BLE
      </text>

      {/* Sensor callouts */}
      {SENSORS.map((s) => {
        const ly = s.label[1];
        return (
          <g key={s.n}>
            <path d={`M${s.at[0]} ${s.at[1]}L${s.at[0]} ${ly}`} className="ink-thin rm-lead" />
            <g className="rm-note">
              <circle cx={s.at[0]} cy={s.at[1]} r={1.4} className="fill-ink" />
              <circle cx={s.label[0]} cy={ly} r={6.5} className="ink-thin fill-paper" />
              <text x={s.label[0]} y={ly + 3} textAnchor="middle" className="note">
                {s.n}
              </text>
              <text
                x={"left" in s ? s.label[0] - 11 : s.label[0] + 11}
                y={ly + 3}
                textAnchor={"left" in s ? "end" : "start"}
                className="note"
              >
                {s.name}
                <tspan className="note-mute"> · {s.bus}</tspan>
              </text>
            </g>
          </g>
        );
      })}

      {/* Live traces */}
      {ROWS.map((r, i) => (
        <g key={r.label}>
          <path d={`M${TX0} ${r.y}L${TX1} ${r.y}`} className="ink-thin ink-mute rm-axis" />
          <path
            d={`M${TX0} ${r.y}L${TX0} ${r.y - AMP - 4}`}
            className="ink-thin ink-mute rm-axis"
          />
          <text x={TX0 + 4} y={r.y - AMP - 8} className="note rm-note">
            {r.label}
          </text>
          <path
            ref={(el) => {
              traceRefs.current[i] = el;
            }}
            className="ink rm-trace"
          />
        </g>
      ))}
      <g className="rm-note">
        <path
          d={`M${TX1 - (TX1 - TX0) / WINDOW} 348L${TX1} 348M${TX1 - (TX1 - TX0) / WINDOW} 345L${TX1 - (TX1 - TX0) / WINDOW} 351M${TX1} 345L${TX1} 351`}
          className="ink-thin"
        />
        <text x={TX1} y={364} textAnchor="end" className="note note-mute">
          1 <tspan style={{ textTransform: "none" }}>s</tspan>
        </text>
        <text x={TX0} y={364} className="note note-mute">
          Schematic
        </text>
      </g>
    </svg>
  );
}
