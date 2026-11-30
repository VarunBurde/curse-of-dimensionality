# Curse of Dimensionality: Ananta

Browser puzzle game climbing 0D → 11D → 0D. TypeScript + Three.js (custom GLSL), procedural
Web Audio, peer-to-peer co-op over WebRTC via `trystero` (no server). Vite build, Vitest tests.

## Commands

- `npm run dev` — dev server at http://localhost:5173
- `npm test` — Vitest (node env, `tests/**/*.test.ts`)
- `npm run build` — `tsc --noEmit` then `vite build` into `dist/`
- Before calling work done: `npm test && npm run build` (CI runs both; push to `main` deploys to GitHub Pages)

## Layout

- `src/main.ts` — bootstrap: wires StageDirector, renderer, HUD, audio, co-op session
- `src/core/` — pure game logic (stages, goals, roles, powers, senses, N-D math, progress). Keep it DOM/Three-free so it stays testable
- `src/chambers/` — one controller per dimension stage (`Chamber<N>D_*.ts`)
- `src/overworld/` — hub island, gates, guide script, ability rules
- `src/net/` — `CoopSession` (rooms/peers), `SharedWorld` (synced state patches), `CoopCompanions`
- `src/render/`, `src/shaders/` — post pipeline, environment, GLSL strings
- `src/entities/`, `src/ui/` — scene objects and DOM HUD/cards
- `tests/` — unit tests for `core/`, `net/`, `overworld/` logic
- `docs/STORY.md` — narrative/lore; `public/assets/CREDITS.md` — third-party asset licences (update when adding assets)

## Conventions

- Co-op: every player must have a meaningful part in each puzzle (see `core/Roles.ts`, `core/TeamParts.ts`); test both solo and co-op paths when touching puzzles or `net/`
- Watch per-frame allocations in render loops (recent lag fix); reuse vectors/objects
- Never commit `.env*` (TURN credentials live there and in repo secrets)
