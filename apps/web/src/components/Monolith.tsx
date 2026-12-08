import { type CSSProperties, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "../lib/motion";

/*
 * The site's one luminous object, after Mariko Mori's "Tom Na H-iu": a tall capsule of opal glass
 * standing in the paper, breathing slowly. One fullscreen canvas, one hand-written fragment shader.
 * Inputs (all heavily smoothed): cursor speed -> glow, cursor position -> highlight parallax,
 * time of day in Toronto -> base tint, scroll chapter -> size, place and presence.
 */

// ---------------------------------------------------------------- shaders

const VERT = /* glsl */ `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uRes;       // canvas size, px
uniform float uTime;     // seconds
uniform vec2 uCenter;    // capsule centre, px, origin bottom-left
uniform vec2 uHalf;      // half width, half height, px
uniform vec3 uTint;      // time-of-day base colour
uniform float uGlow;     // inner light, ~0.6 .. 1.6
uniform vec2 uParallax;  // highlight offset, in capsule radii
uniform float uPresence; // 0..1 overall opacity
uniform float uWarmth;   // 0..1 lean toward peach
uniform float uPx;       // canvas px per css px

const vec3 LILAC = vec3(0.87, 0.85, 0.97);
const vec3 MINT  = vec3(0.84, 0.95, 0.92);
const vec3 PEACH = vec3(0.99, 0.90, 0.84);

// Value noise and a three-octave fbm: the slow weather inside the glass.
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}

// Pull a pastel further from white (k > 1) or toward it (k < 1).
vec3 deepen(vec3 c, float k) { return 1.0 - (1.0 - c) * k; }

// Thin film: a smooth cycle lilac -> mint -> peach. Pastel by construction, never a rainbow.
vec3 opal(float t) {
  vec3 w = 0.5 + 0.5 * cos(6.28318 * (t - vec3(0.0, 0.3333, 0.6667)));
  w = w * w;
  return (LILAC * w.x + MINT * w.y + PEACH * w.z) / (w.x + w.y + w.z);
}

void main() {
  float r = uHalf.x;
  float L = max(uHalf.y - uHalf.x, 0.0) / r;          // half length of the axis, in radii
  vec2 p = (gl_FragCoord.xy - uCenter) / r;            // capsule space, 1 unit = radius

  // Shape: capsule, leaning a touch and a little fuller at the shoulders, like the sculpture.
  float yn = clamp(p.y / (L + 1.0), -1.0, 1.0);
  p.x -= 0.05 * p.y;
  float taper = 1.0 + 0.06 * yn - 0.04 * yn * yn;
  vec2 q = vec2(p.x, p.y - clamp(p.y, -L, L)) / taper; // offset from the axis
  float d = length(q);
  float sdf = (d - 1.0) * r * taper;                   // signed distance, px

  // Coverage with a soft, slightly frosted edge.
  float soft = 1.6 * uPx + 0.006 * r;
  float body = smoothstep(soft, -soft, sdf);

  // Fake 3D normal of a real capsule: radial off the axis, bulging toward the viewer.
  float dc = min(d, 0.999);
  vec3 n = normalize(vec3(q / max(d, 1e-4) * dc, sqrt(1.0 - dc * dc)));
  float nz = n.z;
  float fres = pow(1.0 - nz, 2.2);

  float t = uTime;
  vec3 tint = mix(uTint, PEACH, 0.55 * uWarmth);

  // Glass body: milky white with a breath of the day's tint, lit softly from the upper left.
  vec3 light = normalize(vec3(-0.5 + uParallax.x, 0.45 + uParallax.y, 0.75));
  float diff = dot(n, light) * 0.5 + 0.5;
  vec3 milk = mix(vec3(0.99), tint, 0.4);
  vec3 shade = deepen(mix(LILAC, tint, 0.5), 1.5);
  vec3 col = mix(shade, milk, smoothstep(0.05, 0.75, diff));

  // Thin-film sheen: film thickness wanders with the normal and the slow noise.
  float thick = 0.55 * nz + 0.7 * fbm(p * 0.7 + vec2(0.0, t * 0.025)) + 0.06 * p.y + t * 0.004;
  col = mix(col, opal(thick), 0.3);

  // Drifting inner clouds of colour, the light seen through frosted glass.
  vec2 cp = p * vec2(0.9, 0.42);
  float c1 = fbm(cp + vec2(t * 0.018, -t * 0.03));
  float c2 = fbm(cp * 1.3 - vec2(t * 0.022, t * 0.012) + 7.0);
  vec3 cloud = deepen(opal(c1 * 1.7 + c2 * 0.9 + 0.15), 1.8);
  float cloudAmt = smoothstep(0.32, 0.72, c1 + 0.35 * c2) * smoothstep(0.0, 0.5, nz);
  col = mix(col, cloud, 0.6 * cloudAmt);

  // Inner light column: a soft white core that brightens with glow and washes the clouds out.
  float along = smoothstep(L + 1.0, L * 0.05, abs(p.y + 0.1 * L));
  float column = exp(-p.x * p.x * 2.6) * along;
  float core = column * (0.45 + 0.3 * c2) * uGlow;
  col = mix(col, mix(vec3(1.0), tint, 0.15), clamp(core, 0.0, 0.95));

  // Fresnel: an opal band just inside the edge, then a faint deeper silhouette. This is the volume.
  float e = 1.0 - nz;
  float band = exp(-pow((e - 0.58) / 0.24, 2.0));
  col = mix(col, deepen(opal(thick * 1.4 + 0.3), 1.7), 0.42 * band);
  col = mix(col, deepen(mix(tint, LILAC, 0.5), 1.4), 0.3 * smoothstep(0.75, 1.0, e));

  // Specular: a long soft streak down the lit shoulder, nudged by the cursor.
  vec2 hp = vec2(p.x + 0.48 - uParallax.x, (p.y - L * 0.3) * 0.2 - uParallax.y);
  float spec = exp(-dot(hp, hp) * 10.0) * nz;
  col = mix(col, vec3(1.0), 0.7 * spec);

  // Keep it pale enough for ink on top.
  col = max(col, vec3(0.76));

  // Bloom: a faint tinted haze fading into the paper.
  float outside = max(sdf, 0.0) / r;
  float haze = exp(-outside * 2.4) * (0.14 + 0.14 * uGlow) * (1.0 - body);
  vec3 hazeCol = deepen(mix(tint, opal(t * 0.01 + p.y * 0.06), 0.5), 1.2);

  // Premultiplied composite: body over haze, scaled by chapter presence, dithered against banding.
  float aB = body * uPresence;
  float aH = haze * uPresence;
  vec3 rgb = col * aB + hazeCol * aH * (1.0 - aB);
  float a = aB + aH * (1.0 - aB);
  float dither = (hash(gl_FragCoord.xy + fract(t)) - 0.5) * 1.5 / 255.0;
  rgb = clamp(rgb + dither, 0.0, a);
  a = clamp(a + dither, 0.0, 1.0);
  gl_FragColor = vec4(rgb, a);
}
`;

// ---------------------------------------------------------------- state

const CHAPTERS = ["top", "about", "work", "projects", "beyond", "contact"] as const;
type Chapter = (typeof CHAPTERS)[number];

/** Per-chapter pose. dx is added to the base x (fraction of viewport width). */
type Pose = { dx: number; w: number; presence: number; bright: number; warmth: number };

const POSES: Record<Chapter, Pose> = {
  top: { dx: 0, w: 1, presence: 1, bright: 1, warmth: 0 },
  about: { dx: 0, w: 1, presence: 0.85, bright: 0.82, warmth: 0 },
  work: { dx: 0.2, w: 0.55, presence: 0.35, bright: 0.7, warmth: 0 },
  projects: { dx: 0.2, w: 0.55, presence: 0.35, bright: 0.7, warmth: 0 },
  beyond: { dx: -0.02, w: 1.2, presence: 1, bright: 1.12, warmth: 1 },
  contact: { dx: 0.14, w: 0.8, presence: 0.6, bright: 0.9, warmth: 0 },
};

type RGB = [number, number, number];

/** Base tint through the day: cool mint at night, peach at dawn, near-white at noon, lilac in the evening. */
const DAY: [number, RGB][] = [
  [0, [0.84, 0.95, 0.93]],
  [4.5, [0.84, 0.95, 0.93]],
  [7, [1.0, 0.89, 0.82]],
  [10.5, [0.965, 0.965, 0.975]],
  [14.5, [0.965, 0.965, 0.975]],
  [18, [0.89, 0.86, 0.99]],
  [21, [0.89, 0.86, 0.99]],
  [23, [0.84, 0.95, 0.93]],
  [24, [0.84, 0.95, 0.93]],
];

function torontoHour() {
  if (import.meta.env.DEV) {
    const o = new URLSearchParams(location.search).get("hour");
    if (o !== null && !Number.isNaN(Number(o))) return Number(o) % 24;
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  return get("hour") + get("minute") / 60;
}

function tintAt(hour: number): RGB {
  for (let i = 1; i < DAY.length; i++) {
    const [h1, c1] = DAY[i] as [number, RGB];
    const [h0, c0] = DAY[i - 1] as [number, RGB];
    if (hour <= h1) {
      const k = (hour - h0) / (h1 - h0 || 1);
      const s = k * k * (3 - 2 * k);
      return [
        c0[0] + (c1[0] - c0[0]) * s,
        c0[1] + (c1[1] - c0[1]) * s,
        c0[2] + (c1[2] - c0[2]) * s,
      ];
    }
  }
  return DAY[0]?.[1] ?? [1, 1, 1];
}

/** Which chapter holds the viewport centre. Sections may not exist yet; nulls are fine. */
function currentChapter(fallback: Chapter): Chapter {
  const mid = window.innerHeight / 2;
  for (const id of CHAPTERS) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.top <= mid && r.bottom >= mid) return id;
  }
  return fallback;
}

/** Frame-rate independent lerp factor equivalent to `per60` per 60 Hz frame. */
const ease = (per60: number, dt: number) => 1 - (1 - per60) ** (dt * 60);

// ---------------------------------------------------------------- webgl

type GL = WebGLRenderingContext;

function compile(gl: GL, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn("Monolith shader:", gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function createProgram(gl: GL) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const activate = gl.useProgram.bind(gl); // bound so the hooks lint does not mistake it for a hook
  activate(prog);

  // One triangle that covers the screen.
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const names = [
    "uRes",
    "uTime",
    "uCenter",
    "uHalf",
    "uTint",
    "uGlow",
    "uParallax",
    "uPresence",
    "uWarmth",
    "uPx",
  ] as const;
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<
    (typeof names)[number],
    WebGLUniformLocation | null
  >;
  return u;
}

// ---------------------------------------------------------------- component

export function Monolith() {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useGSAP(
    () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false };
      const gl = canvas.getContext("webgl", opts) as GL | null;
      if (!gl) {
        setFallback(true);
        return;
      }

      const reduced = prefersReducedMotion();
      let u = createProgram(gl);
      if (!u) {
        setFallback(true);
        return;
      }
      let lost = false;

      // Smoothed values (current) chase their targets.
      const pose = { ...POSES.top };
      let chapter: Chapter = "top";
      let tint = tintAt(torontoHour());
      let tintTarget = tint;
      let hourCheck = 0;
      let energy = 0; // raw cursor energy, decays
      let boost = 0; // smoothed glow boost
      const mouse = { x: 0, y: 0 };
      const par = { x: 0, y: 0 };
      let scale = 1;

      const resize = () => {
        scale = Math.min(1.5, window.devicePixelRatio || 1) * 0.75;
        canvas.width = Math.max(1, Math.round(window.innerWidth * scale));
        canvas.height = Math.max(1, Math.round(window.innerHeight * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
      };

      const draw = (time: number) => {
        if (lost || !u) return;
        const W = canvas.width;
        const H = canvas.height;
        const narrow = window.innerWidth < 768;
        const baseX = narrow ? 0.7 : 0.68;
        const baseH = 0.68 * H;
        // 26vw / 46vw, but never squatter than the sculpture's tall proportion.
        const baseW = Math.min((narrow ? 0.46 : 0.26) * W, baseH / 2.3);
        const cy = narrow ? 0.45 : 0.5; // from the bottom; slightly lower on phones

        const breath = reduced ? 1 : 1 + 0.06 * Math.sin(time * 0.5);
        const glow = pose.bright * (1 + 0.5 * boost) * breath;

        gl.uniform2f(u.uRes, W, H);
        gl.uniform1f(u.uTime, reduced ? 40 : time);
        gl.uniform2f(u.uCenter, (baseX + pose.dx) * W, cy * H);
        gl.uniform2f(u.uHalf, (baseW * pose.w) / 2, baseH / 2);
        gl.uniform3f(u.uTint, tint[0], tint[1], tint[2]);
        gl.uniform1f(u.uGlow, glow);
        gl.uniform2f(u.uParallax, par.x, par.y);
        gl.uniform1f(u.uPresence, pose.presence);
        gl.uniform1f(u.uWarmth, pose.warmth);
        gl.uniform1f(u.uPx, scale);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      /** Move every smoothed value toward its target. k = 1 snaps (reduced motion). */
      const step = (dt: number, k: number) => {
        chapter = currentChapter(chapter);
        const target = POSES[chapter];
        for (const key of Object.keys(pose) as (keyof Pose)[]) {
          pose[key] += (target[key] - pose[key]) * k;
        }
        tint = tint.map((c, i) => c + ((tintTarget[i] ?? c) - c) * k) as RGB;
        energy *= Math.exp(-dt / 0.9);
        boost += (energy - boost) * k;
        par.x += (mouse.x * 0.03 - par.x) * k;
        par.y += (mouse.y * 0.02 - par.y) * k;
      };

      const tick = (time: number, deltaMs: number) => {
        if (document.hidden) return;
        const dt = Math.min(0.1, deltaMs / 1000);
        hourCheck += dt;
        if (hourCheck > 60) {
          hourCheck = 0;
          tintTarget = tintAt(torontoHour());
        }
        step(dt, ease(0.04, dt));
        draw(time);
      };

      let lastMove = 0;
      const onMove = (e: PointerEvent) => {
        const now = performance.now();
        if (lastMove && now - lastMove < 200) {
          const dist = Math.hypot(e.movementX || 0, e.movementY || 0);
          energy = Math.min(1, energy + dist / 1600);
        }
        lastMove = now;
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
      };

      // Reduced motion: one still frame, redrawn only when scroll or size changes the pose.
      const still = () => {
        step(0, 1);
        draw(0);
      };

      const onLost = (e: Event) => {
        e.preventDefault();
        lost = true;
      };
      const onRestored = () => {
        u = createProgram(gl);
        lost = !u;
        resize();
        if (reduced) still();
      };
      const onResize = () => {
        resize();
        if (reduced) still();
      };

      resize();
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      window.addEventListener("resize", onResize);
      if (reduced) {
        still();
        window.addEventListener("scroll", still, { passive: true });
      } else {
        window.addEventListener("pointermove", onMove, { passive: true });
        gsap.ticker.add(tick);
      }

      return () => {
        gsap.ticker.remove(tick);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", still);
        window.removeEventListener("resize", onResize);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
      };
    },
    { scope: ref },
  );

  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
    >
      {fallback ? (
        <div style={FALLBACK_STYLE} />
      ) : (
        <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
      )}
    </div>
  );
}

/** No WebGL: a static CSS pearl in the same place and colours. */
const FALLBACK_STYLE: CSSProperties = {
  position: "absolute",
  left: "68%",
  top: "16vh",
  width: "max(26vw, 180px)",
  height: "68vh",
  translate: "-50% 0",
  borderRadius: 9999,
  background: [
    "radial-gradient(40% 55% at 42% 45%, rgb(255 255 255 / 0.95), transparent 70%)",
    "radial-gradient(60% 40% at 30% 30%, rgb(221 216 247 / 0.7), transparent 70%)",
    "radial-gradient(60% 40% at 70% 75%, rgb(214 242 234 / 0.7), transparent 70%)",
    "conic-gradient(from 200deg at 50% 50%, #ddd8f7, #d6f2ea, #fce6d6, #ddd8f7)",
  ].join(", "),
  filter: "blur(10px)",
  mixBlendMode: "multiply",
  opacity: 0.75,
};
