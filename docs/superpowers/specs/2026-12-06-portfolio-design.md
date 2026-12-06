# Portfolio site design: "ghost light" engineer's record

Date: 2026-12-06. Status: awaiting owner approval. Aesthetic source: `refs/MOODBOARD.md`.

## Goal

A single-page portfolio for Justin Mak that presents four work experiences, two projects and a
"beyond engineering" chapter. Every experience carries a self-drawing line illustration made in the browser.
The page follows the Fantôme × Mariko Mori moodboard: paper white, thin ink, one orange accent, one luminous object.

## Research inputs

Three Opus 5.5 design agents studied award-winning sites, then a second pass read awwwards.com directly
(Sites of the Day, Portfolio Honors, and the portfolio, developer, minimal and illustration listings, on 2026-12-06)
plus 18 detail pages, and screenshotted eight of the live sites. awwwards.com refuses headless browsers, so its own
pages were read with the plain fetch tool and only the winners' sites were opened in a browser.

| Idea taken                                                                                                                                          | Awwwards entry                                       | How it is adapted here                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| One object that changes state through named scroll scenes; headline resolves from blur between scenes; tick rail on the right edge naming the scene | Artem Gavrysh, Product Engineer (Nominee, Dec 2026)  | The monolith is the same object all the way down but shifts state per chapter. Chapter rail on the right. Inverted to paper white |
| "Work plates with numbered callouts"                                                                                                                | Artem Gavrysh                                        | Every illustration is a plate: FIG. number, numbered callouts tied to the bullets                                                 |
| Line drawing as the hero language, driven by live time and weather; a live personal counter; mono CV table at the end                               | Siman Li (Nominee, Dec 2026)                         | Line art is the site's only imagery. Time of day drives the monolith. A compact mono table closes the page (education, skills)    |
| Numbered rows with a hairline, small right-aligned meta; city and live clock in the nav; contact as a four-column strip                             | Serhii Rohachov (Nominee, Dec 2026; paper `#F2F2F0`) | Work rows 01–04; Waterloo clock in the header; contact strip                                                                      |
| Paper and near-black palette (`#ECEAE5` / `#161616`), KPI widget, before/after slider                                                               | PDA Architecture (Site of the Day, 5 Dec 2026)       | Confirms the palette. GoNano coating gets a draggable uncoated / coated comparison                                                |
| One "controlled variation" system governing every element of a science brand                                                                        | Polpharma Biologics (Site of the Day, 25 Nov 2026)   | One drawing grammar (stroke, dash, callout, one orange element) varied per experience                                             |
| Headline scroll animation with quiet, warm minimalism                                                                                               | Casa Momo (Site of the Day, 2 Dec 2026)              | Section titles develop line by line on scroll                                                                                     |
| One-sentence identity beside a single orb                                                                                                           | Pacôme Pertant (Site of the Day, 9 Jun 2026)         | Hero                                                                                                                              |
| Dense metadata strip; metrics footnoted honestly                                                                                                    | Elliott Mangham (Site of the Day, 2 Dec 2025)        | Fact row under the hero; every number captioned with what it counts                                                               |
| Featured stories plus a plain full index                                                                                                            | Jesper Landberg (Site of the Day, 29 Sep 2026)       | Work entries in depth, everything else in the closing table                                                                       |
| Coded section labels, giant-name footer                                                                                                             | Olha Lazarieva (Site of the Day, 2 Oct 2025)         | `03 / WORK` labels, footer                                                                                                        |
| Lines that draw on scroll with CAD annotations                                                                                                      | ecoLINEAR Studio (Honorable Mention, Aug 2026)       | Dimension lines and registration ticks on plates                                                                                  |

Not from awwwards, used for the flow scene only: Ciechanowski's "Airfoil" and earth.nullschool.net.

Most current winners are dark (Gavrysh, Lebedev, Landberg, Casa Momo). We take their structure and pacing, not
their palette. Avoided on purpose: loaders and "enter" gates, card grids, marquees, device mockups, logo walls,
bouncy easing, saturated gradients, a second glowing object, pure black fields.

## Page structure (one route, single column)

1. **Hero.** "Justin Mak" in the display face, running off the right edge. One line: "Nanotechnology engineer.
   Materials, hardware, software." The monolith sits right of centre, partly behind the type. Header: name, local
   Waterloo time, three text links.
2. **About.** Metadata strip (Based / Studying / Now / Building / Contact), then two or three sentences of large prose.
3. **Work 01–04**, newest first. Each entry: numeral, role, company, place, dates, one provenance line, the résumé
   bullets, one headline metric, one illustration.
   - 01 GoNano, AI/ML Advanced Materials Engineer
   - 02 DiaMonTech, Software Engineer
   - 03 AeroCardia, Embedded Systems / R&D Engineer (the pinned showcase scene)
   - 04 Purolator, Data Scientist / Data Analyst
4. **Projects.** Olevius (wearable blood pressure monitor, paper in progress) and TextInk (link to textink.ca,
   110+ users, 10+ paying).
5. **Beyond engineering, chapter (2).** 3.4M views in 3 months, 2 UGC brand partnerships, TextInk as a business.
   One numeral per screen with a caption.
6. **Contact.** Email large, a four-column strip (email, GitHub, LinkedIn, location), a compact mono table for
   education and skills, then the giant-name footer. No phone number on the page.

A chapter rail on the right edge (ticks plus the current chapter name) and a fixed "03 / 06" label give wayfinding.

The existing Convex guestbook is removed from the page (the backend package stays untouched).

## Illustrations

All are inline SVG line art, 1px non-scaling ink strokes, hidden edges dashed, one orange element each.
Each draws itself on entering the viewport and then idles slowly.

| Entry                 | Drawing                                                                                                             | Motion                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| AeroCardia flow meter | Redrawn from the owner's CAD screenshot: isometric, side and top outlines of the twin-channel tube, hopper and base | Pinned scene. Outline draws, view changes fade through white, then a flow simulation runs                    |
| AeroCardia monitor    | Handheld outline with leader lines to CO₂, O₂, SpO₂ and pressure sensors                                            | Four small live traces, Bluetooth arcs breathing                                                             |
| GoNano coating        | Shingle cross-section with the coating as one orange line; FTIR carbonyl-index chart to 1,500 h                     | Chart scrubbed by scroll; coated curve rises 25% less. A draggable divider compares existing and new coating |
| GoNano flow meter     | Turbine rotor with pulse dots and a L/min readout                                                                   | Idle loop                                                                                                    |
| GoNano leads          | Pipeline line whose dot density grows, counter 50 → 800                                                             | On enter                                                                                                     |
| DiaMonTech            | Scope panel: frequency sweep, filtered overlay, PWM square wave, scan cursor                                        | Draw on enter, cursor idles                                                                                  |
| Purolator             | Hairline street grid; naive route in grey, optimised route in orange, charging node                                 | Scrubbed by scroll                                                                                           |
| Olevius               | Wrist outline with fibre loop; pulse waveform with systolic and diastolic ticks                                     | Monitor-style redraw loop                                                                                    |
| TextInk               | Typed mono text replaced by single-stroke handwriting drawn in stroke order                                         | On enter, then cycles                                                                                        |

### The flow simulation ("ANSYS-like", no WebGL)

No ANSYS result files exist on this machine, so the simulation is computed in the page from a quasi-1D model.
A channel is a centre line `yc(x)` and width `w(x)`. Streamline `s ∈ [-1, 1]` is `y = yc(x) + s·w(x)/2`.
Speed follows continuity, `u ∝ 1/A(x)`, with a wall profile `(1 − s²)^(1/7)`. On a 2D canvas clipped to the outline:

- 12–16 hairline streamlines;
- up to 800 particles moving along them at `u`, with fading trails;
- a velocity contour, paper → faint opal → orange only at the throat;
- a ΔP readout from Bernoulli and the mass-flow formula, in mono labels.

The caption states that this is an illustrative model, not exported solver output. If the owner supplies real ANSYS
images or video later, they replace or sit beside it.

## Visual system

- **Colour:** paper `#F7F6F3`, ink `#111`, accent `#E8642C`. Light only; the current dark mode is removed.
- **Type:** Google Sans Flex (OFL, self-hosted variable subset) at width 151, weight 100 for display; the same family
  at normal width for body; Martian Mono for labels. Scale as `clamp()` tokens: display, title, body, label.
- **Monolith:** one canvas with a hand-written fragment shader: capsule SDF, fresnel, thin-film opal hue.
  Cursor speed raises its glow, time of day sets the hue, and each chapter gives it a state (hero: full and bright;
  work: dim and narrow at the edge; beyond: wider and warmer; contact: bright again). It is one fixed object throughout. Falls back to layered CSS
  gradients without WebGL. Pauses off-screen.
- **Grain:** fixed SVG turbulence layer at about 7% opacity.
- **Reveal:** text and figures develop out of white (opacity, blur, brightness), 600–1200 ms, sine/power2 in-out.
- **Quiet details:** orange underline that grows on link hover, counters that run once, fixed section index.

## Code structure (`apps/web/src`)

- `content.ts`: all copy and data (experiences, projects, stats, links). Components hold no copy.
- `components/`: `Hero`, `About`, `Work`, `WorkEntry`, `Projects`, `Beyond`, `Contact`, `Monolith`, `ChapterRail`, `SectionIndex`,
  `Counter`, `Reveal`.
- `illustrations/`: one file per drawing, plus `FlowScene` and `flowModel.ts` (pure functions for the channel
  geometry and velocity, no DOM).
- `lib/motion.ts`: existing GSAP and Lenis setup, plus DrawSVG and MotionPath registration and a shared
  draw-on-enter helper.
- No new runtime dependencies apart from the two font packages.

## Accessibility and performance

- `prefers-reduced-motion`: every drawing shows its finished state, counters show final values, no loops, no Lenis.
- Each illustration has a text alternative; all facts are in real text, not in drawings.
- One animation loop through `gsap.ticker`; canvases pause when off-screen or the tab is hidden; DPR capped at 2.
- Works at 390px wide: single column, illustrations scale, the pinned scene becomes a normal stacked sequence.

## Verification

`bun run typecheck && bun run lint && bun run build`, then `bun run browse --full` for desktop and mobile
screenshots and a clean console.

## Out of scope

Separate case-study routes, a CMS, blog, the guestbook, photos of the owner (none supplied), real ANSYS exports.

## Open points for the owner

1. LinkedIn could not be read (it refuses unauthenticated requests), so content comes from the résumé only.
2. Contact email shown: the uwaterloo.ca address from the résumé.
3. Social handles and brand names for the content chapter are not known; the chapter shows numbers only until supplied.
