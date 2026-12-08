# refs

Reference material for this project. Nothing here ships: no app imports it, and Biome does not lint it.

| File | What |
| --- | --- |
| `MOODBOARD.md` | **Start here.** The site's one aesthetic (Fantôme × Mariko Mori): picks and what each means for the design |
| `fantome-mori.md` | Full generated list for that aesthetic: web search, image search, video, Wikipedia, Are.na, papers |
| `perfume.md` | Generated list for the earlier Perfume direction (its moodboard is in `archive/`) |
| `hikaru-utada.md` | Hand-written: references added by hand |
| `images/<topic>/` | Commons images from the script (credits in `ATTRIBUTION.md`) and images added by hand |
| `images/<topic>/web/` | Image-search results (copyrighted). **Local only, gitignored**; re-run the script to fetch them |
| `data/<topic>.json` | Raw results behind the lists |
| `queries.toml` | The searches. Edit, then `bun run refs` to regenerate (or `bun run refs perfume` for one topic) |

The generated lists are rewritten on every run; put hand-written notes in `MOODBOARD.md` or a new file.
Committed images are freely licensed (Commons) or were added by hand (like the Fantôme cover).
Image-search results stay on your machine. To keep a junk result out, add a fragment of its file name to
`[skip_images]` in `queries.toml`. Web and image search use Bing/Google/Yahoo through the `ddgs` package, and those
engines sometimes rate-limit, so a run can return fewer results than the last one.
