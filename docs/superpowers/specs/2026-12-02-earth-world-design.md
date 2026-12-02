# Earth: Tārā's village in god mode (project 2 of 3)

## Why

After finishing the game, the player can walk on **Earth** with every siddhi unlocked, like a god mode. The point is play: use the powers on Earth's people and objects and see each one respond. Project 1 (`src/siddhi/SiddhiKit.ts` behind `SiddhiWorld`) made the powers reusable. This project builds the world they act on. Project 3, the dimension dial (0D–11D transforms of Earth), comes later and only needs a hook from here.

## Goals

- **A new place: Tārā's village**, where the story ends (old Tārā under the enormous mango tree). It should be about island-sized, in the same toon art style.
- **God mode:** all 26 powers and all boons (villager and shrine) are active from the first frame. No hearts, no damage, no doubts.
- **Everything responds:** every one of the 77 siddhis does something visible on Earth (a person, an animal or an object reacting with movement, sound and a short line or toast). A test enforces this.
- **Reactions only:** no quests, goals, scores or routines. People idle and wander a little, and react when a power touches them.
- **The way in:**
  - The completion screen gets a **WALK ON EARTH** button.
  - Once the game has been finished, the title screen also shows **WALK ON EARTH**.
  - The unlock is saved under its own key, because the finale clears progress (`main.ts` `finale()` → `progress.clear()`).
- **The way out:** Esc or a **GO HOME** button returns to the title screen.

## Non-goals

- The dimension dial (project 3). Earth only has to keep its things in a form project 3 can transform later.
- Co-op on Earth. Earth is solo-only, as the island is today.
- New siddhis, or changes to how any siddhi works on the island.
- Stories, quests, collectibles, daily routines (options B and C, not chosen).

## Anti-goals (failure even if it "works")

- A siddhi that does nothing on Earth. God mode with dead keys breaks the promise.
- The island changing in any way.
- Frame drops: no per-frame allocations in Earth's update loop, and a cap on animated people and animals (about 30).
- Earth code leaking into `src/siddhi/`, or island words leaking into Earth's world interface answers.

## Approaches considered

1. **A reaction table:** one central (thing kind × siddhi → reaction) table. It's the easiest to check for coverage. Not chosen.
2. **Each thing codes its own reactions** (chosen by the user). Each kind of person, animal and object is a small class that handles the siddhis that make sense for it. A coverage test still proves every siddhi lands somewhere (see Testing).
3. **Reuse the island class with a new map.** Rejected earlier: Earth would share a 3,200-line class.

## Design

### Files

- `src/earth/Earth.ts`: the controller, shaped like `Overworld`. It builds the scene, creates the `SiddhiKit` with every ability and boon, implements `SiddhiWorld`, and runs the camera and HUD. It has `enter()`, `update(dt, elapsed, input)` and `dispose()`, mirroring `Overworld`.
- `src/earth/EarthMap.ts`: layout data (positions of landmarks, people and objects) plus ground, water and collision queries. It has no Three.js dependency, so it is testable in node.
- `src/earth/things/`: one file per kind of thing (below). Each extends a small base, `EarthThing`, with `kind`, `pos`, `radius`, `mesh`, `react(e: SiddhiEvent): Reaction | null` and `update(dt)`.
- `src/earth/SiddhiEvent.ts`: the event type, `{ siddhi: AbilityId | BoonId; at; reach?; dir? }`, plus `Reaction` (an animation name, an optional line or toast, an optional sound). Pure, with no Three.js.
- `src/overworld/HeroArt.ts`: `buildHero` moves here unchanged from `Overworld.ts`, so both worlds share it.
- `main.ts`: the WALK ON EARTH entry points, the unlock flag, and Esc / GO HOME back to the title.

### How a siddhi reaches a thing

The kit already calls the world for every power that touches something: `pulse`, `echo`, `tummo`, `mauna`, `fireRay`, `befriendNearest`, `swapNearest`, `dropPetal`, `recallTarget` and the rest. Earth's `SiddhiWorld` answers turn each call into a `SiddhiEvent`. They send it to the things within reach, and each thing that returns a `Reaction` plays it.

Every keyed siddhi also fires one event to the things near the hero on the frame its key is pressed. That covers the powers that only change the hero's own body (size, bush form, flight, dive, ward, sitting, dusk, blink, fold, twin…): for example, people nearby see you go giant and react.

Passive boons have no key. Earth gives each one a continuous effect near the hero, checked every few frames, not every frame. Examples:
- jvalana: people warm their hands by you.
- odor: flowers open where you walk.
- prophecy: a child guesses your next move.

### Village contents (the builder may add more, never fewer)

| Kind | Examples of reactions |
|---|---|
| **Tārā** (old, under the mango tree) | Laughs at Tiny; claps the bell rhythm at Nāda Pulse; Recall points to her memory of you; Samādhi: she sits with you |
| **Children** | Chase your Second Self; gasp at Blink; mimic Mauna; follow your Petal Wind |
| **Market crowd** (vendors, shoppers) | Parts around a Giant; freezes at Mauna; scatters at Thread Dash; can't find you as a bush |
| **Potter + pots** | Rewind un-breaks a pot; Fold Time dries clay; Tummo fires the kiln |
| **Priest + temple bells** | Bells ring at Nāda Pulse; lamps light at the fire ray; Echo answers from the inner shrine |
| **Fisherman + river ghat** | Lightness: you walk the river and he drops his net; Earth Dive bubbles under the boat |
| **Cows, goats, dogs, birds** | Vasita: an animal follows you; Parakaya swaps you with it; Mauna: the cow lies down; birds scatter at Pulse |
| **Kulfi cart (ice block)** | Tummo melts it, and the children cheer |
| **Boulders, walls, mango and banyan trees, a well, a kite** | Giant shoves boulders; Earth Dive under walls; Echo finds a coin in the well; Flight catches the kite |

### God mode

`kit.abilities` gets every `AbilityId` and `kit.boons` every `BoonId`. Earth's `hurt()` always returns false, `heal()` does nothing, and there are no doubts. Powers aimed at doubts on the island are retargeted on Earth:
- Pulse: bells and birds.
- Fire ray: lamps and stoves.
- Vasita: animals.
- Parakaya: animals and people.
- Divine Touch: a tree or flower you touch blossoms.

Siddhis that need a place get Earth places:
- Page Fold, bhuvana fold and Ṭayy: the village landmarks (mango tree, market, temple, ghat, well, hill), each fold stop tagged.
- Recall: the nearest person or thing you haven't tried a siddhi on yet.
- Phowa: lifts your sight into the sky for a few seconds, showing the village from above, and then you return. It never ends the session.
- Rainbow Body: SPACE under the mango tree beside Tārā, as at the island's tree. The village glows in every colour, and you stay on Earth afterwards.

### HUD and camera

Earth reuses the island's DOM HUD elements (`ow-hud`, `ow-abilities`, `ow-boons`, `ow-toast`) to list the powers and show toasts, with hearts and petals hidden. It uses the same follow camera and Far Sight zoom as the island. Exactly how that code is shared is left to the builder (a copy is acceptable if extracting it would put the island at risk).

### Hook for project 3

Each `EarthThing` keeps its own `pos` (plain x, z) and builds its own mesh, so a later dimension dial can re-place or re-shape things without rewriting their reactions. No dial work happens here.

## Testing

- **Coverage test (the god-mode promise):** build the Earth world logic in node (map, things and the event router, without Three.js meshes). For every `AbilityId` and every `BoonId`, fire that siddhi at the spot best placed for it, and assert at least one `Reaction`. Every siddhi gets one test case.
- **Unit tests:** the map's ground and water queries, the unlock flag (set by the finale, survives `progress.clear()`), that a key press fires its event once, and that a passive siddhi makes the same thing react at most once every 20 s.
- **The island is untouched:** the existing 129 tests still pass; `buildHero` moves without changes.
- `npm test && npm run build`, then a manual walk in `npm run dev`: try every key, and check frame time with all people on screen.

## Left to the builder

- Exact layout, meshes and colours, within the island's toon style.
- Reaction animations: simple procedural ones (hop, spin, sit, run, follow, look) are enough.
- The words of each reaction line.
- How Earth shares camera and HUD code with the island.

## Calls Claude made (for the user to check)

- **The Earth world is Tārā's village, under the mango tree from the ending.** That is where the story says Ajita comes home.
- **The way in is two buttons:** WALK ON EARTH on the completion screen, and on the title screen once the game is finished. The unlock is saved separately, so finishing the game doesn't clear it.
- **Earth is solo-only, like the island.** Co-op could come later.
- **Passive boons get gentle, continuous Earth effects**, because "every siddhi does something" includes them.
- **Powers aimed at doubts get Earth targets instead**, since Earth has no doubts.
