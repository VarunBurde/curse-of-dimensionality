# Siddhi Kit: the powers, out of the island (project 1 of 3)

## Why

After finishing the game, the player unlocks an open-world **Earth** where every siddhi works from the start, like a god mode. They use it to interact with Earth, its people and its objects, and can turn Earth through every dimension, 0D to 11D. Today every siddhi is written inside `src/overworld/Overworld.ts` (3,200 lines) and reaches straight into island state. Before Earth can exist, the powers need to live in one place that any world can use.

The full vision comes in three projects, built in order:

1. **Siddhi Kit** (this doc): pull the hero and the powers out of the island. Players see no change.
2. **Earth in 3D**: a village with people and objects that react to every siddhi. It unlocks after the finale and is god mode: all powers, no hearts lost, no doubts chasing you.
3. **The dimension dial**: Earth transformed in 0D–11D (0D a point, 1D a thread, 2D a page, 4D W-slices, 5D time as a direction, 6D superposition of possible versions, 7D–9D other laws, 10D–11D breath and light). Each siddhi acts on whatever is relevant in that dimension.

Projects 2 and 3 get their own design docs.

## Goals

- One **SiddhiKit** owns the hero's body (position, velocity, facing, size, hop, dash, dive, flight, sitting, bush form, twin, trail) and every power action: the 26 abilities in `OverworldRules.ts` plus the villager boons with keys (`updateBoonKeys`: prakamya, vasita, parakaya, phowa, videha, flight, tejolesya, tayy, dream, and the passive heals).
- The kit talks to the world it stands in only through a small **SiddhiWorld** interface. It never imports island constants (`GATE_POS`, `RIVER_Z`, rings…).
- The island implements `SiddhiWorld` and delegates to the kit. **The island plays exactly as it does today.**
- The kit's logic is unit-tested with a fake world, in node.

## Non-goals

- No Earth world, no dimension dial, no new powers, no new art (projects 2 and 3).
- No rebalancing of cooldowns, speeds or hints. The numbers move as they are.
- The rules for which ability unlocks when (`abilitiesFor`, `GATE_BARRIERS`) stay in `OverworldRules.ts`.

## Anti-goals (failure even if it "works")

- The island feels different: a power behaves differently, a hint stops showing, a barrier can be skipped, or a frame stutters.
- The kit becomes a second island in disguise: island words (gate, casket, pond, Patra) in its interface.
- New per-frame allocations in the move/power loop (see the recent lag fix). Reuse vectors.

## Approaches considered

- **A. An Earth mode inside `Overworld`**: least code, but Earth and the island would share one 3,200-line class. Rejected by the user, who wants a real open world.
- **B. Extract a shared kit plus a world interface** (chosen): each world owns its map and things, and the powers are written once.
- **C. The island reskinned with every power on**: cheapest, but not a new world. Dropped.

## Design

### Files

- `src/siddhi/SiddhiWorld.ts`: the interface (below), plus the shared types `BodySize` and `UsedPower`.
- `src/siddhi/SiddhiKit.ts`: the hero's body state, the movement and collision driver, every power action, cooldowns and timers, and the power-effect visuals (pulse ring, echo ring, blink flash, ward glow, bush, twin hero, rainbow glow). It takes `scene`/`root`, `audio` and `toast` from its owner.
- `src/overworld/Overworld.ts`: keeps the map, gates, barriers, wisps, villagers, shrines, caskets, memories, Patra, HUD, camera and minimap. It creates a `SiddhiKit`, implements `SiddhiWorld`, and reads the hero's state from the kit.
- `tests/siddhiKit.test.ts`: kit tests against a fake world.

### The SiddhiWorld interface (the shape; exact names are left to the builder)

The kit asks the world questions, and tells it what a power just did:

- **Ground:** `walkable(x, z, body)` and `isWater(x, z)`. Lightness, flight, the stones and the dusk bridge stay on the world side, so the world gets the body state it needs.
- **Collision:** `collide(prev, next, body)` lets the world push `next` out of its walls, trunks and boulders. The world sees size, airborne and underground, and does the giant boulder-shove itself.
- **Power effects on things:** `pulse(at, reach)`, `echo(at, reach)`, `tummo(at)`, `mauna(at, radius) → count`, `touch(at)`, `petalWind(at)`, `fireRay(from, dir)`, `ally(at)`, `swap(at)`. Each returns or toasts what happened. The kit plays the power's own sound and visual; the world plays the sound of what it hit (lock chimes).
- **Places:** `foldStops()` gives the ordered places Page Fold cycles through (position, facing, label). `recallTarget(at)` gives the nearest thing not yet found, or null. `respawn()` gives the start point.
- **Time of day:** `setDusk(on)`.
- **Watchers:** `used(id, from)` fires once per power use per frame, for villagers who react to what you do.
- **Hearts:** passive heals call `heal()` on the world, since the island owns the arcade state.

### Per frame

`Overworld.updatePlay` becomes: picks and injected keys (unchanged) → `kit.update(dt, input, abilities, boons)` → the gate/tree SPACE check, done **before** the kit reads SPACE as Nāda Pulse, as today → the island's own updates (wisps, petals, plates, caskets, villagers, temples, shrines). The kit exposes `pos`, `facing`, `size`, `bushForm`, `farsight`, `dusk` and `sitting` for the island's camera, wisps, HUD and minimap.

### Order of the move

Move the code in slices, with tests and the build green after each: body and movement first, then one family of powers at a time (movement powers → sight and time → sound and fire → boons). Each slice is a pure move: same numbers, same strings.

## Testing

- **Kit unit tests (fake world):** the pulse respects its cooldown and calls `pulse` with the right reach; blink tries 3.6, then 3, then 2.4 and refuses when nothing is walkable; rewind lands on the oldest walkable trail point; Page Fold cycles `foldStops` in order; bilocation swaps hero and twin; samādhi heals one heart per 1.5 s of sitting and stops on walking; dash and dive respect `hopT`.
- **Existing tests:** `overworld.test.ts`, `villagers.test.ts` and the rest stay green.
- **Island regression playthrough** (manual, in `npm run dev`): every gate barrier opened by its power (sound seal, pond stones, hedge, crack and boulder, twin door, dusk bridge, river); ice by tummo; a hidden villager by echo; every boon key once; Patra's recall; and one co-op session through a few stages, to confirm nothing outside the island moved.
- `npm test && npm run build` before calling it done.

## Left to the builder

Exact method names and signatures; whether effect visuals sit in the kit or in a small `SiddhiFx` helper next to it; how `abilities` and `boons` reach the kit (passed each frame, or set on enter).

## Builder check (done by Claude; questions and how they were settled)

- *Are boons part of "all siddhis"?* Yes, Claude's call: the HUD counts them as siddhis and Earth's god mode should have them all.
- *Where do hints like "Too deep to wade" live?* World side: they name island places.
- *Does SPACE priority survive?* Yes, the gate/tree check runs first, as today.
- *Co-op?* The island is solo-only (`main.ts` skips it in a room), so the kit changes nothing on the wire. Whether Earth is co-op is a question for project 2.
