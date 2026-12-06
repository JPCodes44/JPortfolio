# JPortfolio

Simple Bun monorepo for my portfolio site.

| Path                        | What                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| `apps/web`                  | Vite 8 + React 19 (React Compiler) + Tailwind 4 + GSAP 3.15 (ScrollTrigger, SplitText) + Lenis |
| `packages/backend`          | Convex schema and functions, exported as `@repo/backend/api`                                   |
| `scripts/browse.py`         | Python + Playwright: screenshots the site and reports console errors                           |
| `scripts/motion_capture.py` | Python + Playwright: scrolls and hovers a page, writes filmstrips, video and animation timings |

Type checking uses **TypeScript 7** (the Go-native `tsc`). Lint/format uses **Biome**.

## Setup

```sh
bun install
cd packages/backend && CONVEX_AGENT_MODE=anonymous bunx convex dev --once && cd ../..
#   ^ local Convex backend, no account needed. Use `bunx convex dev` instead to log in and use the cloud.
echo "VITE_CONVEX_URL=http://127.0.0.1:3212" > apps/web/.env.local   # value = CONVEX_URL in packages/backend/.env.local
bun run dev                  # web (http://localhost:5180) + convex, in parallel
```

## Commands

```sh
bun run dev          # everything
bun run build        # production build of the web app
bun run typecheck    # tsc 7 across workspaces
bun run lint         # biome check
bun run format       # biome fix
bun run browse       # screenshots of localhost:5180 into ./screenshots
```

First time using `browse`: `uv run --with playwright playwright install chromium`.
