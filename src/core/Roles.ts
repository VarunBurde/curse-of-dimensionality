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
    { title: 'LOW HAND', what: 'A pushes the bell one way and slides the note lower.', keys: ['KeyA', 'ArrowLeft'] },
    { title: 'PULSE KEEPER', what: 'SPACE hushes the bells, takes a note, and answers Nārada’s rhythm.', keys: ['Space'] },
    { title: 'HIGH HAND', what: 'D pushes the bell the other way and slides the note higher.', keys: ['KeyD', 'ArrowRight'] },
  ],
  // 1D
  [
    { title: "ANANTA'S HAND", what: 'Q/E lifts the disk, stills the red bead and the dark doors, strikes from the far end, and pulls the props.', keys: ['KeyQ', 'KeyE'] },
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
    { title: 'CORE KEEPER', what: 'SPACE carries the core and the key. Everyone shuts a wall of their own.', keys: ['Space'] },
    { title: 'SEER', what: 'Press H to show everyone the hint.', keys: ['KeyH'] },
  ],
  // 5D: five directions (every human has their own W and V; puzzles give each player a part)
  [
    { title: 'W-TURNER', what: 'Light the first lamp, and turn the rod out of W.', keys: [] },
    { title: 'V-TURNER', what: 'Light the second lamp, and turn the rod out of V.', keys: [] },
    { title: 'STEADY HAND', what: 'Light the third lamp, and swing the rod straight ahead.', keys: [] },
  ],
  // 6D: branches
  [
    { title: 'THE ONE WHO LEFT', what: 'Walk the road’s Ajita, push the raft across, carry the lantern end.', keys: [] },
    { title: 'THE ONE WHO STAYED', what: 'Walk the Ajita at home, push the raft along, carry the dark end.', keys: [] },
    { title: 'THREAD HOLDER', what: 'Tie the two together, throw the rope, turn the ladder from the middle.', keys: [] },
  ],
  // 7D: the fold
  [
    { title: 'FIRST HAND', what: 'Touch the first of a pair, hear the far bell, join the first two stones.', keys: [] },
    { title: 'SECOND HAND', what: 'Touch the second of a pair, hear the left bell, join the next two.', keys: [] },
    { title: 'THIRD HAND', what: 'Walk out ahead on the bridges, hear the right bell, join the last two.', keys: [] },
  ],
  // 8D: matter
  [
    { title: 'WEST MAKER', what: 'Q makes stones whose twin goes west.', keys: [] },
    { title: 'EAST MAKER', what: 'E makes stones whose twin goes east.', keys: [] },
    { title: 'SEED KEEPER', what: 'Set how much matter the golden egg starts with.', keys: [] },
  ],
  // 9D: laws
  [
    { title: 'FIRST HAND', what: 'Three dials of the nine, the top lock, the light that goes over.', keys: [] },
    { title: 'SECOND HAND', what: 'Three dials more, the lower lock, the light that goes under.', keys: [] },
    { title: 'THIRD HAND', what: 'The last three dials, and letting the river fall.', keys: [] },
  ],
  // 10D: the hidden lotus
  [
    { title: 'PULL WATCHER', what: 'Walk the stones; SPACE plants a petal where the pull grows faster.', keys: [] },
    { title: 'TINY WALKER', what: 'Z shrinks you to walk around the curled dimension.', keys: [] },
    { title: 'SONG SETTER', what: 'Q / E: travel, winding or size of the little circle.', keys: [] },
  ],
  // 11D: the ocean of universes
  [
    { title: 'SHEET MOVER', what: 'Q pushes the top sheet-world, E the bottom one: in time with its swing.', keys: [] },
    { title: 'LIGHT SENDER', what: 'SPACE at a window sends light down to that world.', keys: [] },
    { title: 'COUPLER', what: 'Q / E at a coupling stone: hold the road open while the others cross.', keys: [] },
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
  // 4D's eight walls: each player shuts their own
  if (stage === 4 && lock === 1) blocked.delete('Space');
  // Mine always win (e.g. a key listed under two jobs I hold)
  myJobs.forEach((i) => jobs[i].keys.forEach((k) => blocked.delete(k)));
  return blocked;
}
