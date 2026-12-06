# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright>=1.50", "pillow"]
# ///
"""Browse a page like a person and record how it MOVES, not just how it looks.

Scrolls with real wheel events (so Lenis / ScrollTrigger / custom scroll all react), hovers links, and writes:
  <out>/<name>-load.jpg    filmstrip of the first seconds after load (intro animation)
  <out>/<name>-scroll-N.jpg filmstrips of consecutive frames while scrolling (time runs left to right, top to bottom)
  <out>/<name>-hover.jpg   before/after frames of hovering the first few links
  <out>/<name>.webm        full session video
  <out>/<name>-motion.json libraries found, live GSAP tweens (targets, duration, ease, scrub/pin), CSS transitions
                           and @keyframes animations in use, scroll height

Usage:
  uv run scripts/motion_capture.py https://example.com --name example --out /some/dir
  uv run scripts/motion_capture.py http://localhost:5180/?only=flowScene --name flow --screens 4 --fps 8
"""

import argparse
import json
import shutil
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import Page, sync_playwright

PROBE = r"""
() => {
  const out = { libs: [], gsap: [], scrollTriggers: [], transitions: {}, animations: {}, keyframes: [] };
  const w = window;
  for (const [k, t] of [["gsap","GSAP"],["ScrollTrigger","ScrollTrigger"],["lenis","Lenis"],["Lenis","Lenis"],
       ["THREE","three.js"],["__THREE__","three.js"],["barba","Barba"],["LocomotiveScroll","Locomotive"],["Webflow","Webflow"],
       ["__NUXT__","Nuxt"],["__NEXT_DATA__","Next.js"],["ogl","OGL"],["PIXI","Pixi"]]) if (w[k]) out.libs.push(t);
  if (document.querySelector(".lenis, html.lenis")) out.libs.push("Lenis(class)");
  out.canvases = document.querySelectorAll("canvas").length;
  out.svgPaths = document.querySelectorAll("svg path").length;
  const name = (el) => !el || !el.tagName ? String(el).slice(0,40)
    : el.tagName.toLowerCase() + (el.id ? "#"+el.id : "") + (el.className && el.className.baseVal === undefined && el.className ? "."+String(el.className).trim().split(/\s+/).slice(0,2).join(".") : "");
  try {
    if (w.gsap) {
      const seen = [];
      const walk = (tl, depth) => { for (const c of tl.getChildren(false, true, true)) {
        if (c.getChildren) { walk(c, depth+1); continue; }
        const v = c.vars || {}; const props = Object.keys(v).filter(k => !["duration","ease","stagger","delay","scrollTrigger","onUpdate","onComplete","overwrite","repeat","yoyo","immediateRender","lazy","id","paused"].includes(k));
        seen.push({ targets: (c.targets ? c.targets() : []).slice(0,2).map(name), n: c.targets ? c.targets().length : 0,
          duration: +c.duration().toFixed(2), ease: typeof v.ease === "string" ? v.ease : (v.ease ? "fn" : "default"),
          stagger: typeof v.stagger === "number" ? v.stagger : (v.stagger ? "obj" : undefined), repeat: v.repeat, props: props.slice(0,6) });
      } };
      walk(w.gsap.globalTimeline, 0); out.gsap = seen.slice(0, 60); out.gsapCount = seen.length;
    }
    if (w.ScrollTrigger) out.scrollTriggers = w.ScrollTrigger.getAll().slice(0,40).map(s => ({ trigger: name(s.trigger), pin: name(s.pin) || undefined,
      scrub: s.vars.scrub, start: s.start, end: s.end, len: s.end - s.start }));
  } catch (e) { out.gsapError = String(e); }
  const tally = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const el of Array.from(document.querySelectorAll("body *")).slice(0, 4000)) {
    const c = getComputedStyle(el);
    if (c.transitionDuration && c.transitionDuration !== "0s") tally(out.transitions, `${c.transitionProperty.slice(0,40)} | ${c.transitionDuration} | ${c.transitionTimingFunction.slice(0,50)}`);
    if (c.animationName && c.animationName !== "none") tally(out.animations, `${c.animationName} | ${c.animationDuration} | ${c.animationTimingFunction.slice(0,40)} | ${c.animationIterationCount}`);
  }
  const top = (o) => Object.entries(o).sort((a,b) => b[1]-a[1]).slice(0, 15);
  out.transitions = top(out.transitions); out.animations = top(out.animations);
  out.scrollHeight = document.documentElement.scrollHeight; out.innerHeight = innerHeight;
  out.fonts = [...new Set(Array.from(document.querySelectorAll("h1,h2,h3,p,a,span")).slice(0,400).map(e => { const c = getComputedStyle(e); return c.fontFamily.split(",")[0].trim()+" "+c.fontWeight; }))].slice(0,12);
  return out;
}
"""


def strip(frames: list[Image.Image], path: Path, cols: int, cell: tuple[int, int]) -> None:
    if not frames:
        return
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell[0], rows * cell[1]), "white")
    for i, f in enumerate(frames):
        sheet.paste(f.resize(cell), ((i % cols) * cell[0], (i // cols) * cell[1]))
    sheet.save(path, quality=72)
    print("wrote", path)


def grab(page: Page) -> Image.Image:
    return Image.open(BytesIO(page.screenshot(type="jpeg", quality=60))).convert("RGB")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--name", required=True)
    ap.add_argument("--out", default="screenshots/motion")
    ap.add_argument("--screens", type=float, default=6, help="how many viewport-heights to scroll through")
    ap.add_argument("--fps", type=int, default=6, help="frames per second sampled into filmstrips")
    ap.add_argument("--speed", type=float, default=0.45, help="viewport-heights scrolled per second")
    ap.add_argument("--mobile", action="store_true")
    ap.add_argument("--start", type=float, default=0, help="viewport-heights to jump down before recording scroll")
    ap.add_argument("--no-video", action="store_true")
    a = ap.parse_args()

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    w, h = (390, 844) if a.mobile else (1440, 900)
    cell = (260, 563) if a.mobile else (480, 300)
    cols = 5 if a.mobile else 3
    dt = 1000 // a.fps

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = browser.new_context(
            viewport={"width": w, "height": h},
            record_video_dir=None if a.no_video else str(out / "_vid"),
            record_video_size={"width": w // 2, "height": h // 2},
        )
        page = ctx.new_page()
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.goto(a.url, wait_until="domcontentloaded", timeout=45000)

        # 1. Intro: what happens in the first 4 seconds.
        frames = []
        for _ in range(12):
            frames.append(grab(page))
            page.wait_for_timeout(330)
        strip(frames, out / f"{a.name}-load.jpg", cols, cell)

        page.mouse.move(w / 2, h / 2)
        if a.start:
            page.mouse.wheel(0, a.start * h)
            page.wait_for_timeout(1500)

        # 2. Scroll like a person: small wheel ticks, constant pace, sampling frames as it moves.
        per_frame = a.speed * h / a.fps
        total = int(a.screens / a.speed * a.fps)
        frames, part = [], 0
        for i in range(total):
            for _ in range(3):  # 3 wheel ticks per sampled frame so smooth-scroll libraries interpolate
                page.mouse.wheel(0, per_frame / 3)
                page.wait_for_timeout(dt // 3)
            frames.append(grab(page))
            if len(frames) == cols * 4 or i == total - 1:
                part += 1
                strip(frames, out / f"{a.name}-scroll-{part}.jpg", cols, cell)
                frames = []

        motion = page.evaluate(PROBE)
        motion["scrollY_end"] = page.evaluate("scrollY")
        motion["errors"] = errors

        # 3. Hover: before / mid / after on the first few visible links.
        page.mouse.wheel(0, -100000)
        page.wait_for_timeout(1500)
        frames = []
        for link in page.locator("a:visible, button:visible").all()[:40]:
            box = link.bounding_box()
            if not box or box["y"] > h - 40 or box["y"] < 0 or box["width"] < 30:
                continue
            page.mouse.move(box["x"] - 30, box["y"] - 30)
            page.wait_for_timeout(250)
            clip = {"x": max(0, box["x"] - 60), "y": max(0, box["y"] - 40), "width": min(w, box["width"] + 120), "height": min(h, box["height"] + 80)}
            shots = [Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB")]
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=6)
            for wait in (150, 450):
                page.wait_for_timeout(wait)
                shots.append(Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB"))
            frames += shots
            if len(frames) >= 12:
                break
        strip(frames, out / f"{a.name}-hover.jpg", 3, (360, 110))

        (out / f"{a.name}-motion.json").write_text(json.dumps(motion, indent=1))
        print("wrote", out / f"{a.name}-motion.json")
        print(json.dumps({k: motion[k] for k in ("libs", "canvases", "svgPaths", "scrollHeight", "gsapCount", "errors") if k in motion}))
        video = page.video
        ctx.close()
        if video:
            dest = out / f"{a.name}.webm"
            shutil.move(video.path(), dest)
            shutil.rmtree(out / "_vid", ignore_errors=True)
            print("wrote", dest)
        browser.close()


if __name__ == "__main__":
    main()
