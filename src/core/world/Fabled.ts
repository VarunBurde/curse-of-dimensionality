import type { StorageLike } from '../ProgressStore';
import { HOUSES } from './Cities';
import { WONDERS } from './Countries';
import { ASCENT_SITES, SEA, ground } from './Land';
import { CAMPS } from './Sites';
import { FOLK, SEEDS, STEEDS } from './Towns';
import { WYRMS } from './Wyrms';

/**
 * Creatures out of the world's old tales, each living where it would like to. None of them will fight you. Whoever greets one hears
 * what is told of it where it comes from, and goes on rested. Whoever has heard both its tales is its friend, and can call it (Companion). Gods, and beings that living peoples hold sacred, are left out.
 */
export type FabledKind = 'griffin' | 'sphinx' | 'phoenix' | 'pegasus' | 'qilin' | 'kitsune' | 'haetae' | 'sleipnir' | 'cusith' | 'simurgh' | 'yali' | 'lamassu' | 'anansi' | 'ahuizotl' | 'jackalope' | 'sarimanok' | 'firebird' | 'boitata';
export interface Fabled {
  kind: FabledKind;
  name: string;
  /** Whose tales it comes from. */
  from: string;
  /** Its own words, one at each greeting, round and round. */
  says: string[];
  x: number;
  z: number;
  /** Goes from place to place through the air. */
  wing?: boolean;
}

/** How far from its middle a creature walks. */
export const ROAM = 7;
/** How near one stands to greet it, and how near a friend must be to have the good of it too. */
export const GREET = 5.2;
export const TOGETHER = 16;
/** Seconds without tiring that a greeting gives. */
export const RESTED = 90;

/** Level, dry and out of everybody's way, as near as possible to where it is wanted. */
function haunt(x0: number, z0: number, taken: readonly { x: number; z: number }[]): { x: number; z: number } {
  for (let r = 0; r < 110; r += 5)
    for (let k = 0; k < (r ? 20 : 1); k++) {
      const x = x0 + Math.cos(k * 0.314) * r,
        z = z0 + Math.sin(k * 0.314) * r,
        y = ground(x, z);
      let good = y > SEA + 1.2;
      for (let i = 0; good && i < 12; i++) for (const q of [4, ROAM + 3]) {
        const h = ground(x + Math.cos(i * 0.524) * q, z + Math.sin(i * 0.524) * q);
        good &&= h > SEA + 0.6 && Math.abs(h - y) < q * 0.3;
      }
      const off = (list: readonly { x: number; z: number }[], d: number): boolean => list.every((p) => Math.hypot(p.x - x, p.z - z) > d);
      if (good && ASCENT_SITES.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 14) && off(CAMPS, 48) && off(WYRMS, 48) && off(WONDERS, 30) && off(HOUSES, 16) && off(FOLK, 14) && off(SEEDS, 9) && off(STEEDS, 16) && off(taken, 40)) return { x, z };
    }
  throw new Error(`No place for a creature near ${x0}, ${z0}`);
}

const WANTED: Fabled[] = [
  { kind: 'jackalope', name: 'The jackalope', from: 'American tall tales', x: -62, z: -34, says: [
    'The jackalope: Folks in Wyoming swear by me. When the cowboys sang at night, I sang it back to them from the dark, in a fine tenor.',
    'The jackalope: Am I real? Two brothers put antlers on a hare in the nineteen-thirties, and I have been too busy to ask since.' ] },
  { kind: 'griffin', name: 'The griffin', from: 'Scythia and Greece', x: 238, z: 30, wing: true, says: [
    'The griffin: Half an eagle, half a lion, and all of me on guard. North of the Scythians there is gold in the ground, and I sit on it.',
    'The griffin: People ask what a griffin wants with gold. Nothing. I want people not to have it. Look what they do.' ] },
  { kind: 'sphinx', name: 'The sphinx', from: 'Egypt', x: 160, z: -62, says: [
    'The sphinx: My cousin at Thebes, in Greece, asks riddles and eats those who are wrong. I am from Egypt. I only guard, and look at the sunrise.',
    'The sphinx: Four feet in the morning, two at noon, three in the evening. That one is hers. The answer is you. It was always going to be you.' ] },
  { kind: 'phoenix', name: 'The phoenix', from: 'Greek tales of Egypt and Arabia', x: 262, z: 205, wing: true, says: [
    'The phoenix: Every five hundred years, the Greeks said, I carry my father to the temple of the sun. Later they told it better: I burn, and I am my own child.',
    'The phoenix: You are afraid of ending. I have done it often. The hard part is the first morning, when nobody knows your name.' ] },
  { kind: 'pegasus', name: 'Pegasus', from: 'Greece', x: -92, z: -150, wing: true, says: [
    'Pegasus: I stamped once on Mount Helicon, and a spring came up. Whoever drinks from it writes poems. I am sorry about some of them.',
    'Pegasus: Bellerophon rode me against the Chimaera, and won. Then he wanted to ride to heaven. I went. He did not.' ] },
  { kind: 'qilin', name: 'The qilin', from: 'China', x: -30, z: -440, says: [
    'The qilin: Look behind me. Not one blade bent. I do not step on what is alive, not even on grass.',
    'The qilin: I come when someone wise is about to be born, or to rule. Do not look so hopeful. Do not look so doubtful, either.' ] },
  { kind: 'kitsune', name: 'The nine-tailed fox', from: 'Japan', x: -300, z: -40, says: [
    'The nine-tailed fox: A fox that lives a hundred years may learn to look like somebody. The ninth tail comes near a thousand. I stopped counting birthdays at the sixth.',
    'The nine-tailed fox: Did you see a lady with a lamp on this road? No? Then she was very good. She was me.' ] },
  { kind: 'haetae', name: 'The haetae', from: 'Korea', x: 205, z: 350, says: [
    'The haetae: I eat fire. That is why they carved me in stone before the palace in Seoul. This barley is dry, so here I am.',
    'The haetae: I also know who is in the right in a quarrel. It is why nobody asks me to dinner.' ] },
  { kind: 'sleipnir', name: 'Sleipnir', from: 'The Norse', x: -222, z: -226, says: [
    'Sleipnir: Eight legs. Go on and count. The best of all horses, the poems say, and Odin rides me between the living and the dead.',
    'Sleipnir: My mother was Loki. Yes, mother. It is a long story, and there is a wall in it.' ] },
  { kind: 'cusith', name: 'The cù-sìth', from: 'The Scottish Highlands', x: 480, z: 70, says: [
    'The cù-sìth: Big as a young bull, and green as the hill I live in. I hunt without a sound. Then I bark three times. Be indoors by the third.',
    'The cù-sìth: One. That was only so you would know what it sounds like. Go on with your walk.' ] },
  { kind: 'simurgh', name: 'The Sīmurgh', from: 'Persia', x: 330, z: -260, wing: true, says: [
    'The Sīmurgh: They left a white-haired baby on my mountain. I raised him. When he went home I gave him a feather: burn it, and I will come.',
    'The Sīmurgh: Attar tells of birds who crossed seven valleys to find their king, me. Thirty were left. In Persian, thirty birds is “sī murgh”. They looked, and saw themselves.' ] },
  { kind: 'yali', name: 'The yāḷi', from: 'South India', x: 30, z: 350, says: [
    'The yāḷi: A lion’s body, an elephant’s trunk, and stronger than both. In Tamil country I hold up temple halls. I am the pillar that looks at you.',
    'The yāḷi: There is a stone ball rolling in my mouth. You can turn it with a finger, and never take it out. Ask the mason how. He will only smile.' ] },
  { kind: 'lamassu', name: 'The lamassu', from: 'Assyria', x: 330, z: 250, says: [
    'The lamassu: I stood in the gates of Nineveh. From the front I stand still. From the side I walk. Count my legs, and you will see how the carver did it.',
    'The lamassu: Five. You counted. Most kings only bowed.' ] },
  { kind: 'anansi', name: 'Anansi', from: 'The Akan of Ghana', x: -400, z: 120, says: [
    'Anansi: All the stories in the world belonged to Nyame, up in the sky. I asked the price. Hornets, a python, a leopard. I am small. I brought all of them, tied up.',
    'Anansi: How do you catch a python? You tell it you had an argument about how long it is, and hold up a stick. Everybody likes to be measured.' ] },
  { kind: 'ahuizotl', name: 'The ahuizotl', from: 'The Aztecs', x: -215, z: 430, says: [
    'The ahuizotl: Black, small, spiky when wet. The old Mexican books draw me with a hand at the end of my tail. Would you like to shake it?',
    'The ahuizotl: I cry like a child by the water, so that somebody kind comes close. You came. Good. Now remember never to do that.' ] },
  { kind: 'sarimanok', name: 'The sarimanok', from: 'The Maranao of the Philippines', x: 175, z: 432, wing: true, says: [
    'The sarimanok: Every colour there is, and a fish in my claws. By Lake Lanao they carve me over the door, for good fortune.',
    'The sarimanok: Fortune is mostly breakfast. But one should dress for it.' ] },
  { kind: 'firebird', name: 'The firebird', from: 'Russia', x: 262, z: -320, wing: true, says: [
    'The firebird: One of my feathers lights a whole room. Prince Ivan picked one up off the road. His horse told him not to.',
    'The firebird: Whoever finds the feather wants the bird. Whoever has the bird wants the princess. It never stops at the feather. Yours stops here. Well done.' ] },
  { kind: 'boitata', name: 'The boitatá', from: 'The Tupi of Brazil', x: -190, z: 290, says: [
    'The boitatá: A snake of fire that burns nothing. I look for those who set light to the fields, and I look at them. That is usually enough.',
    'The boitatá: In the long night I ate only eyes, they say, and the light in them stayed in me. That is why I shine. I have never liked that story.' ] },
];
export const FABLED: Fabled[] = [];
for (const f of WANTED) FABLED.push({ ...f, ...haunt(f.x, f.z, FABLED) });

export interface Stance {
  x: number;
  z: number;
  face: number;
  /** How far it is off the ground, and how fast it goes. */
  up: number;
  speed: number;
}
const STAND = 17,
  GO = 5;
const post = (i: number, n: number): { x: number; z: number } => {
  const a = n * 2.4 + i * 1.7,
    r = ROAM * (0.55 + 0.45 * Math.sin(n * 1.9 + i));
  return { x: FABLED[i].x + Math.cos(a) * r, z: FABLED[i].z + Math.sin(a) * r };
};
/** Where one of them is by the world's own clock, which friends share: so all see it in the same place, and nothing need be sent. */
export function stance(i: number, clock: number, out: Stance): Stance {
  const t = clock + i * 3.7,
    n = Math.floor(t / (STAND + GO)),
    s = t - n * (STAND + GO),
    a = post(i, n),
    b = post(i, n + 1),
    u = Math.max(0, (s - STAND) / GO),
    k = u * u * (3 - 2 * u),
    far = Math.hypot(b.x - a.x, b.z - a.z);
  out.x = a.x + (b.x - a.x) * k;
  out.z = a.z + (b.z - a.z) * k;
  out.speed = u ? (far * 6 * u * (1 - u)) / GO : 0;
  out.up = FABLED[i].wing ? 2.6 * Math.sin(Math.PI * k) : 0;
  const was = post(i, n - 1),
    old = Math.atan2(a.x - was.x, a.z - was.z),
    next = Math.atan2(b.x - a.x, b.z - a.z),
    q = Math.min(1, Math.max(0, (s - STAND + 1.4) / 1.4));
  out.face = old + Math.atan2(Math.sin(next - old), Math.cos(next - old)) * q;
  return out;
}

export const FABLED_KEY = 'cod.fabled';
/** Which of them I have met, and what happens when somebody greets one. */
export class Menagerie {
  met: boolean[] = FABLED.map(() => false);
  /** Those whose two tales I have heard: they come when I call. */
  friends: boolean[] = FABLED.map(() => false);
  /** The one I called last, or −1. */
  last = -1;
  /** Greetings given in this world since it was opened, by anybody. These only grow. */
  greeted: number[] = FABLED.map(() => 0);
  private heard: number[] | null = null;
  private at: Stance = { x: 0, z: 0, face: 0, up: 0, speed: 0 };
  get count(): number {
    let n = 0;
    for (const m of this.met) n += +m;
    return n;
  }
  /** Whom the call would bring: the last one called, else the first friend. −1: nobody yet. */
  get ready(): number {
    return this.friends[this.last] ? this.last : this.friends.indexOf(true);
  }
  /** The one in reach, or −1. `away`: gone to somebody's side. */
  near(x: number, y: number, z: number, clock: number, hidden: (x: number, z: number) => boolean, away?: (i: number) => boolean): number {
    for (let i = 0; i < FABLED.length; i++) {
      const f = FABLED[i];
      if (Math.abs(f.x - x) > 16 || Math.abs(f.z - z) > 16 || hidden(f.x, f.z) || away?.(i)) continue;
      stance(i, clock, this.at);
      if (Math.hypot(this.at.x - x, this.at.z - z) < GREET && Math.abs(ground(this.at.x, this.at.z) - y) < 4) return i;
    }
    return -1;
  }
  private lines = FABLED.map(() => 0);
  /** What it says. `fresh`: it is the first time. `friend`: with this one I have heard all it had to tell, and it is my friend. */
  hearken(i: number): { line: string; fresh: boolean; friend: boolean } {
    const f = FABLED[i],
      fresh = !this.met[i],
      friend = !fresh && !this.friends[i],
      n = fresh ? 0 : friend ? 1 : this.lines[i];
    this.met[i] = true;
    this.friends[i] ||= friend;
    this.lines[i] = (n + 1) % f.says.length;
    return { fresh, friend, line: f.says[n] };
  }
  greet(i: number): { line: string; fresh: boolean; friend: boolean } {
    this.greeted[i]++;
    if (this.heard) this.heard[i] = this.greeted[i];
    return this.hearken(i);
  }
  /** A friend's greetings: which of them are new. Whatever they had done before I came is not news. */
  hear(v: readonly number[]): number[] {
    if (v.length !== FABLED.length || !v.every((n) => Number.isInteger(n) && n >= 0 && n < 1e6)) return [];
    const first = !this.heard,
      news = v.flatMap((n, i) => (n > this.greeted[i] ? [i] : []));
    for (const i of news) this.greeted[i] = v[i];
    this.heard = [...this.greeted];
    return first ? [] : news;
  }
  load(store: StorageLike | null): void {
    try {
      const v = JSON.parse(store?.getItem(FABLED_KEY) ?? '{}'),
        met: unknown = Array.isArray(v) ? v : v?.met, // (before they could be friends, it was only a list)
        friends: unknown = v?.friends;
      FABLED.forEach((f, i) => {
        this.friends[i] ||= Array.isArray(friends) && friends.includes(f.kind);
        this.met[i] ||= this.friends[i] || (Array.isArray(met) && met.includes(f.kind));
      });
      this.last = FABLED.findIndex((f) => f.kind === v?.last);
    } catch {
      /* a spoilt save is an empty one */
    }
  }
  /** (By name, so that more can be added in any order.) */
  save(store: StorageLike | null): void {
    const kinds = (on: boolean[]): string[] => FABLED.filter((_, i) => on[i]).map((f) => f.kind);
    store?.setItem(FABLED_KEY, JSON.stringify({ met: kinds(this.met), friends: kinds(this.friends), last: FABLED[this.last]?.kind }));
  }
}
