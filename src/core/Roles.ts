/**
 * Co-op jobs: in a shared world, every player has a different power, so the team depends on
 * each other. Everyone always moves their own creature; each special power (a group of keys)
 * belongs to one player per stage. Jobs rotate each stage. In the breakout lock, SPACE is
 * everyone's own (each player breaks through personally).
 */

export interface Job {
  title: string;
  /** What this job does, in a short sentence a child can follow. */
  what: string;
  keys: string[];
}

/** Per stage: [the Hand from above, the Doer, a third power]. Empty `keys` = no special power. */
const JOBS: [Job, Job, Job][] = [
  // 0D
  [
    { title: 'COLD TIDE', what: 'A swims left and catches the blue tide.', keys: ['KeyA', 'ArrowLeft'] },
    { title: 'PULSE KEEPER', what: 'SPACE rings the bell and answers Nārada’s rhythm.', keys: ['Space'] },
    { title: 'WARM TIDE', what: 'D swims right and catches the gold tide.', keys: ['KeyD', 'ArrowRight'] },
  ],
  // 1D
  [
    { title: "ANANTA'S HAND", what: 'Q/E lifts the hidden disk off the wire and holds the red bead still.', keys: ['KeyQ', 'KeyE'] },
    { title: 'SWIMMER', what: 'Swim the wire and reach the green beacon.', keys: [] },
    { title: 'SWIMMER', what: 'Swim the wire and reach the green beacon.', keys: [] },
  ],
  // 2D
  [
    { title: "TRIVIKRAMA'S HAND", what: 'Q/E moves the 3D things above the page: the donut, the shadow toys, the rainbow, the backwards key.', keys: ['KeyQ', 'KeyE'] },
    { title: 'KEY GRABBER', what: 'SPACE picks up and puts down: keys, and the hold on the rising sphere.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hidden 3D shape.', keys: ['KeyH'] },
  ],
  // 3D
  [
    { title: "HANUMĀN'S HAND", what: 'Q/E aims the light for the carrier, then turns the magic block, crystal and tesseract.', keys: ['KeyQ', 'KeyE'] },
    { title: 'CARRIER', what: 'SPACE picks up and places: the rings, the block, the crystal, the lamps.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hint.', keys: ['KeyH'] },
  ],
  // 4D
  [
    { title: 'W-WALKER', what: 'Slide through W (Q/E) and scout the slices for the team.', keys: [] },
    { title: 'CORE KEEPER', what: 'SPACE carries the core and seals the cells.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hint.', keys: ['KeyH'] },
  ],
  // 5D: time (every human has their own power; puzzles give each player a part)
  [
    { title: 'TIME KEEPER', what: 'Rewind (Q) and fast-forward (E) the pot, the bridge and the mango tree.', keys: [] },
    { title: 'PLATE HOLDER', what: 'Stand on a temple plate so the door stays open.', keys: [] },
    { title: 'SCOUT', what: 'Find the next thing that needs mending, and call your friends.', keys: [] },
  ],
  // 6D: branches
  [
    { title: 'BRANCH WALKER', what: 'Step between branches (Q / E) and find what each world is missing.', keys: [] },
    { title: 'KEY CARRIER', what: 'Carry keys, lamps and garlands from one branch to another.', keys: [] },
    { title: 'CHOOSER', what: 'Make the big choices (SPACE) when the world asks.', keys: [] },
  ],
  // 7D: the fold
  [
    { title: 'FOLDER', what: 'Q / E / Z / C pick a world, SPACE folds everyone into it.', keys: [] },
    { title: 'SEED SEEKER', what: 'Walk the new world and pick up the seeds.', keys: [] },
    { title: 'MAP READER', what: 'Watch the map in the corner and tell the folder where to go.', keys: [] },
  ],
  // 8D: matter
  [
    { title: 'MAKER', what: 'Q makes stones and stars out of energy.', keys: [] },
    { title: 'UNMAKER', what: 'E turns matter back into energy for the team.', keys: [] },
    { title: 'SEED KEEPER', what: 'Set how much matter the golden egg starts with.', keys: [] },
  ],
  // 9D: laws
  [
    { title: 'GRAVITY', what: 'Q / E turns gravity down and up.', keys: [] },
    { title: 'SPACE BENDER', what: 'Z / C bends space.', keys: [] },
    { title: 'LEAPER', what: 'Jump (SPACE) and reach the high places.', keys: [] },
  ],
  // 10D: the hidden lotus
  [
    { title: 'PROBE HOLDER', what: 'Q / E: less / more energy for the probe you stand at.', keys: [] },
    { title: 'TINY WALKER', what: 'Z shrinks you to walk around the curled dimension.', keys: [] },
    { title: 'CHOOSER', what: 'Look inside the universe bubbles and choose (SPACE).', keys: [] },
  ],
  // 11D: the ocean of universes
  [
    { title: 'SHEET MOVER', what: 'Q / E moves the sheet-worlds along the 11th dimension.', keys: [] },
    { title: 'LIGHT SENDER', what: 'SPACE at a window sends light down to that world.', keys: [] },
    { title: 'COUPLER', what: 'Q / E at the coupling stone: grow the 11th dimension until the string is a road.', keys: [] },
  ],
];

/**
 * Which job indices (0..2) a player holds. With 2 players the third power is merged into the
 * job that has fewer keys; with 1 player you hold everything. Jobs rotate with the stage.
 */
export function jobsFor(stage: number, slot: number, teamSize: number): number[] {
  if (teamSize <= 1) return [0, 1, 2];
  const jobs = JOBS[stage] ?? JOBS[0];
  if (teamSize === 2) {
    const third = jobs[0].keys.length <= jobs[1].keys.length ? 0 : 1;
    const mine = (slot + stage) % 2;
    return mine === third ? [mine, 2] : [mine];
  }
  return [(slot + stage) % 3];
}

export function jobInfo(stage: number, index: number): Job {
  return (JOBS[stage] ?? JOBS[0])[index];
}

/**
 * Keys this player must NOT use (other players' jobs). SPACE is everyone's own in the
 * breakout lock, and in 0D's breakout each player tears the point with A and D themselves.
 * Superpowers (F hop / blink, Z / X size) are never anyone else's: each player has their own.
 */
export function blockedKeys(stage: number, myJobs: number[], teamSize: number, lock: number, lastLock = 2): Set<string> {
  const blocked = new Set<string>();
  if (teamSize <= 1) return blocked;
  const jobs = JOBS[stage] ?? JOBS[0];
  jobs.forEach((job, i) => {
    if (!myJobs.includes(i)) job.keys.forEach((k) => blocked.add(k));
  });
  if (lock >= lastLock) {
    blocked.delete('Space');
    if (stage === 0) ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].forEach((k) => blocked.delete(k));
  }
  // Mine always win (e.g. a key listed under two jobs I hold)
  myJobs.forEach((i) => jobs[i].keys.forEach((k) => blocked.delete(k)));
  return blocked;
}
