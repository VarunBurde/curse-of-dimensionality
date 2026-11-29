/**
 * "YOUR GOAL": who you are in this world and what you're trying to do right now, in words a
 * child can follow. One entry per lock of every stage (the HUD shows it under the lock row).
 * The moment-to-moment instruction still comes from each chamber's centre prompt.
 */

export interface Goal {
  /** What you are trying to do. */
  goal: string;
  /** How to do it (keys in CAPITALS). */
  how: string;
}

/** "YOU ARE …" per stage. */
export const YOU_ARE: string[] = [
  'A TINY SPARK · a point with no size',
  'A LITTLE WORM ON A LINE · you can only go forward and back',
  'A FLATWORM ON A PAGE · you can’t see “up”',
  'A HUMAN · you walk in 3D and see with two eyes',
  'A 4D BEING · you can slide along W',
  'A TIME-WEAVER · you walk along time and switch branches',
  'A LAW-WALKER · you can change gravity and bend space',
  'THE VISITOR · you look down on every world',
];

export const GOALS: Goal[][] = [
  // 0D
  [
    { goal: 'Feel the music of the string.', how: 'When the ring glows gold, tap SPACE. Do it 3 times in a row.' },
    { goal: 'Find which way the tide leans.', how: 'Hold A when the light turns blue (cold). Hold D when it turns gold (warm). Fill both bars.' },
    { goal: 'Stretch yourself into a line!', how: 'Hold A and D together until your point tears open into a line.' },
  ],
  // 1D
  [
    { goal: 'Swim past the golden wall.', how: 'The wall is a slice of a disk passing by. Wait until it shrinks away, then swim through (A / D).' },
    { goal: 'Hide inside the hollow ring, then get out the other side.', how: 'Slip in when its left wall opens, wait while the red bead passes, and leave when the right wall opens.' },
    { goal: 'Bend your line into a brand-new direction!', how: 'Push the golden block all the way to the right, then hold SPACE.' },
  ],
  // 2D: the storybook
  [
    { goal: 'Guess which 3D toy is visiting your page (3 visitors).', how: 'Watch the golden slice grow and shrink, then stand on the picture of the toy it is.' },
    { goal: 'Cross the gap to the green hexagon.', how: 'The donut above can make a bridge. Hold Q or E until its two circles join, then slither across.' },
    { goal: 'Open all three doors and reach the green hexagon.', how: 'Turn each toy (Q / E) until its shadow matches the shape drawn on its door. Together: each of you turns the toy over your own coloured door.' },
    { goal: 'Bounce the sunbeam into the blue crystal.', how: 'Stand next to a mirror and turn it with Q / E (it clicks into place when you let go). Use all three mirrors. Together: each of you turns your own coloured mirror.' },
    { goal: 'Get the golden key out of the box that has no door.', how: 'Turn the rainbow (Q / E) so one foot lands on the key. Stand in the other foot, press SPACE, then take the key to the green hexagon.' },
    { goal: 'Collect 4 drops of Gangā and fill the lotus pot.', how: 'Face a square and press F to hop over its wall. Red walls are too tall to hop. Together: collect the drops with YOUR colour ring.' },
    { goal: 'Build a bridge of boxes across the ink river.', how: 'Walk into a box to push it. Line all three boxes up in ONE row, then push them into the ink one after another. Stuck? Press R.' },
    { goal: 'Open both doors with the letter keys.', how: 'SPACE picks up a key. If the door wants it backwards, HOP (F) while carrying it. Turn it with Q / E, then SPACE at the door.' },
    { goal: 'Press all three footprints at the same time.', how: 'Hop into each square and stand on its footprint. Each one glows for 12 seconds after you leave it, so be quick! Together: each of you stands on one.' },
    { goal: 'Ride the giant ball up out of Flatland!', how: 'Go to the middle of the circle. When it turns green (rising), hold SPACE.' },
  ],
  // 3D: the temple
  [
    { goal: 'Lift the ring out of Flatland and put it in the socket.', how: 'Walk over the golden ring under the glass floor, press SPACE to lift it, carry it over the little wall, SPACE at the green socket.' },
    { goal: 'Push the magic block through all three holes.', how: 'Pick it up with SPACE and carry it to the wall. Q / E turns it to show its circle, square or triangle side (watch its shadow on the wall). Stand at the matching hole and press SPACE to push it through.' },
    { goal: 'Bring Rāma’s ring to the high altar.', how: 'Press Z to become tiny, walk through the mouse door and pick up the ring (SPACE). Walk out, press Z again, then X to become a giant and put the ring on the tall altar (SPACE).' },
    { goal: 'Find the hidden picture.', how: 'There are three pairs of golden footprints. Stand on one (you will look through your own eyes) and turn slowly with ← → or by dragging. Only one spot makes the pieces join into a picture. Then hold still!' },
    { goal: 'Play the temple’s tune back on the bells (3 tunes).', how: 'Watch and listen: the bells glow as they ring. Then ring them in the same order (SPACE next to a bell). Forgot it? SPACE at the big gong plays it again. Playing together: ring only the bells in your colour, when their turn comes.' },
    { goal: 'Turn the left-handed crystal into a right-handed one.', how: 'Pick up the cyan crystal (SPACE) and put it in the purple well in the middle (SPACE). Hold E to turn it through W until it turns green, then put it in the green frame on the east side (SPACE).' },
    { goal: 'Rescue the 3 lamps from the sealed glass boxes.', how: 'Turn until the golden ring on the floor is inside a box: that is where you will land. Press F to blink inside, SPACE to take the lamp, blink out again with F, and put the lamps on the brass stand by the gate (SPACE). Playing together: each box has one player’s colour, and only that player can blink into it.' },
    { goal: 'Bounce the sunbeam all the way to the lotus lamp.', how: 'Stand next to a mirror and hold Q / E to turn it (let go and it clicks into place). Send the beam from mirror to mirror. The last mirror is on an island in the pool, so W-Blink (F) onto it. Playing together: each player turns the mirror in their colour.' },
    { goal: 'Leap out of the sealed room after Hanumān!', how: 'Hold Q / E until the tesseract glows pink, step into its middle, then hold SPACE to follow Him through W.' },
  ],
  // 4D
  [
    { goal: 'Carry the glowing core to the pink ring.', how: 'SPACE picks up the core. Halfway across, slide along W (Q / E) so the next bridge appears under you. F blinks you ahead.' },
    { goal: 'Trap the core so it can’t escape along W.', how: 'A box only has walls in 3D. Slide to W −1.5 (Q) and press SPACE, then to W +1.5 (E) and press SPACE.' },
    { goal: 'Stand on three plates at once!', how: 'Visit each plate at its own W (blue, violet, pink) and press SPACE to leave a golden copy of yourself there. Friends can hold plates too!' },
  ],
  // 5D–6D
  [
    { goal: 'Open the gate on the upper branch.', how: 'Go to the gold switch on the lower branch, press SPACE to leave an echo there, go back to the start, then take the upper branch (W). Playing together? A friend standing on the switch holds the gate open too!' },
    { goal: 'Jump across to the other branch.', how: 'Ride to the blue ring, hold E to fold space until the two rings touch, then press SPACE.' },
    { goal: 'Catch a thread from another universe!', how: 'Ride the upper branch to its end, hold E to fold upward until you touch the blue thread, then press SPACE.' },
  ],
  // 7D–9D
  [
    { goal: 'Float the sunken bridge and walk across.', how: 'Hold Q to turn gravity upside down until the stones float level, then SPACE to lock them.' },
    { goal: 'Bend the path around the black hole.', how: 'Set gravity near zero (Q / E) and bend space with C until the blue path curves around, then SPACE.' },
    { goal: 'Fold the worlds so the pink shrine comes to you.', how: 'Stand at the start and hold SPACE.' },
  ],
  // 10D–11D
  [
    { goal: 'Open the lotus.', how: 'Pick a petal with A / D and tune it to the middle (55%) with Q / E. Do all three.' },
    { goal: 'Send your light down to every world below.', how: 'Choose a world with A / D and press SPACE. Do all four.' },
    { goal: 'Go home to where you began.', how: 'Hold SPACE.' },
  ],
];

export function goalFor(stage: number, lock: number): Goal | null {
  const g = GOALS[stage];
  if (!g) return null;
  return g[Math.min(g.length - 1, Math.max(0, lock))] ?? null;
}
