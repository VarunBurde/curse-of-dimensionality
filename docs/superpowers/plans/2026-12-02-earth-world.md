# Earth World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After finishing the game, the player can walk Tārā's village on Earth in god mode, where every one of the 77 siddhis makes some person, animal or object react.

**Architecture:** Pure logic in `src/earth/` (map, events, a router, and per-kind "thing" classes that code their own reactions) is testable in node. `Earth.ts` is a controller shaped like `Overworld`: it builds the scene through `EarthArt.ts`, drives `SiddhiKit` with every ability and boon, answers `SiddhiWorld`, and turns key presses and passive boons into `SiddhiEvent`s that the router delivers to nearby things. `main.ts` adds the way in (WALK ON EARTH) and the way out (Esc / GO HOME).

**Tech Stack:** TypeScript, Three.js, Vitest (node env), Vite.

**Spec:** `docs/superpowers/specs/2026-12-02-earth-world-design.md`

## Global Constraints

- The island does not change. `buildHero` moves file unchanged; the existing 129 tests keep passing.
- Pure modules (`EarthMap.ts`, `SiddhiEvent.ts`, `EarthRouter.ts`, `EarthUnlock.ts`, `things/*.ts`) import no Three.js beyond `THREE.Vector2` type usage and no DOM, so tests run in node. Positions in pure modules are plain `{ x: number; z: number }`.
- No per-frame allocations in `Earth.update` / `EarthArt.update`; reuse scratch vectors. At most 30 animated people and animals.
- `src/siddhi/` is not modified, except a bug fix it is shown to need (record it in the report).
- Earth is solo only. Co-op rooms never open Earth.
- Unlock key: `cod.earthUnlocked`, value `'1'`; `progress.clear()` must not remove it.
- Siddhi count: 26 `ABILITIES` (`src/overworld/OverworldRules.ts`) + 51 `BOONS` (`src/overworld/Villagers.ts`) = 77.
- `npm test && npm run build` pass at the end of every task. Commit at each task end on the feature branch.

## Review Focus

1. **A siddhi that does nothing:** every id in `ABILITIES` and `BOONS` must reach at least one thing kind. Pinned by Task 3's coverage test.
2. **Passive reactions spamming:** passive (keyless) siddhis must not make the same thing react every tick. Pinned by Task 2's router cooldown test (same thing, same passive id → at most once per 20 s).
3. **Finishing the game wipes the unlock:** pinned by Task 1's `survives progress.clear()` test.
4. **Leaving Earth leaks the scene:** after GO HOME, nothing Earth added stays in the scene. Pinned by Task 5's dispose test (the scene child count before enter equals the count after dispose).
5. **Co-op guest presses WALK ON EARTH:** the button is hidden while in a co-op room. Manual check in Task 6.

---

### Task 1: Shared hero art and the Earth unlock

**Files:**
- Create: `src/overworld/HeroArt.ts` (move `buildHero` and its private helpers from `src/overworld/Overworld.ts:238` unchanged)
- Modify: `src/overworld/Overworld.ts` (import `buildHero` from `./HeroArt`)
- Create: `src/earth/EarthUnlock.ts`
- Test: `tests/earthUnlock.test.ts`

**Interfaces:**
- Produces: `export function buildHero(ghost?: boolean): { root: THREE.Group; body: THREE.Group; feet: THREE.Mesh[]; arms: THREE.Mesh[] }` in `HeroArt.ts`.
- Produces: `export const EARTH_KEY = 'cod.earthUnlocked'`, `export function isEarthUnlocked(storage: StorageLike | null): boolean`, `export function unlockEarth(storage: StorageLike | null): void` (`StorageLike` from `src/core/ProgressStore.ts`). Both swallow storage errors.

- [ ] **Step 1: Write the failing tests:** `locked by default` (empty storage → false); `unlock persists` (unlock → true); `survives progress.clear()` (unlock, then `new ProgressStore(storage).clear()` → still true); `null storage is safe` (both calls with `null` don't throw; `isEarthUnlocked(null)` is false); `throwing storage is safe`.
- [ ] **Step 2:** Run `npx vitest run tests/earthUnlock.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `EarthUnlock.ts`; move `buildHero` into `HeroArt.ts` byte-for-byte (with whatever constants and helpers only it uses).
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS, 129 + 5 tests.
- [ ] **Step 5:** Commit `feat(earth): shared hero art and the Earth unlock flag`.

### Task 2: Events, router and map

**Files:**
- Create: `src/earth/SiddhiEvent.ts`, `src/earth/EarthThing.ts`, `src/earth/EarthRouter.ts`, `src/earth/EarthMap.ts`
- Test: `tests/earthRouter.test.ts`, `tests/earthMap.test.ts`

**Interfaces:**
- Produces in `SiddhiEvent.ts`:
  ```ts
  export type SiddhiId = AbilityId | BoonId;
  export interface P { x: number; z: number }
  export interface SiddhiEvent { siddhi: SiddhiId; at: P; dir?: P; passive?: boolean }
  export type Anim = 'hop' | 'spin' | 'sit' | 'run' | 'follow' | 'look' | 'glow' | 'ring' | 'melt' | 'bloom' | 'light' | 'scatter' | 'float' | 'mend';
  export interface Reaction { anim: Anim; line?: string; sound?: 'chime' | 'bell' | 'laugh' | 'moo' | 'bark' | 'chirp' | 'splash' | 'hiss' }
  export const ALL_SIDDHIS: SiddhiId[]; // ABILITIES ids then BOONS ids, length 77
  export function isPassive(id: SiddhiId): boolean; // its ABILITIES/BOONS entry has codes.length === 0
  ```
- Produces in `EarthThing.ts`: `export abstract class EarthThing { constructor(readonly kind: ThingKind, public pos: P, readonly radius: number); abstract react(e: SiddhiEvent): Reaction | null; update(dt: number): void; anim: Anim | null; animT: number; line: string | null; following: boolean }`. `ThingKind` is the string union `'tara' | 'child' | 'villager' | 'potter' | 'priest' | 'fisherman' | 'cow' | 'goat' | 'dog' | 'bird' | 'pot' | 'bell' | 'lamp' | 'boat' | 'ice' | 'boulder' | 'well' | 'kite' | 'flower' | 'tree'`. `play(r: Reaction)` sets `anim`, `animT = 0` and `line`; `update` advances `animT` and clears `anim` after 1.6 s.
- Produces in `EarthRouter.ts`: `export class EarthRouter { constructor(things: EarthThing[]); fire(e: SiddhiEvent, reach?: number, now?: number): { thing: EarthThing; reaction: Reaction }[] }`. Default reach is 7. It delivers to things whose distance to `e.at` is ≤ reach + `thing.radius`, nearest first, and calls `thing.play` for each reaction. A passive event reaches a given thing for a given siddhi at most once per 20 s (keyed by thing and id, using `now` in seconds).
- Produces in `EarthMap.ts`: `export const EARTH_R = 70; export const MANGO: P; export const RIVER: { zFrom: number; zTo: number }; export const LANDMARKS: { tag: number; label: string; at: P }[]` (6 entries: mango tree 0, market 1, temple 2, ghat 3, well 4, hill 5); `export function isWater(x, z): boolean`; `export function inBounds(x, z): boolean`; `export const SOLIDS: { x: number; z: number; r: number }[]` (trunks, well, house corners); `export const WALLS: { x0: number; z0: number; x1: number; z1: number }[]`; `export interface Spawn { kind: ThingKind; at: P }; export const SPAWNS: Spawn[]` (at least one of every `ThingKind`, at most 30 people and animals in total).

- [ ] **Step 1: Write failing tests:**
  - `ALL_SIDDHIS has 77 unique ids`.
  - `isPassive`: `anurmi` true, `pulse` false, `odor` true, `prakamya` false.
  - Router `reach`: thing at distance 6 gets the event, at 9 does not (reach 7, radius 0.5).
  - Router `nearest first`.
  - Router `passive cooldown`: same thing, same passive id, `now` 0 and 10 → one reaction; `now` 21 → a second. A keyed id at `now` 0 and 0.1 → two.
  - `play` then `update(1.7)` clears `anim`.
  - Map: `isWater` true at the river centre, false at `MANGO`; every `LANDMARKS.at` is in bounds and not water; `SPAWNS` covers every `ThingKind`; people + animals ≤ 30.
- [ ] **Step 2:** Run `npx vitest run tests/earthRouter.test.ts tests/earthMap.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. The layout: the mango tree at the centre, the market to the east, the temple to the north, the river running east–west in the south with the ghat on its north bank, the well to the west, the hill with boulders to the north-west. The hero starts 5 units south of the mango tree.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(earth): siddhi events, router and village map`.

### Task 3: The things and their reactions

**Files:**
- Create: `src/earth/things/people.ts` (`Tara`, `Child`, `Villager`, `Potter`, `Priest`, `Fisherman`), `src/earth/things/animals.ts` (`Cow`, `Goat`, `Dog`, `Bird`), `src/earth/things/objects.ts` (`Pot`, `Bell`, `Lamp`, `Boat`, `Ice`, `Boulder`, `Well`, `Kite`, `Flower`, `Tree`), `src/earth/things/index.ts` (`export function makeThing(s: Spawn): EarthThing`)
- Test: `tests/earthThings.test.ts`

**Interfaces:**
- Consumes: Task 2's `EarthThing`, `SiddhiEvent`, `Reaction`, `ALL_SIDDHIS`, `SPAWNS`.
- Produces: `makeThing`, and a thing class per kind, each with `react(e)` coded for the siddhis that make sense for it (a `switch` on `e.siddhi`). This allocation guarantees coverage; any kind may handle more:
  - **people.ts:** ward, mauna, dash, kamarupa, size, blink, twin, bilocate, recall, samadhi, rainbow, farsight, hop, leap, anurmi, fold, seeall, and boons paracitta, ruta, garima, dhruva, kayasampat, pratibha, advandva, ksut, maitri, svacchanda, devakrida, pratistambha, aparanta, tara, siddhadarsana, jvalana, videha, dibbacakkhu, sunmoon, dream, illusory, phowa, clearlight, bardo, lunggom, kaivalya, ausadhi, carana, wuwei, firasa, baraka, healing, prophecy, discernment.
  - **animals.ts:** pulse, echo, mauna, and boons vasita (sets `following = true` for 20 s), parakaya, hastibala, kurma, flight, zhenren, yufeng.
  - **objects.ts:** pulse (bell rings), echo (well answers), tummo (ice melts), timefold, rewind (pot mends), lightness, dive, petalwind, touch (tree/flower blooms), and boons tejolesya (lamp lights), bhutajaya (boulder rolls), prakamya, kamavasayita, odor, rizq, neidan, aksina, bhuvana, tayy.
  - **Tārā** reacts to at least: size (`laugh`, "Tiny again, little brother?"), pulse (claps the bell rhythm), samadhi (sits beside you), recall, rainbow.
  - Each reaction has an `anim`; people and animals give a short `line` (≤ 60 characters, in the game's voice; wording is the implementer's).

- [ ] **Step 1: Write failing tests:**
  - **Coverage:** for every id in `ALL_SIDDHIS`, `SPAWNS.map(makeThing).some(t => t.react({ siddhi: id, at: t.pos }) !== null)` is true. Report missing ids in the failure message.
  - `Ice` melts once: a second `tummo` returns null.
  - `Pot` mends on `rewind`, only after it is broken (`dash` breaks it).
  - `Cow` follows after `vasita` and stops after 20 s of `update`.
  - `Tara` laughs at `size`.
  - Every line is ≤ 60 characters (fire all 77 at every spawn, collect lines).
- [ ] **Step 2:** Run `npx vitest run tests/earthThings.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the classes.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(earth): the village's people, animals and things react to every siddhi`.

### Task 4: Earth art

**Files:**
- Create: `src/earth/EarthArt.ts`

**Interfaces:**
- Consumes: Task 2's `EarthMap` exports, `EarthThing`, `Anim`; `toon`, `addOutline`, `glowSprite`, `buildTerrain`, `buildGrass`, `buildWaterMaterial` from `src/overworld/IslandArt.ts`; `buildHero` from Task 1.
- Produces: `export class EarthArt { constructor(root: THREE.Object3D); build(things: EarthThing[]): void; update(dt: number, elapsed: number, things: EarthThing[]): void; showLine(thing: EarthThing): void; setRainbow(on: boolean): void; dispose(): void }`. `build` makes the ground, river, houses, walls, mango tree and landmarks, plus one mesh per thing kept in a `Map<EarthThing, THREE.Object3D>`. `update` moves each mesh to `thing.pos` and plays `thing.anim` procedurally (hop: y bob; spin: rotate y; sit: lower; run: move away; follow: handled by thing pos; glow, light, bloom, melt: scale or emissive change; ring: a ring sprite; scatter: birds fly up and return; float: y lift; mend: scale-in). `showLine` floats the thing's `line` as a text sprite above it for 2.5 s.

- [ ] **Step 1:** Implement, in the island's toon style.
- [ ] **Step 2:** Run `npm run build`. Expected: PASS. (It is visual, so it is verified in Task 6's playthrough.)
- [ ] **Step 3:** Commit `feat(earth): village art and reaction animations`.

### Task 5: The Earth controller

**Files:**
- Create: `src/earth/Earth.ts`
- Test: `tests/earthController.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4, `SiddhiKit` / `SiddhiWorld` / `PowerKeys` (`src/siddhi/`), `ABILITIES`, `BOONS`.
- Produces: `export interface EarthCallbacks { audio: AudioHooks; onLeave: () => void }`; `export class Earth { constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, cb: EarthCallbacks); enter(): void; update(dt: number, elapsed: number, input: InputState): void; dispose(): void; readonly realisticOutput: false }`.
- Behaviour:
  - `enter` builds a root group, `EarthArt`, the things from `SPAWNS`, an `EarthRouter`, and a `SiddhiKit` with `abilities` = every `ABILITIES` id and `boons` = every `BOONS` id. The hero spawns 5 south of `MANGO`.
  - `keys: PowerKeys` reads `input.justPressed` against `ABILITIES[].codes` and `BOONS[].codes`. Every id it reports pressed is added to a per-frame set.
  - After `kit.usePowers`, each id in that set is fired through the router at `kit.body.pos` with `dir = facing`. Every 0.5 s, each passive id in `ALL_SIDDHIS` is fired with `passive: true`.
  - For each returned reaction: `art.showLine`, plus its sound through `cb.audio`.
  - **SiddhiWorld answers** (god mode):
    - Ground and collision: `walkable` = `inBounds && (!isWater || lightness || flyT > 0)`, so god mode always walks on water. `collide` pushes out of `SOLIDS` and `WALLS`, respecting `ignoreWalls`.
    - No harm: `hurt` is always false; `heal` and `grace` do nothing.
    - Things for the island's doubt powers: `befriendNearest` and `swapNearest` use the nearest animal, or for swap a person. `fireRay` hits the nearest lamp or thing in a cone (dot > 0.85, range).
    - Places:
      - `foldStops` gives `LANDMARKS` (tagged; `everywhere` adds every spawn).
      - `tayyTarget` is the next landmark.
      - `recallTarget` is the nearest thing that hasn't reacted yet.
      - `travel` is Phowa: the camera lifts to a top-down view for 4 s, then returns. It never leaves Earth.
    - `pointTo`: a glow sprite marks the spot for 4 s.
    - The remaining methods are no-ops or simple equivalents.
  - SPACE within 2.5 of `MANGO` plays Rainbow Body: `art.setRainbow(true)` for 6 s, plus a router event `rainbow`.
  - Esc calls `cb.onLeave`.
  - The camera and HUD copy the island's follow camera and Far Sight zoom, and list every power in `ow-abilities` / `ow-boons`.
  - `dispose` removes and disposes everything it added.
- [ ] **Step 1: Write failing tests** (stub `document` as `tests/siddhiKit.test.ts` does):
  - `enter then dispose leaves the scene as it was` (scene child count).
  - `god mode`: after `enter`, the kit has all 26 abilities and all 51 boons.
  - `pressing B makes a nearby person react`: a person spawned within 3 of the hero, `justPressed` has `KeyB` → that thing has an `anim` after `update`.
  - `walks on water`: the hero placed at the river centre is `walkable`.
- [ ] **Step 2:** Run `npx vitest run tests/earthController.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(earth): Earth controller drives the kit in god mode`.

### Task 6: The way in and out, and a playthrough

**Files:**
- Modify: `index.html` (add `<button id="btn-earth" class="btn-ghost hidden">WALK ON EARTH</button>` after `#btn-continue`, and `<button id="btn-earth-complete" class="btn-ghost">WALK ON EARTH</button>` beside `#btn-play-again`, and a `GO HOME` button inside the overworld HUD markup or a new small `#earth-hud`)
- Modify: `src/ui/GameHUD.ts` (callbacks `onWalkEarth`, `setEarthVisible(on: boolean)`)
- Modify: `src/main.ts` (`finale()` calls `unlockEarth` before `progress.clear()`; `openEarth()` and `closeEarth()` modelled on `openOverworld` / `closeOverworld`; the `update` loop drives `earth.update`; leaving returns to the title; WALK ON EARTH is hidden while `this.coop` is set)

**Interfaces:**
- Consumes: Task 1's `isEarthUnlocked` and `unlockEarth`, Task 5's `Earth`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 3: Manual playthrough** in `npm run dev`. If the controller can't drive a browser, write it as a checklist for the user.
  - Get in and out: finish (or set `localStorage['cod.earthUnlocked']='1'`); WALK ON EARTH shows on the title; enter; press every power key once; walk on the river; Rainbow Body by the mango tree; Phowa; GO HOME returns to the title.
  - Then open the island: it plays as before.
  - In a co-op room, WALK ON EARTH is hidden.
- [ ] **Step 4:** Commit `feat(earth): walk on Earth after finishing the game`.
