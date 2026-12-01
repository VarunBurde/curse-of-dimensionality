import { PowerId } from './types';
import { EmblemId } from './characters';

/**
 * Superpowers: gifts from the Watchers. Each is granted at a moment in the story and then
 * stays with you for the rest of the journey (stages after it start with it).
 */
export interface PowerInfo {
  id: PowerId;
  title: string;
  /** Who gives it. */
  giver: string;
  /** The keys, as shown to the player. */
  key: string;
  /** Short label for the HUD chip. */
  chip: string;
  /** What it does, in words a child can follow. */
  what: string;
  /** Why it works (the dimension idea behind it). */
  why: string;
  emblem: EmblemId;
  /** Stage where it is granted (it is already held in any later stage). */
  stage: number;
}

export const POWERS: Record<PowerId, PowerInfo> = {
  hop: {
    id: 'hop',
    title: 'TRIVIKRAMA’S HOP',
    giver: 'a gift from Trivikrama, who strides through the third direction',
    key: 'F',
    chip: 'HOP',
    what: 'Press F to lift up out of the paper for a moment and land on the other side of a wall.',
    why: 'A flat creature can never cross a line on its own. But with one step into “up”, a direction Flatland doesn’t have, every wall is easy to pass over.',
    emblem: 'footprints',
    stage: 2,
  },
  size: {
    id: 'size',
    title: 'HANUMĀN’S SIZE · AṆIMĀ & MAHIMĀ',
    giver: 'a gift from Hanumān, who can be as small as a thumb or as tall as a mountain',
    key: 'Z / X',
    chip: 'TINY / GIANT',
    what: 'Z makes you tiny: walk through mouse holes. X makes you a giant: reach high places. Press the same key again to go back to normal.',
    why: 'To us, a 4D being moving along W looks like it is changing size, the way a ball passing through Flatland looks like a circle that grows and shrinks.',
    emblem: 'gada',
    stage: 3,
  },
  blink: {
    id: 'blink',
    title: 'W-BLINK · THE 4D STEP',
    giver: 'a gift from Hanumān, who leapt across the ocean',
    key: 'F',
    chip: 'BLINK',
    what: 'Look where you want to be. A golden ring shows the spot. Press F: you blink there, even into a sealed glass box!',
    why: 'A box closed on all six sides is still open along W. Step a little way into the fourth direction, move, and step back, and no wall was ever in your way. (Just like lifting a flatworm over its square.)',
    emblem: 'hyperbeing',
    stage: 3,
  },
  time: {
    id: 'time',
    title: 'KĀLA’S TOUCH · REWIND & FAST-FORWARD',
    giver: 'a gift from Brahmā, for whom a day lasts a thousand ages',
    key: 'Q / E',
    chip: 'REWIND / FORWARD',
    what: 'Stand next to something and hold Q to rewind it to how it used to be, or E to fast-forward it to how it will be.',
    why: 'In 5D, time is a direction like left or right. A broken pot was whole a minute ago, just “behind” you in time. You are not fixing it: you are moving it back along time to when it was whole.',
    emblem: 'hourglass',
    stage: 5,
  },
  echo: {
    id: 'echo',
    title: 'THE TIME ECHO',
    giver: 'a gift from Kṛṣṇa, who was in every palace at once',
    key: 'T',
    chip: 'TIME ECHO',
    what: 'Press T to start remembering. Walk somewhere, then press T again: you jump back to where you started, and the you from those moments walks it all again beside you.',
    why: 'If time is a road, the you of one minute ago is still standing back there. Bring that moment forward, and there are two of you at once.',
    emblem: 'hourglass',
    stage: 5,
  },
  branch: {
    id: 'branch',
    title: 'BRAHMĀ’S BRANCH-STEP',
    giver: 'a gift from Brahmā, whose four faces look every way at once',
    key: 'Q / E',
    chip: 'BRANCH STEP',
    what: 'Every choice splits the world into branches. Press Q or E to step sideways into the next branch: the world where the choice went the other way.',
    why: 'In 6D, the possible futures lie side by side like the branches of a tree. You usually only ever see your own branch. From one dimension up, you can step across.',
    emblem: 'timeweave',
    stage: 6,
  },
  fold: {
    id: 'fold',
    title: 'GAṄGĀ’S FOLD',
    giver: 'a gift from Gaṅgā, who flows through three worlds at once',
    key: 'Q E Z C · SPACE',
    chip: 'FOLD',
    what: 'Q / E choose a drier or wetter world, Z / C a warmer or colder one. Press SPACE to fold straight into that world.',
    why: 'Every world that could have grown from the same beginning lies on one big map. Fold the map like paper, and two far-apart worlds touch. No need to walk the long way round through time.',
    emblem: 'river',
    stage: 7,
  },
  matter: {
    id: 'matter',
    title: 'ŚIVA’S MAKING & UNMAKING',
    giver: 'a gift from Śiva Naṭarāja, whose drum begins worlds and whose fire clears them',
    key: 'Q / E',
    chip: 'CREATE / DESTROY',
    what: 'Press Q to turn energy into matter: a stone appears in front of you. Press E at a stone or rock to turn it back into energy.',
    why: 'Matter and energy are the same thing in two forms (E = mc²). You can never make something from nothing, only change energy into matter and back again.',
    emblem: 'atom',
    stage: 8,
  },
  law: {
    id: 'law',
    title: 'THE LAW DIALS',
    giver: 'a gift from Gaṅgā and Śiva, who tamed the force of her fall',
    key: 'Q E · Z C',
    chip: 'GRAVITY / BEND',
    what: 'Q / E turns gravity down and up (jump with SPACE). Z / C bends space less and more, pulling far places closer.',
    why: 'Every universe has rules. In 9D, the rules themselves are directions you can move along. Einstein found that gravity is really space being bent, like a ball on a trampoline.',
    emblem: 'lawgrid',
    stage: 9,
  },
  curl: {
    id: 'curl',
    title: 'THE ANT’S-EYE VIEW',
    giver: 'a gift from the lotus that grows from Viṣṇu',
    key: 'Z',
    chip: 'SHRINK',
    what: 'Press Z to shrink smaller than an ant (and Z again to grow back). Things that looked like thin lines become wide tubes you can walk around.',
    why: 'String theory says some dimensions are curled up too small to see, like the “around” of a garden hose seen from far away. Shrink enough, and you can walk around them.',
    emblem: 'lotus',
    stage: 10,
  },
  brane: {
    id: 'brane',
    title: 'MOVING WHOLE WORLDS',
    giver: 'a gift from the Causal Ocean',
    key: 'Q / E',
    chip: 'MOVE WORLDS',
    what: 'At a control stone, hold Q or E to move whole sheet-shaped universes along the 11th dimension.',
    why: 'In M-theory, a universe can be a thin sheet (a “brane”) floating in an 11th dimension. Some scientists think a big bang happens when two sheets touch.',
    emblem: 'bubbles',
    stage: 11,
  },
};

export class PowerSet {
  private held = new Set<PowerId>();

  /** New run: no powers yet. */
  reset(): void {
    this.held.clear();
  }

  /** Entering a stage: every power granted in an earlier stage is already yours. */
  enterStage(stage: number): void {
    for (const p of Object.values(POWERS)) if (p.stage < stage) this.held.add(p.id);
  }

  has(id: PowerId): boolean {
    return this.held.has(id);
  }

  /** Returns true if this is new (show the card). */
  grant(id: PowerId): boolean {
    if (this.held.has(id)) return false;
    this.held.add(id);
    return true;
  }
}
