import type { EarthThing } from './EarthThing';
import type { Reaction, SiddhiEvent } from './SiddhiEvent';

const PASSIVE_COOLDOWN = 20;
/** One passive reaction per thing every few seconds, so a crowd never answers all 48 at once. */
const PASSIVE_GAP = 6;

export class EarthRouter {
  private last = new Map<EarthThing, Map<string, number>>();
  private gap = new Map<EarthThing, number>();

  constructor(private things: EarthThing[]) {}

  /** `ok` drops things the current dimension hides from you (another W slice, an uncollapsed 6D thing). */
  fire(e: SiddhiEvent, reach = 7, now = 0, ok?: (t: EarthThing) => boolean): { thing: EarthThing; reaction: Reaction }[] {
    const hits: { thing: EarthThing; d: number }[] = [];
    for (const t of this.things) {
      if (ok && !ok(t)) continue;
      const d = Math.hypot(t.pos.x - e.at.x, t.pos.z - e.at.z);
      if (d <= reach + t.radius) hits.push({ thing: t, d });
    }
    hits.sort((a, b) => a.d - b.d);
    const out: { thing: EarthThing; reaction: Reaction }[] = [];
    for (const { thing } of hits) {
      if (e.passive) {
        if (thing.anim || now - (this.gap.get(thing) ?? -1e9) < PASSIVE_GAP) continue; // never clobber a keyed reaction
        let m = this.last.get(thing);
        if (!m) this.last.set(thing, (m = new Map()));
        const prev = m.get(e.siddhi);
        if (prev !== undefined && now - prev < PASSIVE_COOLDOWN) continue;
      }
      const reaction = thing.react(e);
      if (!reaction) continue;
      if (e.passive) {
        this.last.get(thing)!.set(e.siddhi, now);
        this.gap.set(thing, now);
      } // only a real reaction starts the cooldown
      thing.play(reaction);
      out.push({ thing, reaction });
    }
    return out;
  }
}
