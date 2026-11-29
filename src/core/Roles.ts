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
    { title: 'COLD TIDE', what: 'Hold A when the light turns blue.', keys: ['KeyA', 'ArrowLeft'] },
    { title: 'PULSE KEEPER', what: 'Tap SPACE when the ring glows gold.', keys: ['Space'] },
    { title: 'WARM TIDE', what: 'Hold D when the light turns gold.', keys: ['KeyD', 'ArrowRight'] },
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
    { title: "HANUMĀN'S HAND", what: 'Q/E turns things: the magic block, the crystal through W, the tesseract.', keys: ['KeyQ', 'KeyE'] },
    { title: 'CARRIER', what: 'SPACE picks up and places: the rings, the block, the crystal, the lamps.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hint.', keys: ['KeyH'] },
  ],
  // 4D
  [
    { title: 'W-WALKER', what: 'Slide through W (Q/E) and scout the slices for the team.', keys: [] },
    { title: 'CORE KEEPER', what: 'SPACE carries the core and seals the cells.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hint.', keys: ['KeyH'] },
  ],
  // 5D–6D
  [
    { title: 'FOLDER', what: 'Q/E folds space for the whole team so the branches touch. (You can ride the branches too.)', keys: ['KeyQ', 'KeyE'] },
    { title: 'TIME RIDER', what: 'Ride the branches (A/D, W/S at the fork, SPACE to leap). Stand on the gold switch to hold the gate open for friends.', keys: [] },
    { title: 'TIME RIDER', what: 'Ride the branches (A/D, W/S at the fork, SPACE to leap). Stand on the gold switch to hold the gate open for friends.', keys: [] },
  ],
  // 7D–9D
  [
    { title: 'GRAVITY', what: 'Q/E turns gravity up and down.', keys: ['KeyQ', 'KeyE'] },
    { title: 'LOCKER', what: 'SPACE locks the monoliths in place.', keys: ['Space'] },
    { title: 'CURVATURE', what: 'Z/C bends space.', keys: ['KeyZ', 'KeyC'] },
  ],
  // 10D–11D
  [
    { title: 'TUNER', what: 'Q/E tunes the chosen petal of the lotus.', keys: ['KeyQ', 'KeyE'] },
    { title: 'LIGHT SENDER', what: 'SPACE sends light down to the chosen world.', keys: ['Space'] },
    { title: 'CHOOSER', what: 'A/D chooses the petal and the world below.', keys: ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'] },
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
