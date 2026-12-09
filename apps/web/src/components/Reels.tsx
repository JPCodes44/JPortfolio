import { type ReactNode, type RefObject, useId, useRef } from "react";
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
 * Small moving figures beside the "Beyond engineering" numbers, showing what each number counts:
 * reels playing while their views add up, two sponsored reels moving from brief to delivery, and one dot
 * per person using TextInk. They are drawings in the plate grammar, not the original videos, and each says
 * so in its label. Every figure draws itself once on entering the viewport, then loops only while on screen.
 * Under reduced motion the finished drawing is shown still.
 */

type Q = (selector: string) => Element[];

/** Intro plays once on entering; the loop runs only while the figure is on screen. */
function useFigureMotion(
  ref: RefObject<SVGSVGElement | null>,
  build: (q: Q, intro: gsap.core.Timeline, loop: gsap.core.Timeline) => void,
) {
  useGSAP(
    () => {
      const svg = ref.current;
      if (!svg || prefersReducedMotion()) return;
      const intro = gsap.timeline({ paused: true, defaults: { ease: EASE } });
      const loop = gsap.timeline({ paused: true });
      build(gsap.utils.selector(svg), intro, loop);
      ScrollTrigger.create({
        trigger: svg,
        start: "top 80%",
        end: "bottom top",
        onToggle: (self) => {
          if (self.isActive) {
            intro.play();
            loop.play();
          } else {
            loop.pause();
          }
        },
      });
    },
    { scope: ref },
  );
}

/* ---------------------------------------------------------------- one reel */

const RW = 90;
const RH = 160;

type Scene = "talk" | "write" | "text" | "bottle" | "box";

/** A 9:16 frame with a line-art scene, captions, and a progress bar along the bottom. */
function Reel({ x, y, scene, tag }: { x: number; y: number; scene: Scene; tag?: string }) {
  const clip = `rl-${useId().replace(/:/g, "")}`;
  return (
    <g transform={`translate(${x} ${y})`} className="rl">
      <rect width={RW} height={RH} rx={9} className="ink rl-edge" />
      {tag && (
        <g className="rl-note">
          <rect x={9} y={9} width={58} height={12} rx={6} className="ink-thin" />
          <text x={38} y={17.4} textAnchor="middle" className="note" style={{ fontSize: 5.6 }}>
            {tag}
          </text>
        </g>
      )}

      {scene === "talk" && (
        <g className="rl-bob">
          <circle cx={45} cy={62} r={13} className="ink rl-edge" />
          <path d="M17 120Q45 76 73 120" className="ink rl-edge" />
        </g>
      )}
      {scene === "write" && (
        <g>
          <path d="M20 44L70 38L74 104L24 110Z" className="ink rl-edge" />
          <clipPath id={clip}>
            <rect x={24} y={40} width={50} height={70} className="rl-wipe" />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            <path
              d="M30 58q4 -7 8 0t8 0t8 0t8 0M31 72q4 -7 8 0t8 0t8 0t8 0M32 86q4 -7 8 0t8 0t8 0"
              className="ink-thin"
            />
          </g>
        </g>
      )}
      {scene === "text" && (
        <g>
          {[52, 68, 84].map((ty, i) => (
            <rect
              key={ty}
              x={14}
              y={ty}
              width={[62, 48, 56][i]}
              height={7}
              rx={1}
              className="fill-ink rl-line"
              opacity={0.8}
            />
          ))}
        </g>
      )}
      {scene === "bottle" && (
        <g className="rl-bob">
          <path
            d="M39 50h12v9q9 4 9 14v36q0 5 -5 5h-20q-5 0 -5 -5v-36q0 -10 9 -14Z"
            className="ink rl-edge"
          />
          <path d="M30 84h30M30 100h30" className="ink-thin rl-edge" />
        </g>
      )}
      {scene === "box" && (
        <g className="rl-bob">
          <path d="M45 56L68 68V96L45 108L22 96V68Z" className="ink rl-edge" />
          <path d="M22 68L45 80L68 68M45 80V108" className="ink-thin rl-edge" />
        </g>
      )}
      {(scene === "bottle" || scene === "box") && (
        <path
          d="M70 44v8M66 48h8M18 108v6M15 111h6"
          className="ink-thin rl-spark"
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        />
      )}

      {/* Captions: two bars that change length as the words go by */}
      {scene !== "text" && (
        <g className="rl-note">
          <rect x={14} y={128} width={44} height={4} rx={1} className="fill-ink rl-cap" />
          <rect x={14} y={136} width={30} height={4} rx={1} className="fill-ink rl-cap" />
        </g>
      )}
      {/* Like, on the right edge */}
      <path
        d="M76 96c0 -3 4 -3 4 0c0 -3 4 -3 4 0c0 3 -4 5 -4 6.5c0 -1.500 -4 -3.500 -4 -6.500Z"
        className="ink-thin rl-note"
      />
      {/* Progress */}
      <path d={`M10 150H${RW - 10}`} className="ink-thin ink-mute rl-note" />
      <rect x={10} y={149.2} width={RW - 20} height={1.6} className="fill-hot rl-bar" />
    </g>
  );
}

/** What every reel does while it plays. Each reel gets its own phase so the strip is never in step. */
function playReels(q: Q, loop: gsap.core.Timeline) {
  q(".rl").forEach((reel, i) => {
    const r = gsap.utils.selector(reel);
    const len = 4.6 + i * 1.3;
    loop.fromTo(
      r(".rl-bar"),
      { scaleX: 0, transformOrigin: "0% 50%" },
      { scaleX: 1, duration: len, ease: "none", repeat: -1 },
      0,
    );
    r(".rl-cap").forEach((cap, j) => {
      loop.to(
        cap,
        {
          attr: { width: j ? 52 : 26 },
          duration: 0.35,
          ease: EASE,
          repeat: -1,
          yoyo: true,
          repeatDelay: 0.7 + 0.25 * j + 0.1 * i,
        },
        0.2 * j,
      );
    });
    loop.to(
      r(".rl-bob"),
      { y: 1.8, duration: 1.7 + 0.3 * i, ease: "sine.inOut", repeat: -1, yoyo: true },
      0,
    );
    loop.fromTo(
      r(".rl-wipe"),
      { attr: { width: 0 } },
      { attr: { width: 50 }, duration: 3.2, ease: "none", repeat: -1, repeatDelay: 1.2 },
      0,
    );
    const lines = r(".rl-line");
    if (lines.length) {
      const t = gsap.timeline({ repeat: -1, repeatDelay: 1.4 });
      t.fromTo(
        lines,
        { opacity: 0.12 },
        { opacity: 0.8, duration: 0.35, stagger: 0.75, ease: EASE },
      );
      loop.add(t, 0);
    }
    loop.fromTo(
      r(".rl-spark"),
      { scale: 0.6, opacity: 0.25 },
      { scale: 1, opacity: 1, duration: 1.1, ease: "sine.inOut", repeat: -1, yoyo: true },
      0.3 * i,
    );
  });
}

/* ---------------------------------------------------------------- figures */

function Frame({
  label,
  kind,
  info,
  children,
}: {
  label: string;
  kind: string;
  info: string;
  children: ReactNode;
}) {
  return (
    <figure
      className="w-full max-w-[400px] min-w-0 lg:min-w-[220px] lg:flex-1"
      data-cursor={info}
      data-cursor-kind={kind}
    >
      {children}
      <figcaption className="t-label mt-3 text-mute">{label}</figcaption>
    </figure>
  );
}

const VIEWS = 3.4;
const CURVE = "M10 272C150 270 250 256 330 214";

/** 3.4M views: three reels playing above the running total. */
export function ViewsFigure() {
  const ref = useRef<SVGSVGElement>(null);
  const total = useRef<SVGTSpanElement>(null);

  useFigureMotion(ref, (q, intro, loop) => {
    const count = { v: 0 };
    const show = () => {
      if (total.current) total.current.textContent = `${count.v.toFixed(1)}M`;
    };
    show();
    intro.add(drawIn(q(".rl-edge"), { duration: 0.8, stagger: 0.04 }), 0);
    intro.add(develop(q(".rl-note, .rl-line, .rl-bar"), { duration: 0.6, stagger: 0.02 }), 0.5);
    intro.add(drawIn(q(".vw-axis"), { duration: 0.6 }), 0.7);
    intro.add(develop(q(".vw-note"), { duration: 0.6, stagger: 0.05 }), 0.9);
    intro.add(drawIn(q(".vw-curve"), { duration: 2.2 }), 1.1);
    intro.to(count, { v: VIEWS, duration: 2.2, onUpdate: show }, 1.1);
    intro.fromTo(q(".vw-head"), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 3.1);
    playReels(q, loop);
    loop.fromTo(
      q(".vw-head"),
      { scale: 1, transformOrigin: "50% 50%" },
      { scale: 1.7, duration: 1.2, ease: "sine.inOut", repeat: -1, yoyo: true },
      0,
    );
  });

  return (
    <Frame
      label="Reels, schematic"
      kind="Schematic"
      info="Short videos playing; their views add up to 3.4M in three months"
    >
      <svg
        ref={ref}
        viewBox="0 0 340 300"
        role="img"
        aria-label="Three short vertical videos playing side by side. Below them a curve of total views rises over three months to 3.4 million. Schematic."
      >
        <Reel x={10} y={18} scene="talk" />
        <Reel x={125} y={6} scene="write" />
        <Reel x={240} y={18} scene="text" />
        <path
          d="M10 272H330M10 269V275M116.700 269V275M223.300 269V275M330 269V275"
          className="ink-thin vw-axis"
        />
        <path d={CURVE} className="hot vw-curve" />
        <circle cx={330} cy={214} r={2.2} className="fill-hot vw-head" />
        <text x={10} y={290} className="note note-mute vw-note">
          0
        </text>
        <text x={330} y={290} textAnchor="end" className="note note-mute vw-note">
          3 months
        </text>
        <text x={322} y={206} textAnchor="end" className="note note-hot vw-note">
          <tspan ref={total}>{VIEWS.toFixed(1)}M</tspan> views
        </text>
      </svg>
    </Frame>
  );
}

const STEPS = [
  { x: 55, label: "Brief" },
  { x: 170, label: "Shoot" },
  { x: 285, label: "Deliver" },
];

/** 2 UGC partnerships: two sponsored reels, and the path each one takes. */
export function PartnersFigure() {
  const ref = useRef<SVGSVGElement>(null);

  useFigureMotion(ref, (q, intro, loop) => {
    intro.add(drawIn(q(".rl-edge"), { duration: 0.8, stagger: 0.05 }), 0);
    intro.add(develop(q(".rl-note, .rl-bar, .rl-spark"), { duration: 0.6, stagger: 0.02 }), 0.5);
    intro.add(drawIn(q(".pt-line"), { duration: 0.9 }), 0.8);
    intro.add(develop(q(".pt-note"), { duration: 0.6, stagger: 0.08 }), 1.0);
    playReels(q, loop);
    // One job at a time moves along the line, resting at each station.
    const first = STEPS[0]?.x ?? 0;
    const walk = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
    walk.set(q(".pt-dot"), { attr: { cx: first }, opacity: 0 });
    walk.to(q(".pt-dot"), { opacity: 1, duration: 0.3 });
    for (const s of STEPS.slice(1)) {
      walk.to(q(".pt-dot"), { attr: { cx: s.x }, duration: 1.3, ease: EASE }, "+=0.5");
    }
    walk.to(q(".pt-dot"), { opacity: 0, duration: 0.3 }, "+=0.5");
    loop.add(walk, 1.6);
  });

  return (
    <Frame
      label="Sponsored reels, schematic"
      kind="Schematic"
      info="Two brands sent a brief; each got a short video shot for them"
    >
      <svg
        ref={ref}
        viewBox="0 0 340 300"
        role="img"
        aria-label="Two short vertical videos, each marked as a partnership and showing a product. Below, the three steps of each job: brief, shoot, deliver. Schematic."
      >
        <Reel x={52} y={6} scene="bottle" tag="Partnership" />
        <Reel x={198} y={6} scene="box" tag="Partnership" />
        <text x={97} y={184} textAnchor="middle" className="note note-mute pt-note">
          Brand 01
        </text>
        <text x={243} y={184} textAnchor="middle" className="note note-mute pt-note">
          Brand 02
        </text>
        <path d={`M${STEPS[0]?.x} 232H${STEPS[2]?.x}`} className="ink-thin pt-line" />
        {STEPS.map((s) => (
          <g key={s.label} className="pt-note">
            <circle cx={s.x} cy={232} r={4.5} className="ink-thin fill-paper" />
            <text x={s.x} y={254} textAnchor="middle" className="note">
              {s.label}
            </text>
          </g>
        ))}
        <circle cx={STEPS[0]?.x} cy={232} r={2.4} className="fill-hot pt-dot" />
      </svg>
    </Frame>
  );
}

const COLS = 11;
const ROWS = 10;
const PAYING = 11; // "more than 10"
const PEOPLE = Array.from({ length: COLS * ROWS }, (_, i) => ({
  i,
  x: 50 + (i % COLS) * 24,
  y: 22 + Math.floor(i / COLS) * 24,
  paying: i >= COLS * ROWS - PAYING,
}));

/** 110+ people using TextInk: one dot each, the paying ones in orange. */
export function UsersFigure() {
  const ref = useRef<SVGSVGElement>(null);

  useFigureMotion(ref, (q, intro, loop) => {
    intro.fromTo(
      q(".us-dot"),
      { opacity: 0, scale: 0.2, transformOrigin: "50% 50%" },
      {
        opacity: (_i: number, el: Element) => (el.classList.contains("fill-hot") ? 1 : 0.7),
        scale: 1,
        duration: 0.5,
        stagger: { each: 0.014, from: "start" },
      },
      0,
    );
    intro.add(develop(q(".us-note"), { duration: 0.6, stagger: 0.08 }), 1.4);
    // The paying row breathes, one dot after another.
    loop.to(
      q(".us-dot.fill-hot"),
      {
        scale: 1.55,
        duration: 0.7,
        ease: "sine.inOut",
        stagger: { each: 0.16, repeat: -1, yoyo: true, repeatDelay: 1.2 },
      },
      2.2,
    );
  });

  return (
    <Frame
      label="One dot, one person"
      kind="110+ people"
      info="Each dot is one TextInk user; the orange ones pay"
    >
      <svg
        ref={ref}
        viewBox="0 0 340 300"
        role="img"
        aria-label="A grid of 110 dots, one per person using TextInk. The last 11 are orange: the paying users, more than 10."
      >
        {PEOPLE.map((p) => (
          <circle
            key={p.i}
            cx={p.x}
            cy={p.y}
            r={3.2}
            className={`us-dot ${p.paying ? "fill-hot" : "fill-ink"}`}
            opacity={p.paying ? 1 : 0.7}
          />
        ))}
        <text x={50} y={274} className="note note-mute us-note">
          Using TextInk
        </text>
        <text x={290} y={274} textAnchor="end" className="note note-hot us-note">
          Paying, more than 10
        </text>
      </svg>
    </Frame>
  );
}
