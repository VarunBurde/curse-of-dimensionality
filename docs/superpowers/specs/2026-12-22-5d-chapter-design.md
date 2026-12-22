# The 5D chapter, rebuilt on real five-dimensional geometry

Status: waiting for approval. First of twelve; every other chapter gets its own design.

## Why

You asked for every campaign level from 0D to 11D to be scientifically accurate, better represented and
better to play. 5D goes first because its puzzles are furthest from the science. They are about time (a
broken pot, a fallen bridge, a mango seed), while the game's own guide says a fifth dimension is one more
direction in space.

You haven't said what felt bad to play. The working guess is that the puzzles are "stand here and hold Q"
errands. If that's wrong, correct it before approving.

## Goals

- You solve each puzzle by using a true fact about five dimensions, not by reading about it.
- The fifth direction feels different from the fourth: a move that was enough in 4D is not enough here.
- Unproven physics is labelled where it is used, not only in the Story Book.
- Tārā's bell, the emotional centre of the chapter, stays.

## Non-goals

- Other chapters, new art kits, new dependencies, a general n-dimensional engine.
- 5D on Earth (the Dimension Dial) and the 5D trial boards.

## Anti-goals

- A quiz about five dimensions.
- A puzzle that would work the same with time, colour or any other slider in place of W and V.
- A story power presented as what a dimension *is*.

## Science rules (for all twelve chapters)

1. **Proven maths** drives the puzzles.
2. **Known laws extended to more dimensions** (gravity, orbits) may drive puzzles, described as "if our laws
   held here".
3. **Unproven physics** (Kaluza–Klein, strings, M-theory) may drive a puzzle only with a visible
   "AN IDEA, NOT PROVEN" tag.
4. **Siddhis** (time, branches, folds, matter, laws) are story, and are called gifts.
5. Any simplification is written down in the code and in the chapter's design.

## Approaches

| | What it is | Trade-off |
|---|---|---|
| **A. Rebuild the puzzles inside the existing stages** (recommended) | Keep the walking, camera, co-op, saves and the bell. Replace the rest with five-direction puzzles | Most new work per chapter, and the only one that changes how it plays |
| B. Relabel the time puzzles as spacetime | Change the words, keep the play | Cheap, but time would be the fourth dimension, not the fifth, and the play stays the same |
| C. Reuse the guardian level's 5D engine as the chamber | It already tracks all five numbers exactly | Accurate and quick, but the chamber would repeat the guardian level that follows it |

Approving this document picks A.

## How five directions work in play

You walk in X and Z, and Y is height. Two more numbers are yours:

- **Q / E** slide you along **W**.
- **Z / C** slide you along **V**.

(R stays "restart this puzzle".) A small two-axis gauge shows your W and V as a dot on a square, with marks for
nearby things. W keeps its cyan–magenta tint from 4D. V is shown by pattern as well as colour, so neither
depends on colour vision alone. Touch gets two sliders.

You see a **slice**: only the part of a thing at your own W and V is solid. Nearby parts show as faint ghosts.
Hidden positions are limited to −1…+1 on each axis unless a puzzle says otherwise.

```
   W →                     you are here: (x, y, z, w, v)
 ┌─────────────┐
 │      ◌      │  V       ● you
 │   ●         │  ↓       ◌ a stone's centre
 │         ◌   │
 └─────────────┘
```

## The chamber as a human: "Five Directions"

It stays at seven puzzles, so saved puzzle numbers remain valid.

### I · The room 4D could not open
A stone cell has no door. Its walls run the whole length of W, so the step you learned in 4D fails. They end at
V = +0.3. Slide along V, walk in, light the lamp.
- **True because:** a wall blocks you only if it extends along every direction you could step round it.
- **Co-op:** each player has their own cell and lamp, and all the lamps open the gate.

### II · The stones that swell
The stream is crossed on five-dimensional balls. Each has a centre in W and V. Its solid slice has radius
√(R² − Δw² − Δv²), where Δ is your distance from that centre. Tune toward a stone and it swells; tune away and it
shrinks under your feet. To cross, you find a point in W and V where *both* this stone and the next are big
enough, step, then retune.
- **True because:** that is the exact slice of a 5-ball by 3D space.
- **Failing:** you land back on the near bank. No other loss.
- **Always solvable:** neighbouring stones must share a W–V region where both can be stood on. A test checks it.
- **Co-op:** each player sees the stones from their own W and V. Everyone must cross.

### III · The rod that looks too short
A bronze rod is pinned beside a chasm. Its shadow in our space reaches only part way, because the rest of its
length lies along W and V. Turn it in the XW plane (Q / E) and the XV plane (Z / C) until all of it lies in our
space. Its length never changes; only its shadow does. Then it is solid, and it is your bridge to the terrace.
- **True because:** rotations keep length. 5D has ten independent planes of rotation, against three in 3D.
- **Co-op:** each player owns one turn: XW, XV, and for a third player the ordinary XZ swing. Alone or in a pair,
  the rod already points the right way in XZ.

### IV · Round the hidden circle (AN IDEA, NOT PROVEN)
In this court V is curled into a small circle. Send a lantern round it (Z / C choose −2…+2 turns) and launch it.
A lantern going round V behaves as if it had **electric charge**: the court's magnetic field bends it left or
right, more turns bend it more, and none goes straight. Three bells stand behind pillars, each reachable by one
choice.
- **Based on:** Kaluza (1921) and Klein (1926). Charge is momentum round the fifth direction, and it comes in
  whole steps because the circle closes.
- **Exact:** for a given launch momentum p, the path is an arc of radius p / (qB).
- **Said in the game:** nobody has found this circle, and the simplest version gives the electron the wrong mass.
- **Co-op:** each player owns a lantern and a bell. With two players, the third bell can be rung by either.

### V · The moon that will not stay
A little moon circles a lamp. While W and V are curled up small, gravity falls as 1/r² and the moon keeps its
orbit by itself. Then the two directions open wide. Gravity now falls as 1/r⁴, and the smallest drift grows until
the moon falls in or flies away. Nudge it in or out (Q / E) for two whole orbits, long enough to light the door.
- **True because:** for a pull of 1/rᵖ, circular orbits are stable only when p < 3. In five space dimensions p = 4.
- **Tuning:** orbits last about 12 seconds, so a drift takes about 2 seconds to grow threefold.
- **Failing:** the moon returns to its orbit and the count restarts.
- **Co-op:** one moon each. The door needs all of them up together.

### VI · The bell across time (kept)
The still pool, the night you left and the clapped rhythm stay as they are. Brahmā's gift is introduced here as a
gift: "Five directions are what this world is. Time is what I lend you." The old woman and her question about
rewinding her years move to the pool's edge, and stay optional.

### BREAKOUT · A sixth direction (5D → 6D)
At the sundial, hold SPACE. The 5-cube's 32 corners each pull apart into two: 64, a 6-cube. In the story, one of the
two shadows is the Ajita who stayed home, which leads into 6D's chapter.

## The chamber as a 5D being: "The Whole of It"

It stays at five puzzles. Here you see all five directions at once, from outside.

1. **Thirty-two corners.** Walk the edges of a 5-cube from one corner to the opposite one. Q / E choose a direction,
   SPACE crosses. Some of its 80 edges are dark, so the shortest way of five steps is blocked. *Co-op:* each player
   owns some of the five directions.
2. **The straight path** (AN IDEA, NOT PROVEN). The human's bending lantern, seen whole: on the tube of V it goes
   straight, and only its shadow curves. Choose the turns that take the straight line to the bell. *Co-op:* one bell
   each.
3. **Only three perfect shapes.** From 5D up only the simplex, the cube and the cross-polytope are regular. Three
   turning shadows; touch a corner and its neighbours light. Tell them apart by counting: 6 corners with 5
   neighbours each, 32 with 5, 10 with 8. *Co-op:* one shape each.
4. **The bell across time.** Kept, as Brahmā's gift.
5. **BREAKOUT · A sixth direction.**

## The rest of the 5D chapter

| Level | Now | Change |
|---|---|---|
| Bell road | Tārā's five evenings: story | Words only: time is Brahmā's gift |
| Climb | Time held still with Stambhana: story power | Words only |
| Guardian | Already true 5D: largest unit ball, three regular shapes, 40 touching balls at least | None |

So the bell road and climb keep their current **play**. They teach the time power that 11D needs. If you want
those rebuilt too, say so: it roughly doubles the chapter.

## Text corrections included

- 11D touching balls: 593 becomes 604. Reported in 2026; still shown as "at least".
- 0D guide: "our whole universe began almost like a point" becomes "everything we can see".
- 10D guide: a Calabi–Yau shape is *one* way to curl six dimensions, not the exact one.

The 8D seed, the 4D sandal and the 11D circle/interval mix are play changes, so they wait for their own chapters.
Until 4D's chapter is done, its ending still says "step into time".

## Where it goes in the code

- **Rules:** `src/core/mathND.ts` gains the 5-ball slice, turning a 5D direction in a plane, the charged arc, the
  orbit step and the n-cube, simplex and cross-polytope corners and edges. No DOM or Three.js.
- **Human:** `Chamber5D_Time.ts` keeps the pool, bell, sundial, temple and village, and loses the pot, bridge, mango,
  plates, echo and grove. It is renamed `Chamber5D_Five.ts`. Each new puzzle is its own file in
  `src/chambers/human/five/`.
- **Being:** `Being5D_Loom.ts` keeps Tārā's thread and is renamed `Being5D_Whole.ts`.
- **Words:** `types.ts` (catalog), `Goals.ts`, `BeingForms.ts`, `characters.ts`, `Roles.ts`, `DimensionGuide.ts`,
  `docs/STORY.md`, `docs/CAMPAIGN_STORY.md`.
- **Co-op position:** a friend's presence carries W only. It gains an optional V, read as 0 when missing, so a friend
  elsewhere in W–V is drawn as a ghost.
- **Shared puzzle state** uses the existing `sharedFields` kinds. The host runs the moons and lanterns.
- **Powers:** Time Echo leaves this chamber. It remains wherever else it is used.

## Saves

- Puzzle counts don't change, so old saves load. A save made mid-chamber resumes at the *new* puzzle with that number.
- The save key, the three slots and Tārā's stored choices are untouched.

## Performance

No per-frame allocations in the slice, orbit or lantern updates. Stones, corners and edges are instanced.

## How we will know it works

- **Unit tests:** slice radius at known points; rotation keeps length; every pair of neighbouring stones is
  crossable; every bell has exactly one right number of turns; a nudged 1/r² orbit stays bounded and a 1/r⁴ one does
  not; corner, edge and neighbour counts (32/80, 6/15, 10/40); the 5-cube walk is solvable.
- **Played in the browser:** both forms start to finish, alone; a two-window co-op run; a save made in the old version
  resumed in the new; frame rate compared with today's.
- `npm test && npm run build`.
- **You play it** before the next chapter is designed.

## Left to the builder

Exact layout, stone sizes and timings, sounds, wording of hints, and how ghosts are drawn, within the rules above.

## Sources

- Orbits and dimension: Tegmark, gr-qc/9702052, after Ehrenfest (1917).
- Kaluza–Klein: Overduin and Wesson, gr-qc/9805018. Whole-number charge: hep-th/0111115. The electron-mass
  problem: hep-th/0505049.
- Regular polytopes: arXiv 1210.0601.
- Kissing number in 11D: arXiv 2606.10402.

These were read as search summaries and abstracts. The builder should open the Kaluza–Klein and kissing-number papers
before the in-game wording is final.
