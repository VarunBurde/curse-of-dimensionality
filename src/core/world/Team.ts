import type { Deed } from './Deeds';
import type { Explorer, Friend } from './Explorer';
import type { Realm } from './Realm';
import { QUESTS } from './Towns';

/** Friends further off than this are doing something else: nothing waits for them. */
const TOGETHER = 150;

/** Friends near enough, and well enough, to share this with. */
export const company = (me: Explorer): Friend[] => me.friends.filter((f) => !f.away && !f.down && Math.hypot(f.x - me.x, f.z - me.z) < TOGETHER);

/** Whether the `i`-th of something falls to me, dealt out among those here. */
export const mine = (me: Explorer, i: number): boolean => {
  const with_ = company(me);
  return i % (with_.length + 1) === with_.filter((f) => (f.slot ?? 9) < me.slot).length;
};

/** With friends here: what each kind of quest asks of you together. */
export const TEAM: Record<Deed, string> = {
  song: 'It listens only to two. Play beside it together.',
  relics: 'Each of you hears different pieces. Say where you hear one.',
  targets: 'Take turns: nobody strikes two lamps running.',
  champion: 'It guards whoever is in front. One holds its eye, the other goes round.',
  chase: 'She slips past one alone. Close in on her together.',
  rings: 'Take turns: nobody takes two rings running.',
  riddle: 'One of you has the question, the other the answers. Read them aloud.',
};

type Way = 'both' | 'hear' | 'turns';
const wayOf = (q: number): Way => (QUESTS[q].hidden ? 'hear' : QUESTS[q].spots.length > 1 ? 'turns' : 'both');
/** …and each errand. */
export const teamErrand = (q: number): string =>
  ({ both: QUESTS[q].limit ? 'It takes two: arrive together. One can ride behind the other.' : 'It takes two: one goes up, one waits below to catch it.', hear: 'Each of you hears different ones. Say where you hear one.', turns: 'Take turns: nobody gets two running.' })[wayOf(q)];

/** What still has to happen before I can take the `i`-th thing of an errand, or ''. */
export function needs(r: Realm, me: Explorer, q: number, i: number): string {
  const with_ = company(me),
    p = QUESTS[q].spots[i],
    way = wayOf(q);
  if (!with_.length || way === 'hear') return '';
  if (way === 'turns') return r.tookLast(me.slot, r.questBegun(q)) ? 'You had the last one. Your friend must get this one.' : '';
  return with_.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 12) ? '' : 'Your friend must be here too.';
}
