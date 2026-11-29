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
