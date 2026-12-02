# Dimension Dial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On Earth, `[` and `]` turn the village through 0D–11D. Each dimension changes the look, one rule of play, and what certain siddhis do.

**Architecture:** Each dimension has two parts. A **rule lens** (pure, node-testable, in `src/earth/dims/rules/`) decides movement, reach and extra siddhi effects. A **look** (Three.js, in `src/earth/dims/looks/`) decides where and how each thing and the static village are drawn. `Earth.ts` holds the current dimension, filters input and positions through the rule, and routes events with the rule's reach. `EarthArt.update` draws through the look and blends between two looks for 0.6 s on a switch.

**Tech Stack:** TypeScript, Three.js, Vitest (node env), Vite.

**Spec:** `docs/superpowers/specs/2026-12-02-dimension-dial-design.md`

## Global Constraints

- `src/siddhi/` and the island (`src/overworld/Overworld.ts`) are not modified. Every rule is applied from Earth's side.
- Rule files import no Three.js and no DOM. Positions are plain `{ x: number; z: number }`.
- No per-frame allocations in `Earth.update`, `EarthArt.update`, rule `update`/`allowed`, or look `pose`. All per-thing lens state is preallocated when a lens is first entered.
- Earth always starts in 3D. Dial keys: `BracketLeft` steps down, `BracketRight` steps up, clamped to 0..11. One step per key press.
- Leaving a dimension never traps the hero: after a switch, if the position isn't allowed or walkable, move the hero to the nearest allowed, walkable spot (search outward in rings of 0.5 up to 20).
- The project 2 behaviour in 3D is unchanged; all 169 existing tests keep passing.
- **6D rule** (it clarifies the spec): an uncollapsed thing can't be reached by siddhis except Echo and Far Sight, which collapse the nearest thing within reach. Second Self un-collapses the nearest collapsed thing. Collapsed things block movement in 6D.
- `npm test && npm run build` pass at the end of every task. Commit each task on the feature branch.

## Review Focus

1. **Stuck after a switch.** Switching from 11D or 8D while inside a wall or the river must land the hero on a walkable spot. Pinned by Task 3's `never stuck` test.
2. **0D and 1D movement leaking through.** Input filtering must hold even with the touch or injected keys the kit reads. Pinned by Task 3's `0D hero does not move` and `1D hero keeps thread z` tests (they hold the keys for 1 s).
3. **The switch firing several times on one press.** Pinned by Task 3's `one step per press` test.
4. **10D freeze hiding reactions.** Frozen things must still react to a siddhi you use. Freezing stops wandering and animation advance, not `react`. Pinned by Task 2's 10D test.
5. **Ghost meshes leaking.** The 6D ghost clones are created once and disposed in `EarthArt.dispose`. Pinned by Task 5's dispose test (scene child count is unchanged after enter → 6D → dispose).

---

### Task 1: Rule interface and the stateless lenses (0D, 1D, 2D, 3D, 7D, 8D, 9D, 11D)

**Files:**
- Create: `src/earth/dims/Rule.ts`, `src/earth/dims/rules/stateless.ts`, `src/earth/dims/index.ts`
- Test: `tests/dimRules.test.ts`

**Interfaces:**
- Produces in `Rule.ts`:
  ```ts
  export type Dim = 0|1|2|3|4|5|6|7|8|9|10|11;
  export interface MoveBody { size: 'normal'|'tiny'|'giant'; hopT: number; flyT: number; diveT: number; sitting: boolean; farsight: boolean; speed: number }
  export interface RuleCtx { things: readonly EarthThing[]; hero: P; now: number; toast(msg: string): void; fire(id: SiddhiId, at: P, reach: number): void }
  export type Relax = 'none' | 'water' | 'solids-slow' | 'all';
  export interface Rule {
    readonly dim: Dim; readonly name: string; readonly blurb: string; readonly arriveToast: string;
    enter(things: readonly EarthThing[], hero: P): void;       // on switching to this dim
    filterMove(move: { x: number; z: number }): void;            // mutate in place
    relax: Relax;                                                // loosens Earth's 3D walkable/collide
    allowed(x: number, z: number, body: MoveBody, ctx: RuleCtx): boolean; // checked after each move; false → revert
    reach(id: SiddhiId, base: number): number;
    reachable(thing: EarthThing, body: MoveBody): boolean;
    hopScale: number; flyScale: number;
    thingsLive(body: MoveBody): boolean;                         // false → things don't wander/animate (10D)
    rainbowAnywhere: boolean;
    onSiddhi(id: SiddhiId, ctx: RuleCtx, body: MoveBody): void;  // extra effects
    update(dt: number, ctx: RuleCtx, body: MoveBody): void;
    snapHero?(hero: P): void;                                    // e.g. 1D puts the hero on the thread
  }
  export const BASE_RULE: Omit<Rule, 'dim'|'name'|'blurb'|'arriveToast'>; // the 3D behaviour: no-ops, relax 'none', allowed true, reach = base, reachable true, scales 1, thingsLive true
  ```
- Produces in `stateless.ts`: `rule0D, rule1D, rule2D, rule3D, rule7D, rule8D, rule9D, rule11D: Rule`, with these values:
  - **0D:** `filterMove` zeroes the move. `reach` is `Infinity` for every id. `onSiddhi('pulse' | 'samadhi')` fires that id at every thing.
  - **1D:** `THREAD_Z = HERO_START.z`. `filterMove` zeroes `z`. `snapHero` sets `z = THREAD_Z`. `allowed` is false when a thing (not following) has `|thing.pos.x − x| < thing.radius + 0.4` and `hopT < 0`.
  - **2D:** `allowed` is false inside any `SOLIDS` disc or within 0.4 of a `WALLS` segment unless `hopT >= 0`, whatever the size, dive or flight state.
  - **3D:** `BASE_RULE`.
  - **7D:** `hopScale` 3, `flyScale` 2.
  - **8D:** `relax 'solids-slow'`.
  - **9D:** `relax 'water'`. `onSiddhi('pulse')` moves every thing within reach (7) 3 units toward the hero, without leaving bounds or entering water.
  - **11D:** `relax 'all'` and `rainbowAnywhere` true.
- Produces in `index.ts`: `export const RULES: Rule[]`, indexed by dim (Task 2 adds 4, 5, 6 and 10; until then those slots use `BASE_RULE` with their names), and `export function ruleFor(d: Dim): Rule`.

- [ ] **Step 1: Write failing tests:**
  - `RULES has 12 entries, dims 0..11, unique names`.
  - `0D zeroes movement and has infinite reach`.
  - `1D keeps only x and blocks at a thing unless hopping`.
  - `2D blocks a tiny, diving hero in a solid but lets a hopping one through`.
  - `7D hopScale 3, flyScale 2`.
  - `8D relax solids-slow`.
  - `9D relax water, and pulse pulls a thing 3 closer`.
  - `11D relax all, rainbow anywhere`.
  - `3D equals BASE_RULE behaviour`.
- [ ] **Step 2:** Run `npx vitest run tests/dimRules.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(dims): rule lenses for 0D, 1D, 2D, 3D, 7D, 8D, 9D, 11D`.

### Task 2: The stateful lenses (4D, 5D, 6D, 10D)

**Files:**
- Create: `src/earth/dims/rules/stateful.ts`
- Modify: `src/earth/dims/index.ts` (slot them in)
- Modify: `docs/superpowers/specs/2026-12-02-dimension-dial-design.md` (the 6D row's Rule cell gets the Global Constraints wording)
- Test: `tests/dimRules.test.ts`

**Interfaces:**
- Consumes: Task 1's `Rule`, `BASE_RULE`, `RuleCtx`, `MoveBody`.
- Produces: `rule4D, rule5D, rule6D, rule10D`, plus read-only state the looks need:
  - **4D:**
    - `wOf(thing): -1|0|1` is deterministic by spawn index (`i % 3 − 1`).
    - `heroW(body)`: Tiny −1, normal 0, Giant +1.
    - `reachable(t)` is `wOf(t) === heroW || body.farsight || blinkT > 0`. `onSiddhi('blink')` sets `blinkT = 1.5`, which counts down in `update`.
    - `reach` returns 0 for unreachable things. Earth also filters events by `reachable`.
  - **5D:**
    - `reach('rewind' | 'timefold')` is `Infinity`.
    - `trail(thing): readonly P[]` is a ring buffer of the last 8 positions, sampled every 0.25 s and preallocated on `enter`.
  - **6D:**
    - `collapsed(thing): boolean` (all false on `enter`).
    - `versionOffset(thing, v: 0|1|2): P` is a fixed offset of up to 0.8 per version.
    - `chosen(thing): 0|1|2`.
    - `reachable(t)` is `collapsed(t)`.
    - `onSiddhi('echo' | 'farsight')` collapses the nearest uncollapsed thing within 7 (choosing a version by a deterministic hash) and fires a `look` reaction on it.
    - `onSiddhi('twin')` un-collapses the nearest collapsed thing.
    - `allowed` is false inside a collapsed thing's radius + 0.4.
  - **10D:**
    - `thingsLive(body)` is `body.sitting || body.speed < 2`.
    - `reach('samadhi' | 'petalwind')` is `Infinity`.
    - `breath(now): number` is a 0..1 value with a 6 s period.

- [ ] **Step 1: Write failing tests:**
  - `4D: Tiny reaches only w −1 things; Blink reaches all for 1.5 s; Far Sight reaches all`.
  - `5D: rewind reach infinite; the trail fills to 8 after 2 s of updates`.
  - `6D: nothing reachable on enter; echo collapses the nearest one; twin un-collapses; a collapsed thing blocks`.
  - `10D: things don't live while walking fast, live while sitting; a frozen thing still reacts when fired` (call `thing.react` directly and get non-null).
  - `every dim's rule differs from 3D in at least one answer` (coverage over all 12).
- [ ] **Step 2:** Run `npx vitest run tests/dimRules.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; edit the spec's 6D row.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(dims): 4D, 5D, 6D and 10D lenses`.

### Task 3: Earth turns the dial (rules wired in, HUD dial)

**Files:**
- Modify: `src/earth/Earth.ts`
- Modify: `index.html` (an `#earth-dial` element inside `#ow-hud`: 12 tick labels, a name and a blurb line, hidden off Earth), `src/style.css` (dial styles in the game's look)
- Test: `tests/earthController.test.ts`

**Interfaces:**
- Consumes: `RULES`, `ruleFor`, `Rule` (Tasks 1–2).
- Produces:
  - `Earth.dim: Dim` (read-only getter).
  - `Earth.setDim(d: Dim): void`, which switches, calls `rule.enter` and `snapHero`, resolves a stuck hero, toasts `arriveToast`, updates the dial DOM, and tells the art (`art.setLook`, Task 4; until then it's a no-op).
  - `Earth.lookBlend: number` (0→1 over 0.6 s after a switch).
- Behaviour:
  - **Keys:** `BracketLeft` and `BracketRight` in `justPressed` step the dial.
  - **Input filter:** before `kit.update`, copy the movement keys into a scratch `InputState` whose `keys` is a reused `Set`. Turn the held direction keys into a move vector, run `rule.filterMove`, and set only the keys that survive. Pass that to the kit. Other fields are passed by reference.
  - **Position check:** save the hero position before `kit.update`. Afterwards, if `!rule.allowed(...)`, restore it.
  - **7D:** while `hopT >= 0`, apply an extra `vel·dt·(hopScale−1)` through `kit.resolveMove`. While `flyT > 0`, add back `dt·(1 − 1/flyScale)` to `flyT`.
  - **Relax:** `walkable` and `collide` apply the rule's relax.
    - `water`: water is walkable.
    - `solids-slow`: `collide` skips `SOLIDS` and `WALLS`, and the hero's velocity is halved while inside one.
    - `all`: no collision; walkable is just `inBounds`.
  - **Events:** use `rule.reach(id, 7)` and skip things that aren't `rule.reachable`. After the kit runs a pressed id, call `rule.onSiddhi`. Call `rule.update` each frame.
  - **10D:** things only `update` (wander, follow, advance their animation) while `rule.thingsLive(body)`.
  - **Rainbow:** it also triggers away from the mango when `rule.rainbowAnywhere`.
- [ ] **Step 1: Write failing tests:**
  - `starts in 3D`.
  - `one step per press` (holding `]` across frames: `justPressed` only on the first frame gives one step).
  - `clamps at 0 and 11`.
  - `0D hero does not move` (hold `KeyW` 1 s).
  - `1D hero keeps thread z` (hold `KeyW` and `KeyD` 1 s).
  - `never stuck` (put the hero inside a `SOLIDS` disc in 11D, `setDim(3)`, and the hero is walkable and outside every solid).
  - `9D walks on the river without lightness` (remove `lightness` from `kit.abilities`).
  - `4D Tiny press reaches only w −1 things` (the router delivers to none at other W).
  - `the dial DOM shows the current dim`.
- [ ] **Step 2:** Run `npx vitest run tests/earthController.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(earth): the dimension dial turns Earth's rules`.

### Task 4: Looks, part 1: blend, cameras, and 0D–3D

**Files:**
- Create: `src/earth/dims/looks/Look.ts`, `src/earth/dims/looks/low.ts`
- Modify: `src/earth/EarthArt.ts` (draw things and the static village through the active look, blending), `src/earth/Earth.ts` (camera modes, `art.setLook`)

**Interfaces:**
- Produces in `Look.ts`:
  ```ts
  export interface ThingPose { x: number; y: number; z: number; scale: number; opacity: number; visible: boolean }
  export interface StaticPose { sx: number; sy: number; sz: number; ox: number; oz: number; opacity: number }
  export type CameraMode = 'follow' | 'side' | 'top' | 'point';
  export interface Look {
    readonly dim: Dim; readonly camera: CameraMode;
    poseThing(thing: EarthThing, idx: number, hero: P, rule: Rule, now: number, out: ThingPose): void;
    poseStatic(hero: P, rule: Rule, now: number, out: StaticPose): void;
    tint?(now: number, out: THREE.Color): boolean; // optional sky/ambient tint
  }
  export const LOOKS: Look[]; // by dim; Task 4 fills 0–3 and uses the 3D look for the rest
  ```
- `EarthArt.setLook(from: Look, to: Look, k: number)` stores the pair. `update` computes the pose from both into two preallocated `ThingPose` per thing, lerps by `k`, and applies the result to the mesh group (position, uniform scale, and material opacity through a cached per-rec opacity setter, with no per-frame traversal allocation). It does the same for the static root.
- **Looks:**
  - **0D (`point`):** every pose goes to the hero position, scale → 0.05 and opacity 1, with a large bright glow at the hero. The static village has scale 0.02 around the hero.
  - **1D (`side`):** thing `z` → `THREAD_Z` and `y` is kept. The static village has `sz` 0.02 around `THREAD_Z`, so it is a thin strip. The camera looks along +z from the side.
  - **2D (`top`):** `sy` 0.02 for the static village, and things get `y` 0 with scale y squashed (a uniform-scale fallback is OK). The camera looks straight down.
  - **3D (`follow`):** identity.
- **Cameras:** `Earth.updateCamera` blends between the camera offsets of the two looks by `lookBlend`, using reused vectors.
- [ ] **Step 1:** Implement.
- [ ] **Step 2: Test** in `tests/earthController.test.ts`: `0D look puts every thing at the hero` (after `setDim(0)` and 0.7 s of updates, every thing mesh is within 0.1 of the hero in x and z). `1D look puts every thing on the thread`.
- [ ] **Step 3:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(earth): dimension looks for 0D to 3D, with blended switching`.

### Task 5: Looks, part 2: 4D–11D, and a playthrough

**Files:**
- Create: `src/earth/dims/looks/high.ts`
- Modify: `src/earth/EarthArt.ts` (6D ghost clones, 5D trail sprites), `src/earth/dims/looks/Look.ts` (`LOOKS` complete)
- Test: `tests/earthController.test.ts`

**Interfaces:**
- Consumes: Task 2's read-only state (`wOf`, `heroW`, `trail`, `collapsed`, `versionOffset`, `chosen`, `breath`).
- **Looks:**
  - **4D:** things at another W get scale 0.6 and opacity 0.25. With Far Sight on, all show at full size.
  - **5D:** each living thing draws up to 8 fading trail sprites at its `trail` positions (the sprites come from a pool created on the first 5D entry).
  - **6D:**
    - Each thing gets 2 ghost clones (created on the first 6D entry; geometry and material are shared but opacity needs separate materials, so clone the materials once).
    - Uncollapsed things show all 3 versions at `versionOffset`, at opacity 0.45.
    - Collapsed things show only `chosen`, solid.
  - **7D:** things bob up 0.3–0.8.
  - **8D:** the static village wobbles (`sx`/`sz` ± 0.02 sine).
  - **9D:** the river material turns glassy (a tint) and lamps glow blue. These are state toggles on the look switch, not per-frame allocations.
  - **10D:** everything scales by `1 + 0.06·breath(now)`, and the tint cycles.
  - **11D:** things become additive glow points (meshes hidden, glows shown) and the static village opacity is 0.15 on a dark tint.
- `EarthArt.dispose` disposes the ghost clone materials and the trail pool.
- [ ] **Step 1:** Implement.
- [ ] **Step 2: Test:**
  - `enter → setDim(6) → dispose leaves the scene child count unchanged`.
  - `4D far-W things are faded` (opacity < 0.5 after the blend).
  - `6D collapsed thing shows one version`.
- [ ] **Step 3:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Manual playthrough** (if no browser can be driven, write it as a checklist for the user). In `npm run dev`, with `localStorage.setItem('cod.earthUnlocked','1')`:
  - Walk on Earth and step `]` and `[` through all 12 dimensions.
  - In each one, try its rule and its siddhis from the spec table.
  - Watch the frame time in 6D and 11D.
  - Leave from 11D while standing inside a house: the hero lands outside.
- [ ] **Step 5:** Commit `feat(earth): dimension looks for 4D to 11D`.
