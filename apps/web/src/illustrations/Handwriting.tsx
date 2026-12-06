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

/*
 * A small single-stroke hand, drawn for exactly the letters used here.
 * Glyph units: baseline y = 0, x-height y = -10, ascender y = -19, descender y = +8.
 * Every glyph is one or more strokes in writing order; paths use absolute M / C / L only,
 * so they can be transformed point by point.
 */
type Glyph = { w: number; strokes: string[] };
const GLYPHS: Record<string, Glyph> = {
  a: {
    w: 8.6,
    strokes: [
      "M6.3 -8.2C5.2 -10.4 1.4 -10.6 0.5 -6.2C-0.1 -2.6 1.8 -0.1 3.6 -0.5C5.3 -0.9 6.1 -4.2 6.6 -9.8C6.3 -6 6.1 -2.4 6.8 -0.8C7.2 0 7.9 -0.1 8.6 -0.9",
    ],
  },
  c: {
    w: 7.4,
    strokes: [
      "M6.4 -8.4C5.6 -10.2 2.4 -10.6 1 -7.6C-0.3 -4.8 0.6 -0.9 3.4 -0.3C5 0 6.3 -0.8 7.2 -1.9",
    ],
  },
  e: {
    w: 7.6,
    strokes: [
      "M0.8 -4.6C3 -4.6 6.2 -5.4 6.3 -7.8C6.4 -10 3 -10.6 1.4 -8C-0.2 -5.4 0.4 -1.2 3.4 -0.3C5 0.1 6.4 -0.7 7.4 -1.8",
    ],
  },
  h: {
    w: 8.4,
    strokes: [
      "M1.4 -19C1.2 -13 1 -6 0.7 0C1.3 -5 2.8 -9.6 5 -9.7C7 -9.8 7 -6.4 6.9 -3.6C6.8 -1.4 7.2 -0.1 8.4 -0.7",
    ],
  },
  k: {
    w: 7.6,
    strokes: [
      "M1.4 -19C1.2 -13 1 -6 0.8 0",
      "M6.4 -9.8C4.8 -8.2 3 -6.6 1.1 -5.4C3.2 -5 5 -2.8 7.2 -0.4",
    ],
  },
  l: {
    w: 4.2,
    strokes: ["M1.6 -19C1.3 -13 1 -6 1.1 -2.4C1.2 -0.4 2.4 0.1 3.8 -0.8"],
  },
  n: {
    w: 8.8,
    strokes: [
      "M0.6 -9.6C0.8 -6.4 0.8 -3.2 0.6 0C1.2 -5 2.8 -9.6 5.2 -9.7C7.2 -9.8 7.2 -6.4 7.1 -3.6C7 -1.4 7.4 -0.1 8.7 -0.7",
    ],
  },
  o: {
    w: 7.8,
    strokes: [
      "M4.3 -9.9C1.4 -10 -0.2 -6.6 0.4 -3.6C0.9 -1 2.6 0 4.2 -0.2C6.4 -0.4 7.4 -3.4 7 -6.2C6.6 -8.9 5.4 -10 3.6 -9.9",
    ],
  },
  s: {
    w: 6.8,
    strokes: [
      "M6 -9C4.8 -10.4 1.6 -10.4 1.4 -8.1C1.2 -5.8 6 -5.8 6.1 -2.9C6.2 -0.4 2.2 0.4 0.2 -1.4",
    ],
  },
  t: {
    w: 6.2,
    strokes: [
      "M2.8 -16C2.5 -11 2.1 -5.6 2.2 -2.4C2.3 -0.2 3.8 0.2 5.4 -1",
      "M0 -9.9C1.8 -10.1 3.9 -10.3 6 -10.6",
    ],
  },
  u: {
    w: 8.8,
    strokes: [
      "M0.4 -9.8C0.2 -6 0.4 -1.8 2.8 -0.6C5 0.2 6.4 -4 6.6 -9.8C6.4 -6 6.4 -2.4 6.8 -0.9C7.2 0 8 -0.2 8.8 -0.8",
    ],
  },
  y: {
    w: 7.4,
    strokes: [
      "M0.4 -9.8C0.3 -6 0.8 -2 3 -1.6C5 -1.3 6.1 -5 6.4 -9.8C6.4 -4.4 6.4 1.4 5.6 5C4.9 8.2 1.6 8.8 0.5 6.4",
    ],
  },
};

const PHRASES = ["class notes", "thank you", "hello"];

/* ---- layout (viewBox units) ---- */
const MARGIN = 92; // writing starts right of the margin rule
const BASE = 258; // baseline of the written line
const RULES = [188, 258, 328];
const SCALE = 3.3; // glyph unit -> viewBox unit (x-height 33)
const SLANT = Math.tan((9 * Math.PI) / 180);
const TYPED_Y = 98;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lay out a phrase as pen strokes in viewBox space. Each glyph instance gets its own small
 * scale, rotation, offset and point jitter, and the line drifts like a pen, so no two letters match.
 */
function writePhrase(text: string, seed: number) {
  const r = rng(seed);
  const j = (a: number) => (r() - 0.5) * 2 * a;
  const strokes: string[] = [];
  const drift = j(1); // whole-line tilt
  let pen = 0; // advance in glyph units
  for (const ch of text) {
    if (ch === " ") {
      pen += 6.4 + j(0.6);
      continue;
    }
    const g = GLYPHS[ch];
    if (!g) continue;
    const sc = 1 + j(0.06);
    const sy = sc * (1 + j(0.04));
    const rot = (j(3) * Math.PI) / 180;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const dy = j(0.35) + Math.sin(pen / 9 + seed) * 0.35 + drift * (pen / 60);
    const ox = pen;
    for (const s of g.strokes) {
      const nums = s.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
      const cmds = s.match(/[MCL]/g) ?? [];
      let k = 0;
      let out = "";
      for (const c of cmds) {
        out += c;
        const pairs = c === "C" ? 3 : 1;
        for (let p = 0; p < pairs; p++) {
          const gx = (nums[k++] as number) + j(0.12);
          const gy = (nums[k++] as number) + j(0.12);
          // per-glyph scale and rotation about the glyph's baseline origin
          const x1 = (gx * cr - gy * sr) * sc;
          const y1 = (gx * sr + gy * cr) * sy;
          // slant, then place on the line
          const X = MARGIN + (ox + x1 - y1 * SLANT) * SCALE;
          const Y = BASE + (y1 + dy) * SCALE;
          out += `${X.toFixed(2)} ${Y.toFixed(2)}${p < pairs - 1 ? " " : ""}`;
        }
      }
      strokes.push(out);
    }
    pen += g.w * sc + 1.4 + j(0.4);
  }
  return strokes;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const STATIC_STROKES = writePhrase(PHRASES[0] as string, 7);

export function Handwriting() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = root.current;
      if (!svg || prefersReducedMotion()) return;
      const q = gsap.utils.selector(svg);
      const ink = svg.querySelector<SVGGElement>("[data-ink]");
      const typed = svg.querySelector<SVGTextElement>("[data-typed]");
      const caret = svg.querySelector<SVGLineElement>("[data-caret]");
      const tip = svg.querySelector<SVGCircleElement>("[data-tip]");
      const count = svg.querySelector<SVGTextElement>("[data-count]");
      const caretG = svg.querySelector<SVGGElement>("[data-caret-g]");
      if (!ink || !typed || !caret || !tip || !count || !caretG) return;

      gsap.set(q("[data-static]"), { display: "none" });
      typed.textContent = "";
      gsap.set(tip, { opacity: 0 });
      gsap.set(caret, { opacity: 0 });

      const caretAt = () => {
        const x = typed.textContent ? 60 + typed.getComputedTextLength() + 3 : 60;
        caret.setAttribute("x1", String(x));
        caret.setAttribute("x2", String(x));
      };

      let current: gsap.core.Timeline | null = null;
      let blink: gsap.core.Tween | null = null;
      let cycle = 0;

      const runPhrase = () => {
        const text = PHRASES[cycle % PHRASES.length] as string;
        const strokes = writePhrase(text, 11 + cycle * 7);
        cycle++;

        ink.replaceChildren();
        gsap.set(ink, { opacity: 1, filter: "blur(0px)" });
        const paths = strokes.map((d) => {
          const p = document.createElementNS(SVG_NS, "path");
          p.setAttribute("d", d);
          p.setAttribute("class", "ink");
          p.style.strokeWidth = "1.5";
          ink.appendChild(p);
          gsap.set(p, { drawSVG: "0%" });
          return p;
        });

        const tl = gsap.timeline({ onComplete: runPhrase });
        current = tl;

        // 1. typed, character by character
        const typing = { n: 0 };
        tl.to(typing, {
          n: text.length,
          duration: text.length * 0.07,
          ease: "none",
          onUpdate: () => {
            typed.textContent = text.slice(0, Math.round(typing.n));
            caretAt();
          },
        });
        tl.to({}, { duration: 0.35 });

        // 2. written, stroke by stroke, pen tip leading
        tl.set(tip, { opacity: 1 });
        paths.forEach((p, i) => {
          const len = p.getTotalLength();
          const at = { v: 0 };
          const start = p.getPointAtLength(0);
          tl.set(tip, { attr: { cx: start.x, cy: start.y } }, i ? "+=0.05" : undefined);
          tl.to(at, {
            v: 1,
            duration: 0.06 + Math.min(0.03, len / 4000),
            ease: "power1.inOut",
            onUpdate: () => {
              gsap.set(p, { drawSVG: `${at.v * 100}%` });
              const pt = p.getPointAtLength(at.v * len);
              tip.setAttribute("cx", pt.x.toFixed(2));
              tip.setAttribute("cy", pt.y.toFixed(2));
            },
          });
          tl.call(() => {
            count.textContent = `stroke ${String(i + 1).padStart(2, "0")} / ${String(paths.length).padStart(2, "0")}`;
          });
        });
        tl.to(tip, { opacity: 0, duration: 0.3, ease: EASE }, "+=0.1");

        // 3. hold, then fade the line out through white
        tl.to({}, { duration: 2.2 });
        tl.to(ink, { opacity: 0, filter: "blur(6px)", duration: 0.8, ease: EASE });
        tl.to([typed, caretG], { opacity: 0, duration: 0.6, ease: EASE }, "<");
        tl.call(() => {
          typed.textContent = "";
          caretAt();
          count.textContent = "";
        });
        tl.set([typed, caretG], { opacity: 1 });
        tl.to({}, { duration: 0.3 });
      };

      const entry = gsap.timeline({
        scrollTrigger: { trigger: svg, start: "top 75%", once: true },
        onComplete: () => {
          gsap.set(caret, { opacity: 1 });
          blink = gsap.to(caret, {
            opacity: 0,
            duration: 0.5,
            repeat: -1,
            yoyo: true,
            ease: "steps(1)",
          });
          caretAt();
          runPhrase();
        },
      });
      entry
        .add(drawIn(q("[data-rule]"), { duration: 0.9, stagger: 0.08 }))
        .add(develop(q("[data-note]"), { duration: 0.8, stagger: 0.06 }), 0.5);

      // pause the cycle off screen
      const vis = ScrollTrigger.create({
        trigger: svg,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          if (self.isActive) {
            current?.resume();
            blink?.resume();
          } else {
            current?.pause();
            blink?.pause();
          }
        },
      });

      return () => {
        vis.kill();
        current?.kill();
        blink?.kill();
      };
    },
    { scope: root },
  );

  const xh = BASE - 10 * SCALE;

  return (
    <svg
      ref={root}
      viewBox="0 0 640 400"
      role="img"
      aria-label="Typed text, then the same words written out by hand on ruled paper, stroke by stroke."
    >
      {/* typed line */}
      <text x={60} y={TYPED_Y - 34} className="note note-mute" data-note="">
        typed
      </text>
      <text
        x={60}
        y={TYPED_Y}
        className="note"
        style={{ fontSize: 22, textTransform: "none", letterSpacing: "0.02em" }}
        data-typed=""
      >
        {PHRASES[0]}
      </text>
      <g data-caret-g="">
        <line
          x1={60}
          x2={60}
          y1={TYPED_Y - 18}
          y2={TYPED_Y + 5}
          className="ink"
          opacity={0}
          data-caret=""
        />
      </g>

      {/* ruled paper */}
      <g className="ink-mute">
        {RULES.map((y) => (
          <path key={y} d={`M24 ${y}H616`} className="ink-thin" data-rule="" />
        ))}
        <path d={`M${MARGIN - 18} 150V360`} className="ink-thin" data-rule="" />
        <path d={`M${MARGIN - 4} ${xh}H600`} className="ink-center" data-rule="" />
      </g>
      <text x={60} y={150 - 8} className="note note-mute" data-note="">
        written
      </text>

      {/* x-height dimension */}
      <g data-note="">
        <path d={`M44 ${BASE}V${xh}M40 ${BASE}H48M40 ${xh}H48`} className="ink-thin" />
        <text x={38} y={(BASE + xh) / 2 + 3} textAnchor="end" className="note note-mute">
          x
        </text>
      </g>

      {/* handwriting: the static line (reduced motion), and the live line the cycle writes into */}
      <g data-static="">
        {STATIC_STROKES.map((d) => (
          <path key={d} d={d} className="ink" style={{ strokeWidth: 1.5 }} />
        ))}
      </g>
      <g data-ink="" />
      <circle cx={0} cy={0} r={2.6} className="fill-hot" opacity={0} data-tip="" />

      <text x={616} y={360} textAnchor="end" className="note note-mute" data-count="" />
      <text x={616} y={150 - 8} textAnchor="end" className="note note-mute" data-note="">
        slant 9° · each letter varies
      </text>
    </svg>
  );
}
