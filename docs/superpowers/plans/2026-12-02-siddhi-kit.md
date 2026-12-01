# Siddhi Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the hero's body and every siddhi (26 abilities and the boon keys) out of `Overworld.ts` into a `SiddhiKit` that talks to any world through a `SiddhiWorld` interface, with the island playing exactly as before.

**Architecture:** `SiddhiKit` owns a plain `SiddhiBody` state object, the per-frame movement and collision driver, every power action, its cooldowns, and the power-effect visuals. `Overworld` implements `SiddhiWorld` (ground, collision, what powers hit, places, hearts) and keeps the map, wisps, villagers, hero mesh animation, camera, HUD and minimap, reading hero state from `kit.body`.

**Tech Stack:** TypeScript, Three.js, Vitest (node env).

**Spec:** `docs/superpowers/specs/2026-12-02-siddhi-kit-design.md`

## Global Constraints

- The island plays exactly as today: same numbers, same toast strings, same sounds, same hints. Every task is a *move*, not a rewrite.
- `src/siddhi/` never imports from `src/overworld/Overworld.ts`, and its interface contains no island words (gate, casket, pond, wisp, Patra, tree). It may import `AbilityId`, `ABILITIES`, `hopSeconds` from `OverworldRules.ts` and `BoonId`, `cooldown` from `Villagers.ts`.
- No new per-frame allocations in `SiddhiKit.update`. Reuse scratch `Vector2`s; the existing `this.pos.clone()` in `resolveMove` may stay (it exists today).
- `npm test && npm run build` passes at the end of every task.
- Commit at the end of each task only if the user has OK'd commits; otherwise leave the work uncommitted and say so.

## Review Focus

1. **SPACE at a gate or the tree** must enter the gate, not fire Nāda Pulse. The gate check stays in `Overworld.updatePlay` *before* `kit.update`. Manual check in Task 5.
2. **A not-yet-unlocked power key** shows "not yet" and does nothing (`pressed()` stays in Overworld and is passed in). Covered by the kit test `locked power does nothing`.
3. **Flight ending over water** must keep the hero up until over land (`flyT = 0.2` re-arm). Covered by the kit test `flight never lands on water`.
4. **Respawn after fainting** resets size, bush, dive, sitting and flight. Covered by the kit test `reset clears body state`.
5. **Rewind and fold after a teleport** must not use a stale trail: trail cleared on every teleport. Covered by the kit test `teleports clear the trail`.

---

### Task 1: World interface, body state, movement

**Files:**
- Create: `src/siddhi/SiddhiWorld.ts`
- Create: `src/siddhi/SiddhiKit.ts`
- Modify: `src/overworld/Overworld.ts` (fields at ~431–520; `updatePlay` movement block ~2437–2466; `walkable`, `isWater`, `bodyRadius`, `resolveMove`, `waterHint` ~2119–2221; `respawnAtStart` ~2952; every reader of `pos/vel/facing/size/hopT/dashT/diveT/flyT/sitting/bushForm/walkPhase/runT/knock`)
- Test: `tests/siddhiKit.test.ts`

**Interfaces:**
- Produces, in `SiddhiWorld.ts`:
  ```ts
  export type BodySize = 'normal' | 'tiny' | 'giant';
  export interface SiddhiBody {
    pos: THREE.Vector2; vel: THREE.Vector2; facing: THREE.Vector2; knock: THREE.Vector2;
    size: BodySize; hopT: number; dashT: number; diveT: number; flyT: number;
    sitting: boolean; bushForm: boolean; wardT: number; videhaT: number; dreamT: number;
    farsight: boolean; dusk: boolean; rainbowT: number; twinPos: THREE.Vector2 | null;
    trail: THREE.Vector2[]; walkPhase: number; runT: number; idle: boolean;
  }
  export interface FoldStop { pos: THREE.Vector2; facing?: THREE.Vector2; label: string; tag?: number }
  export interface PowerKeys { pressed(id: AbilityId): boolean; boonPressed(id: BoonId): boolean; hit(code: string): boolean }
  export interface SiddhiWorld {
    walkable(x: number, z: number, body: SiddhiBody): boolean;
    isWater(x: number, z: number): boolean;
    /** Push `next` out of solid things (walls, trunks, boulders); may shove boulders. Mutates `next`. */
    collide(prev: THREE.Vector2, next: THREE.Vector2, body: SiddhiBody, radius: number): void;
    /** Walked into water you can't stand on (hint). */
    waterBlocked(at: THREE.Vector2): void;
    /** Extra speed multiplier from the place you stand (e.g. a path). */
    groundSpeed(at: THREE.Vector2): number;
    pulse(at: THREE.Vector2, reach: number): void;
    echo(at: THREE.Vector2, reach: number): void;
    tummo(at: THREE.Vector2): void;
    mauna(at: THREE.Vector2, radius: number): number;
    /** Returns where the ray hit something, or null. */
    fireRay(from: THREE.Vector2, dir: THREE.Vector2, range: number): THREE.Vector2 | null;
    befriendNearest(at: THREE.Vector2, within: number): boolean;
    /** Move the nearest foe to `at`; returns where it stood, or null. */
    swapNearest(at: THREE.Vector2, within: number): THREE.Vector2 | null;
    dropPetal(x: number, z: number): void;
    foldStops(everywhere: boolean): FoldStop[];
    tayyTarget(): THREE.Vector2;
    /** Phowa: leave through the last place folded to (`tag`), or the world's default. */
    travel(tag: number | undefined): void;
    recallTarget(at: THREE.Vector2): { pos: THREE.Vector2; dist: number } | null;
    hurt(): boolean;
    heal(): void;
    grace(seconds: number): void;
    blessedAt(at: THREE.Vector2): boolean;
    /** Patra (or Earth's equivalent) shows the way to a spot. */
    pointTo(pos: THREE.Vector2): void;
    snapCamera(): void;
  }
  ```
- Produces, in `SiddhiKit.ts`:
  - `constructor(root: THREE.Object3D, audio: AudioHooks, toast: (msg: string, s?: number) => void, world: SiddhiWorld)`
  - `readonly body: SiddhiBody`
  - `abilities: Set<AbilityId>`, `boons: Set<BoonId>` (public, set by the owner on enter and when they change)
  - `update(dt: number, input: InputState, keys: PowerKeys): void`: movement only in this task.
  - `resolveMove(next: THREE.Vector2, ignoreWalls?: boolean): void`
  - `radius(): number`: 0.18 / 0.42 / 0.85 as today.
  - `hopLength(): number`: `hopSeconds(abilities) * (yufeng ? 1.5 : 1)`.
  - `reset(at: THREE.Vector2, facing: THREE.Vector2): void`: what `respawnAtStart` resets on the body.
  - `dispose(): void`
- `AudioHooks` moves out of `Overworld.ts` into `SiddhiWorld.ts` and is re-exported from `Overworld.ts`, so `main.ts` is unchanged.

- [ ] **Step 1: Write failing tests** in `tests/siddhiKit.test.ts` with a `fakeWorld(overrides)` helper (everything walkable, no water, no-op hooks that record calls) and a `keysDown(...codes)` input helper:
  - `walks at 5.6 per second`: hold `KeyD` for 1 s in 60 steps; `body.pos.x` is ≈ 5.6 (±0.3, the lerp ramps up).
  - `anurmi walks a third faster`: same with `abilities` containing `anurmi`; `pos.x` is ≈ 5.6 × 1.3.
  - `water blocks and hints`: `isWater` true for `x > 1`; walking right stops at `x ≤ 1` and `waterBlocked` was called.
  - `slides along water`: moving diagonally into water along x still advances z.
  - `reset clears body state`: set size giant, bushForm, diveT 0.5, sitting, flyT 2; `reset(...)` returns them to normal, false, −1, false, 0.
- [ ] **Step 2:** Run `npx vitest run tests/siddhiKit.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** Move the movement block of `updatePlay` (key vector, speed, dash/hop timers, knock, `resolveMove`, walkPhase) and `resolveMove`'s generic parts into the kit. Rings, trunks and boulders become the island's `collide()`; the island's `walkable` keeps the stones, dusk bridge, lightness and flight checks, reading `body.flyT`. `speed` uses `world.groundSpeed(pos)` in place of the `carana && onPath()` factor (island returns 1.4 or 1). `lunggom` stays in the kit (boon only). `Overworld` creates the kit in `enter()`, sets `kit.abilities`/`kit.boons`, and replaces every read of the moved fields with `this.kit.body.*`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all pass, including `overworld.test.ts` and `villagers.test.ts`.
- [ ] **Step 5:** Run `npm run build`. Expected: no type errors.
- [ ] **Step 6:** `npm run dev`, walk the island: hedge blocks, crack blocks a normal-size hero, river blocks, boulder blocks. (Powers are still in Overworld at this point.)
- [ ] **Step 7:** Commit `feat(siddhi): body and movement move into SiddhiKit`.

### Task 2: Movement powers

**Files:**
- Modify: `src/siddhi/SiddhiKit.ts`, `src/overworld/Overworld.ts` (`fireBlink`, `rewind`, `pageFold`, `foldEverywhere`, `toggleTwin`, the bilocate block, hop, dash, dive, `setSize`, and boon keys `flight`, `tayy`, `parakaya`, `phowa`)
- Test: `tests/siddhiKit.test.ts`

**Interfaces:**
- Consumes: Task 1's `SiddhiWorld`, `SiddhiBody`, `PowerKeys`.
- Produces: `SiddhiKit.onTeleport` is internal; `Overworld` implements `foldStops(everywhere)` (`false`: tree, then walked gates via `gateExit`, `tag` = gate index, tree `tag` = −1; `true`: today's `foldEverywhere` spot list filtered by `walkable`), `tayyTarget()`, `travel(tag)`, `swapNearest`.

- [ ] **Step 1: Write failing tests:**
  - `blink tries 3.6 then 3 then 2.4`: walkable only where `x ≤ 3.1`; facing +x; blink lands at x = 3.
  - `blink refuses when nothing is walkable`: position unchanged, `audio.playErrorThud` called.
  - `rewind lands on the oldest walkable trail point`: trail `[(1,0),(2,0)]`, `(1,0)` not walkable → lands at `(2,0)`.
  - `teleports clear the trail`: after blink, rewind, fold, bilocate and tayy, `body.trail.length === 0`.
  - `fold cycles stops in order`: `foldStops` returns A, B, C; three presses land on B, C, A (today the first press goes to the stop after the tree).
  - `bilocate swaps hero and twin`: twin at (5,5), hero at (0,0) → hero (5,5), twin (0,0).
  - `bilocate without a twin toasts` "Leave your second self somewhere first (C).".
  - `flight never lands on water`: `isWater` true everywhere; after `flyT` runs out it re-arms to 0.2 as long as there is no lightness.
  - `locked power does nothing`: `keys.pressed` returns false → no position change.
- [ ] **Step 2:** Run `npx vitest run tests/siddhiKit.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3: Move the code** as-is into the kit. Keep the two fold counters (`foldAt` for plain fold, `foldSpot` for bhuvana) as today. `phowa` calls `world.travel(lastFoldTag)`; the island keeps today's rule (`tag` in `0..GATE_COUNT-1`, else `cleared − 1`, else the toast). `parakaya` uses `swapNearest(pos, 15)` and `world.grace(1)`.
- [ ] **Step 4:** Run `npx vitest run && npm run build`. Expected: PASS.
- [ ] **Step 5:** Manual: blink through the 3D stone wall, tiny through the crack, giant shoves a boulder, the twin door, fold and bhuvana fold, tayy, phowa into a walked gate.
- [ ] **Step 6:** Commit `feat(siddhi): movement powers in SiddhiKit`.

### Task 3: Sight, time and states

**Files:**
- Modify: `src/siddhi/SiddhiKit.ts`, `src/overworld/Overworld.ts` (`fireEcho`, farsight toggle, `timefold`, `recall`, `kamarupa`, `samadhi`, `ward`, `mauna`, boon keys `videha`, `dream`; the healing gifts `ausadhi`, `rizq`, `baraka`)
- Test: `tests/siddhiKit.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: the island implements `echo`, `mauna` (returns the stilled count; the kit toasts as today), `recallTarget` (today's candidate list), `hurt`, `heal`, `blessedAt`, `dropPetal`. The island reads `body.dusk`; `sunmoon` stilling stays island-side, triggered when the island sees `body.dusk` differ from last frame.

- [ ] **Step 1: Write failing tests:**
  - `samadhi heals one heart per 1.5 s of sitting`: `hurt()` true; sit 3.1 s → `heal` called twice; walking stands you up.
  - `echo reaches 10`: `world.echo` called with `(pos, 10)`.
  - `mauna toasts the stilled count`: `mauna` returns 2 → toast "…………  (the doubts hang still)"; returns 0 → "…………". Cooldown 10 s.
  - `recall with nothing left toasts` "You remember everything there is to find here.".
  - `ward lasts 4 s, cooldown 9 s`.
  - `ausadhi heals after 30 s hurt`, `baraka after 4 s blessed`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Move the code. Recall's Patra flight (`guideTarget`) is island-side: `recallTarget` returns the spot, and the kit calls `world.pointTo(pos)`. The island's `pointTo` does the toast ("You remember… something N steps away. Follow Patra!"), so no island words end up in `src/siddhi`.
- [ ] **Step 4:** Run `npx vitest run && npm run build`. Expected: PASS.
- [ ] **Step 5:** Manual: echo reveals pond stones and a hidden villager; dusk bridge; bush form fools a doubt; recall sends Patra; sit and heal.
- [ ] **Step 6:** Commit `feat(siddhi): sight, time and states in SiddhiKit`.

### Task 4: Sound, fire and foes

**Files:**
- Modify: `src/siddhi/SiddhiKit.ts`, `src/overworld/Overworld.ts` (`firePulse`, `tummo`, `fireRay`, boon keys `prakamya`, `vasita`)
- Test: `tests/siddhiKit.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: the island implements `pulse` (wisps to petals, `maitri` double petal, the sound-seal), `tummo` (ice rings), `fireRay` (wisp in a cone with dot > 0.85, within `range`), `befriendNearest`. Divine Touch stays in the island's `updateWisps` (it is contact, read through `kit.abilities.has('touch')` and `body.flyT`).

- [ ] **Step 1: Write failing tests:**
  - `pulse reach is 3.4, 5.8 with hastibala`; cooldown 0.7 s.
  - `fire ray cooldown 3 s; a miss toasts` "The ray of fire finds nothing ahead.".
  - `prakamya drops three petals, cooldown 30 s`.
  - `vasita with no foe near toasts` "No doubt close enough to ask.".
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Move the code.
- [ ] **Step 4:** Run `npx vitest run && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(siddhi): sound, fire and foe powers in SiddhiKit`.

### Task 5: Effect visuals, cleanup, regression playthrough

**Files:**
- Modify: `src/siddhi/SiddhiKit.ts` (add `animate(dt: number, elapsed: number): void`), `src/overworld/Overworld.ts` (`animate` ~2967–3030: pulse ring, echo ring, blink flash, ward glow, bush, twin bob, rainbow glow; constructor sprite setup ~613–635; `dispose`)

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `SiddhiKit.animate(dt, elapsed)`, called from `Overworld.animate`; `SiddhiKit.twin` (hero mesh or null) for the island's HUD state string.

- [ ] **Step 1:** Move the effect meshes and their animation into the kit; it adds them under `root` and removes and disposes them in `dispose()`. The hero mesh, the camera and the HUD stay in `Overworld`.
- [ ] **Step 2:** `grep -n "pulseCooldown\|echoT\|blinkT\|wardCooldown\|dashCooldown\|maunaCooldown\|diveCooldown\|flyCooldown\|fireCooldown\|tayyCooldown\|foldSpot\|foldAt" src/overworld/Overworld.ts`. Expected: no matches.
- [ ] **Step 3:** `grep -rn "gate\|casket\|wisp\|Patra\|pond" src/siddhi`. Expected: no matches.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Regression playthrough** (`npm run dev`, solo journey): every gate barrier opened by its power (sound seal by pulse, pond stones by echo, hedge by hop, crack by tiny or blink, boulder by giant, twin door, dusk bridge, river by lightness); ice by tummo; a hidden villager by echo; every boon key once; recall; **SPACE at a gate enters it rather than pulsing**; faint and respawn. Then one co-op session through 0D–2D to confirm nothing outside the island moved.
- [ ] **Step 6:** Commit `refactor(siddhi): effects move into SiddhiKit; Overworld uses the kit`.
