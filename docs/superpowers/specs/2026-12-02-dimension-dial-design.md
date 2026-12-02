# The Dimension Dial: Earth through 0D–11D (project 3 of 3)

## Why

The game climbs from 0D to 11D and back. Once the player has finished it and walks on Earth in god mode (project 2), they can turn **the same village** through every dimension. Each dimension changes how Earth looks and changes **one rule** of play to match its idea. The siddhis that fit that idea get an extra effect there. The player should *feel* what each dimension means by playing in it, not just look at it.

## Goals

- **The dial:** `[` steps down and `]` steps up through 0D…11D, with Earth starting in 3D. A small HUD dial shows the current dimension and its name. Number keys are already taken (1 is a wish, 9 is Ṭayy, 0 is Samādhi).
- **Each dimension has a look, a rule and its siddhis:**
  - **A look:** the village and its people are re-placed, reshaped or redrawn.
  - **A rule:** one change to movement, collision or what can be reached.
  - **Its siddhis:** at least one siddhi gets an extra effect that only makes sense there.
- **Switching** takes about 0.6 s, morphing from one look to the next. It never rebuilds the village.
- **Everything else carries over:** people still react to every siddhi in every dimension. The project 2 coverage test still holds in 3D, and every reaction still plays in the other dimensions.

## The twelve dimensions

| Dim | Look | Rule | Siddhis that matter here |
|---|---|---|---|
| **0D** | The whole village collapses into one bright point around you; people are sparks inside it | You can't move; every siddhi reaches **everything** at once | Nāda Pulse and Samādhi: the whole point hums and every being answers together |
| **1D** | The village is strung along one thread (positions projected onto a line); side-on camera | Movement only along the thread; people and objects block you, and you pass them only with Hop (or Blink) | Thread Dash shoots along the line; Echo pings both ways along it |
| **2D** | A flat page: everything squashed flat and seen from above | Every solid is a line nothing can cross, whatever your size; Hop crosses lines | Trivikrama's Hop; Page Fold folds the page and the two landmarks touch |
| **3D** | Earth as it is | As project 2 | All |
| **4D** | Each thing gets a **W** position; things far from your W shrink, fade and lose their outline | Only things near your W are solid and can be reached; Tiny moves you −W and Giant +W (the story's "size is W") | W-Blink steps through things at other W; Far Sight shows every W at once |
| **5D** | Time is a direction: each being trails a ghost of where it was | **Rewind** and **Fold Time** act on the **whole village** (every thing replays or jumps) instead of only near you | Rewind un-breaks every pot, re-freezes the ice and walks people backwards; Fold Time flips the whole village between dawn and dusk |
| **6D** | **Superposition:** every person and house shows 3 overlapping, ghosted possible versions (different colour, pose or position) | An uncollapsed thing can't be reached by siddhis except Echo and Far Sight, which collapse the nearest one within reach; collapsed things block movement; ghosts can be walked through | Echo or Far Sight collapses the nearest thing to one real version; Second Self un-collapses the nearest collapsed thing |
| **7D** | A light-gravity world: things drift up a little and bob | Hops and Long Leap carry three times as far; nothing knocks you down | Lightness and Long Leap; Flight lasts twice as long |
| **8D** | Matter goes soft: solids shimmer and wobble | Walls and solids can be walked through slowly, at half speed | Earth Dive and Tummo: matter melts around you; Divine Touch turns stone to flowers |
| **9D** | Laws flipped: the river turns glassy and solid, and lamps burn blue | The river is walkable without Lightness; Nāda Pulse **pulls** things toward you instead of scattering them | Pulse (reversed), Lightness, Fold Time |
| **10D** | Everything breathes: the village swells and shrinks with a slow breath, and colours cycle | The world moves only while you breathe: people and animals freeze unless you are sitting (Samādhi) or walking slowly | Samādhi: the whole village breathes with you; Petal Wind |
| **11D** | Everything becomes light: points and streaks on a dark sky, with Earth's outline in light | No collision anywhere; you can go anywhere, and Rainbow Body works from any spot | Rainbow Body, Petal Wind, Seeing All |

## Non-goals

- New siddhis, or new kinds of thing in the village.
- Changing the island, the stages, or co-op (Earth stays solo).
- Physically exact N-D rendering. Each look is an evocative, readable picture of the idea, in the game's toon style. It reuses `mathND` and the existing shaders where they fit.
- Saving the chosen dimension between visits. Earth always starts in 3D.

## Anti-goals

- A dimension that only looks different: every one must change a rule.
- Switching that stalls or drops frames: no rebuild, and no per-frame allocations.
- Getting stuck:
  - A rule must never trap the hero, for example inside a wall at the moment 8D ends.
  - Leaving a dimension resolves the hero to the nearest walkable spot.
  - 0D (no movement) always lets you turn the dial away.

## Approaches considered

1. **One lens per dimension** (chosen). Each dimension is a module with the same small interface: its look, its rule and its siddhi effects. Earth delegates to whichever lens is active.
2. **A single screen shader plus rules switched inside `Earth.ts`.** Rejected: 0D, 1D and 2D need real geometry changes, and the rules would pile into one file.
3. **A separately built village per dimension.** Rejected: switching would rebuild the scene, and the village would be duplicated twelve times.

## Design

### The lens interface (`src/earth/dims/Lens.ts`)

Each lens has:

- `dim` (0–11), `name`, `blurb`.
- **The look:** `placeThing(thing, out)` and `placeStatic(root)`, plus a camera mode (`follow`, `side`, `top` or `point`). `placeThing` writes the displayed position, scale, opacity and an optional tint for a thing. `placeStatic` sets the transform of the static village (ground, houses, river).
- **The rule:** `walkable(x, z, body, base)` and `collide(prev, next, body, radius, base)`. Each wraps Earth's 3D answers (`base`). The lens also provides `reach(siddhi)` (the router reach, which is infinite in 0D) and `movementFilter(move)` (0D zeroes it; 1D keeps only the thread direction).
- **The siddhis:** `onSiddhi(id, ctx)` for the dimension's extra effects. Examples: 5D rewinds every thing, 6D collapses, 9D reverses the pulse.
- **State:** per-thing state such as W (4D), superposition versions and the collapsed flag (6D), and time trails (5D). It lives in the lens and is created once when the lens is first used.

**Pure and drawn parts are split.** Rule and state logic sit in pure files (`dims/rules/*.ts`, with no Three.js), so they are testable in node. The looks sit in `dims/looks/*.ts`. Where it's simpler, dimensions may share a look: 7D–9D share a "laws" look with a parameter, and 10D–11D share a "breath and light" look.

### Earth integration

- `Earth.ts` holds `dim` and the lens list, and handles `[` and `]`.
- Its `SiddhiWorld` answers (`walkable`, `collide`) go through the active lens, and the router reach comes from `lens.reach(id)`.
- The kit's movement input is filtered by `lens.movementFilter`. The plan decides exactly where this hooks in without modifying `src/siddhi/` (for example by remapping keys in `InputState`, or a kit option if one is truly needed; a kit change must be justified).
- `EarthArt.update` asks the active lens where to draw each thing, and blends between the old lens and the new one during the 0.6 s switch.
- On a switch the hero is moved to the nearest spot the new lens allows.

### HUD

A compact dial showing `0D … 11D` with the current one lit, its name, and a one-line blurb, for example "6D · every thing is many things at once". A toast names the dimension's rule when you arrive.

## Testing

- **Coverage:** for each of the 12 lenses, the test checks that it exists, that its rule changes at least one answer compared with 3D, and that at least one siddhi has an extra effect in it.
- **Rule unit tests (pure):**
  - 0D: movement is zero, and the router reach is unlimited.
  - 1D: the movement filter keeps only the thread axis.
  - 2D: a solid blocks even a Tiny hero; Hop crosses.
  - 4D: Tiny lowers W and Giant raises it; things far in W are not reachable.
  - 5D: Rewind reaches every thing.
  - 6D: Echo collapses the nearest; an uncollapsed thing is walkable.
  - 7D: hop distance is 3×.
  - 8D: walls are passable at half speed.
  - 9D: the river is walkable; the pulse pulls.
  - 10D: things freeze unless sitting.
  - 11D: nothing collides.
- **Never stuck:** leaving 8D or 11D inside a solid puts the hero on the nearest walkable spot.
- **Switching** allocates nothing per frame and fires once per key press.
- `npm test && npm run build`, then a manual run through all 12 dimensions in `npm run dev`, watching frame time.

## Left to the builder

- Exact visuals, colours and morph curves per look, and camera framing.
- The thread path for 1D (straight line or the village's main road).
- W assignment in 4D (by spawn, deterministic).
- The appearance of each 6D version.
- Wording of names, blurbs and rule toasts.

## Calls Claude made (for the user to check)

- **The dial keys are `[` and `]`**, because the number keys are taken.
- **Earth always starts in 3D**, and the chosen dimension isn't remembered between visits.
- **4D uses size as W**, following the game's own story line (Tiny means −W and Giant means +W).
- **Each of 7D, 8D and 9D gets a different physical-law rule** (gravity, matter, flipped laws). 10D is breath and 11D is light, following the story's table.
- **Leaving a dimension never traps you:** the hero is always moved to the nearest walkable spot.
- **9D's felt rule is the reversed Pulse.** Earth already grants Lightness, so the solid river only changes play if Lightness is lost.
- **8D's siddhi effect:** Earth Dive and Tummo fire Divine Touch around you, so nearby flowers and trees bloom (the things' own touch reactions).
