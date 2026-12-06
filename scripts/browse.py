# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright>=1.50"]
# ///
"""Open the site in headless Chromium, report console errors, and save screenshots.

Usage:
  uv run scripts/browse.py                       # http://localhost:5180
  uv run scripts/browse.py https://example.com --full
First run: uv run --with playwright playwright install chromium
"""

import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

VIEWPORTS = {"desktop": (1440, 900), "mobile": (390, 844)}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?", default="http://localhost:5180")
    parser.add_argument("--out", default="screenshots")
    parser.add_argument("--full", action="store_true", help="full-page screenshots")
    args = parser.parse_args()

    out = Path(args.out)
    out.mkdir(exist_ok=True)
    errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, (w, h) in VIEWPORTS.items():
            page = browser.new_page(viewport={"width": w, "height": h})
            page.on("console", lambda m: m.type == "error" and errors.append(f"[{name}] {m.text}"))
            page.on("pageerror", lambda e: errors.append(f"[{name}] {e}"))
            resp = page.goto(args.url, wait_until="networkidle")
            page.wait_for_timeout(1500)  # let GSAP intros finish
            if args.full:  # scroll through so ScrollTrigger animations fire
                for _ in range(20):
                    page.mouse.wheel(0, h)
                    page.wait_for_timeout(100)
                page.wait_for_timeout(1200)
            path = out / f"{name}.png"
            page.screenshot(path=path, full_page=args.full)
            print(f"{name}: HTTP {resp.status if resp else '?'} | title={page.title()!r} -> {path}")
        browser.close()

    for e in errors:
        print("ERROR", e, file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
