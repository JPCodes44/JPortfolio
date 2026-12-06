# Motion references

Measured on 2026-12-06 by browsing awwwards-recognised sites with `scripts/motion_capture.py` (real wheel scrolling,
hover, frame-by-frame filmstrips, and the CSS timings each site actually uses). Guidance, not instructions.
House rule stays: calm, 600–1200 ms, in-out easing, nothing bouncy. Where a reference is snappier, slow it about 1.5×.

## What each site does

| Site (award) | Motion worth knowing |
| --- | --- |
| temrysh.com (Nominee, Dec 2026) | One viewport, four scenes stepped by wheel. Scene change about 2.0 s: copy fades, headline blurs out (0.45–0.55 s, ease-in), object travels and morphs, new headline goes blurred → sharp (blur 0.9 s, transform 1.0 s, `cubic-bezier(0.16,0.8,0.2,1)`). Rail ticks change height in 0.45 s. SVG strokes draw via dashoffset in 0.8 s |
| ecolinearstudio.com (Honorable Mention, Aug 2026) | Intro order: grid and registration brackets (0.3 s) → outlines stroke on (about 0.47 s) → fills fade (0.54 s) → images. Clip-path wipes 0.65 s `cubic-bezier(.76,0,.24,1)`. Pinned text where each word swaps from a placeholder bar, scrubbed 30–60 px per word, with an orange crosshair tracking the current word. CAD crosshair cursor with live X/Y readout. Labels scramble for 450–600 ms |
| serhiirohachov.com (Nominee, Dec 2026) | Intro 1.7 s ending in a clip-path wipe (0.64 s). The row at viewport centre activates: padding grows, description expands (0.64 s `cubic-bezier(.22,1,.36,1)`), other rows dim |
| siman.li (Nominee, Dec 2026) | Line drawing complete at load with slow ambient loops (2.5–4.4 s). Headline types and retypes at about 80 ms per character. Rows fade and rise 0.9 s `cubic-bezier(.22,.61,.36,1)`. Preview with corner-tick brackets follows the active row |
| elliott.mangham.dev (SOTD, Dec 2025) | Words rise from a mask, 0.6 s `cubic-bezier(.16,1,.3,1)`. Loader labels become the metadata column headers |
| casamomo.at (SOTD, 2 Dec 2026) | Headline words go 25% → 100% opacity, scrubbed about one word per 25–40 px. Image card grows 66% → full bleed, radius 80 px → 0, over 0.75 viewport |
| pda.archi (SOTD, 5 Dec 2026) | Full-bleed image scales to about a third of the width over 600 px of scroll while the headline fades word by word. `transform 0.7–1 s cubic-bezier(.23,1,.32,1)` |
| polpharmabiologics.com (SOTD, 25 Nov 2026) | Glass sphere splits into two over about 330 px of scroll, scrubbed; uses CSS sticky, not pins |
| kyh.io (Nominee, Dec 2026) | Digit clock: each digit is a 0–9 column in a 1 em window; only changed digits roll, about 0.28 s |
| olhalazarieva.com (SOTD, Oct 2025) | Giant headline shrinks into the header on scroll (0.6 s). Counter 0–100% that slows at the end |
| pacomepertant.com (SOTD, Jun 2026) | Orb with one tagline; after entering, the orb docks into a corner in 0.8 s |

Flow references (not awwwards): Ciechanowski "Airfoil" (about 16 streaklines from a rake on the left, a dot at each
head, static pressure contours and outline) and earth.nullschool.net (1 px trails, 5 px long where slow and 40 px
where fast, static colour field; alpha multiplied by about 0.97 per frame).

## Settings adopted for this site

| Component | Motion |
| --- | --- |
| Intro | About 2 s. Monolith fades in 1.2 s; name per line from a mask with blur 8 → 0, 1.1 s `power2.inOut`, stagger 0.12 s, starting at 0.4 s; metadata last |
| Section titles | Blur 10 → 0, opacity 0 → 1, y 24 → 0, 0.9 s, per line, stagger 0.1 s, at `top 75%`, once |
| Lead paragraphs | Words 25% → 100% opacity, scrubbed with scroll |
| Work entries | Fade and rise 16 → 0 on enter; plates draw on enter |
| Plates | Registration ticks → outer outline (0.9 s) → inner and hidden edges (0.6 s, 0.08 s stagger) → dimension lines (0.4 s) → labels. About 2.2 s, at `top 75%`, once |
| Flow scene | Pinned, scrub about 1. Outline, fade through white to plan view, streamlines, then particles. Trail alpha kept per frame 0.90–0.93; inlet 60–90 px/s, throat 180–260 px/s at 1440 wide; 600–800 particles; orange only above 80% of peak speed |
| Chart cursor | Follows the pointer with 0.35 s smoothing, never snaps, live mono readout |
| Counters | Digit columns roll, 0.9 s `power2.inOut` per digit, 0.05 s stagger from the right, at `top 80%`, once |
| Chapter rail | Active tick 8 → 24 px in 0.6 s; chapter name slides out of a mask |
| Monolith | State blended continuously with scroll position between chapters, not stepped |
| Links | Underline grows from the left in 0.6 s, leaves to the right in 0.4 s |
| Footer | Hairline draws left to right 1.2 s; name per character from a mask, 1.2 s, stagger 0.03 s; slight parallax |
| Smooth scroll | Lenis `lerp 0.09`, `wheelMultiplier 0.9` |
