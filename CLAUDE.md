# Curse of Dimensionality: Ananta

Browser puzzle game climbing 0D → 11D → 0D. TypeScript + Three.js (custom GLSL), procedural
Web Audio, peer-to-peer co-op over WebRTC via `trystero` (no server). Vite build, Vitest tests.

## Commands

- `npm run dev` — dev server at http://localhost:5173
- `npm test` — Vitest (node env, `tests/**/*.test.ts`)
- `npm run build` — `tsc --noEmit` then `vite build` into `dist/`
- Before calling work done: `npm test && npm run build` (CI runs both; push to `main` deploys to GitHub Pages)

## Conventions

- Keep `src/core/` DOM/Three-free so it stays testable
- Update `public/assets/CREDITS.md` when adding assets; story and lore live in `docs/STORY.md`
- Co-op: every player must have a meaningful part in each puzzle (see `core/Roles.ts`, `core/TeamParts.ts`); test both solo and co-op paths when touching puzzles or `net/`
- Watch per-frame allocations in render loops (recent lag fix); reuse vectors/objects
- Never commit `.env*` (TURN credentials live there and in repo secrets)
