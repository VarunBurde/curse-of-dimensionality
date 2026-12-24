/** What the line at the top is about, when nothing underfoot decides it. */
export const STORY = 100,
  TRACK = 101;
export interface Asked {
  /** Picked by hand on the map: an errand, STORY, TRACK, or −1. */
  choice: number;
  /** The story's next step is close by, or has one at all. */
  near: boolean;
  story: boolean;
  /** A weapon quest is followed. */
  track: boolean;
  /** An errand whose clock is running, or −1. */
  hurry: number;
  /** Errands under way: `ready` is all found, `begun` when it was asked. */
  errands: { q: number; ready: boolean; begun: number }[];
}
/** An errand's number, STORY, TRACK, or −1 for whatever is at hand. A running clock comes first, then what you chose. */
export function leading(a: Asked): number {
  if (a.hurry >= 0) return a.hurry;
  if (a.choice === STORY ? a.story : a.choice === TRACK ? a.track : a.errands.some((e) => e.q === a.choice)) return a.choice;
  if (a.near) return STORY;
  if (a.track) return TRACK;
  let best: Asked['errands'][number] | undefined;
  for (const e of a.errands) if (!best || +e.ready > +best.ready || (e.ready === best.ready && e.begun > best.begun)) best = e;
  return best?.q ?? -1;
}
