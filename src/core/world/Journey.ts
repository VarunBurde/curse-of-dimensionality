import { SEA, TOWNS, ground } from './Land';
import { DECK, HOUSES, MILLS } from './Cities';
import type { Rank } from './Sites';
import type { Realm } from './Realm';
import type { Explorer, Friend } from './Explorer';
import { FOLK } from './Towns';

/**
 * The long story of the open land: every map has a hole in it, and nobody will say what was there. Seven chapters, each
 * in another city, each ending on a question. One number that only grows says how far you are, so friends share it.
 */
export type Act = 'talk' | 'reach' | 'follow' | 'hold' | 'order' | 'align' | 'pursue' | 'fight' | 'gather' | 'choose' | 'listen' | 'catch' | 'walk';
export interface Spot {
  x: number;
  y: number;
  z: number;
}
export interface Beat {
  act: Act;
  chapter: number;
  goal: string;
  /** Whom to talk to, or to walk with, in FOLK. (One who begins a chapter also says when it must wait.) */
  who?: number;
  spots: Spot[];
  /** Said as it begins, and when it is done. */
  open?: string[];
  say: string[];
  /** Said as each place is found, in the order of the places. */
  tells?: string[];
  /** 'hold': how long each stays going, alone and with friends. */
  secs?: [number, number];
  /** 'choose': what each lamp means. */
  words?: [string, string];
  /** Its last words are filmed: on the player's own face, or from the first place toward the second. (Talks always are.) */
  film?: 'me' | [Spot, Spot];
}
export const CHAPTERS: { name: string; town: number; before: string }[] = [
  { name: 'The hole in the map', town: 0, before: 'Tārā is drawing a map of everything. There is a place she cannot draw.' },
  { name: 'The boat that comes back empty', town: 3, before: 'Someone in the mist has been drawing you, and a bell. Setupura has a bell like it.' },
  { name: 'What the birds repeat', town: 4, before: 'Every evening Setupura lays eight cups for seven people. In the eighth was a forest feather.' },
  { name: 'The night that was torn out', town: 5, before: 'The birds of Vanapuri heard a man under their tree. “Do not tell him who locked the gate.”' },
  { name: 'A town forgetting its name', town: 6, before: 'An empty coat was crossing out cities, one each night. One was left.' },
  { name: 'Seven lamps', town: 0, before: 'Grandfather Sonam knew you. You asked them all to forget, he said. You were crying.' },
  { name: 'Smṛtipura', town: 7, before: 'Seven towns said it at once, and the mist lifted.' },
];
const at = (town: number, x: number, z: number, up = 0): Spot => ({ x: TOWNS[town].x + x, y: ground(TOWNS[town].x + x, TOWNS[town].z + z) + up, z: TOWNS[town].z + z }),
  land = (x: number, z: number): Spot => ({ x, y: ground(x, z), z }),
  top = (i: number): Spot => ({ x: HOUSES[i].x, y: ground(HOUSES[i].x, HOUSES[i].z) + HOUSES[i].h, z: HOUSES[i].z });
/** How many lights must burn before each chapter can begin: every light gives the land some of its memory back. (The last
 * follows straight on.) */
export const NEEDS = [0, 1, 2, 4, 6, 8, 0];
/** What the one who begins a chapter says while there are too few. */
export const NOT_YET = [
  '',
  'Nāvika the bridge-keeper: A bell? A drawing of a bell. It is on the tip of my tongue. It has been on the tip of my tongue for years.',
  'Āraṇyā: That feather… no. It was here a moment ago. Everything was here a moment ago.',
  'Vidyā the star-counter: Which night? I have them all in the book. I only cannot find the book. I am sitting on it, am I not?',
  'Dorje the mill-keeper: Welcome! All is well here. Is it not? I have the oddest feeling that you came to warn me.',
  'Tārā: You have your thinking face on. You were going to tell me something, and now you have forgotten it too.',
  '',
];
/** Nārada, as the light is lit that was still wanting. */
export const STIRS = [
  '',
  'Nārada: Did you feel that? As it caught, something came loose. In Setupura, somebody has just remembered a bell.',
  'Nārada: Another corner lit. In Vanapuri the birds have all stopped at once, as if someone had asked them a question.',
  'Nārada: There. On the star hill an old woman has just stood up, and found what she was sitting on.',
  'Nārada: Far off, in the city of mills, a man has stopped smiling. He has begun to remember that he is afraid.',
  'Nārada: Eight lights. Go home, little spark. You have it on the tip of your tongue again. Do not let go of it.',
  '',
];
/** The mist round the lost city. */
export const MIST = { x: TOWNS[7].x, z: TOWNS[7].z, r: TOWNS[7].r + 24 };

export const BEATS: Beat[] = [
  // I
  {
    act: 'talk', chapter: 0, who: 0, spots: [], goal: 'Talk to Tārā. She has a question about her map.',
    say: ['Tārā: I am making a map of everything. See? Only there is a hole in it, there, in the south-east. The crayon slides off.', 'Tārā: I asked everybody what goes there. They get a look. Then they talk about goats.', 'Tārā: You go everywhere. Will you go and look? Take your motorbike. I like it. It is loud.'],
  },
  {
    act: 'reach', chapter: 0, spots: [land(262, 222)], goal: 'Follow the road to where it stops.',
    say: ['Nārada: A good road, and it stops in the middle of a field. Nobody builds a road to a field.', 'Nārada: There was a name on this milestone. Scratched off. The dust is still warm, little spark.'],
  },
  {
    act: 'follow', chapter: 0, spots: [land(274, 214), land(290, 222), land(296, 238), land(306, 246), land(312, 258)], goal: 'A small lamp, with nobody near it. Follow it.',
    open: ['Nārada: There. A lamp, going along by itself. No, not by itself. Someone very small is holding it.'],
    say: ['Nārada: Straight into the mist, and gone. You cannot follow. Whoever walks in there walks out where they began.', 'Nārada: It dropped something. A drawing, in crayon. A house, a bell, and somebody waving.', 'Nārada: …Little spark. That is your scarf.'],
    film: 'me',
  },
  // II
  {
    act: 'talk', chapter: 1, who: 9, spots: [], goal: 'Ask in Setupura, the city of bridges, about the bell in the drawing.',
    say: ['Nāvika the bridge-keeper: That is our bell. It rings for the evening boat. The evening boat comes in empty. It always has.', 'Nāvika the bridge-keeper: We lay eight cups for it. Seven people come. We never talk about why. Odd, now I say it.', 'Nāvika the bridge-keeper: Tonight it is stuck behind the sluice. Two wheels, and both must be turning at once. Quick feet will do. A friend is better.'],
  },
  { act: 'hold', chapter: 1, spots: [at(3, -21, 0), at(3, 21, 0)], goal: 'Turn both sluice wheels, east and west, before either stops.', say: ['Nāvika the bridge-keeper: There she comes! Down by the south-east crossing.'] },
  {
    act: 'reach', chapter: 1, spots: [{ x: TOWNS[3].x + 15, y: SEA, z: TOWNS[3].z + 15 }], goal: 'Look in the boat, where the canals cross in the south-east.',
    say: ['Nāvika the bridge-keeper: Empty. As always. …No. Look, under the seat. A cup.', 'Nārada: Eight cups. The eighth is still warm.', 'Nāvika the bridge-keeper: Then somebody sat here tonight. There is a feather in it, a forest bird’s. From Vanapuri, over in the west.'],
  },
  // III
  {
    act: 'follow', chapter: 2, who: 11, goal: 'Take the feather to Vanapuri, and follow it up into the trees.',
    // (past Āraṇyā, up the winding stair, and over a plank to the deck beside the biggest bird’s)
    spots: [at(4, 7, 12), at(4, 16.1, 22.9, 0.85), at(4, 12, 13.7, 4.25), at(4, 18.2, 14, DECK), at(4, 17, 8.5, DECK), at(4, 17, -3, DECK)],
    say: ['Āraṇyā: You climb like someone who has been here before. That feather is one of ours. Our birds say only what they have heard, and they say it exactly.', 'Āraṇyā: Four of them learned one song, all on the same night, and will not sing it for me. They sit up on the decks.', 'Āraṇyā: Wake them as they learned it. The biggest has the lowest voice, and it comes first. The smallest comes last.'],
  },
  {
    act: 'order', chapter: 2, spots: [at(4, 17, -17, DECK), at(4, -17, 17, DECK), at(4, 17, 17, DECK), at(4, -17, -17, DECK)].map((p, i) => ({ ...p, x: p.x + (i % 2 ? 2.6 : -2.6) })), goal: 'Up on the decks, wake the four birds, from the biggest to the smallest.',
    say: ['Nārada: I know that song. Tārā’s mother sings it over the washing. Nobody here has ever met Tārā’s mother.', 'The biggest bird: …Hush. He must not find out.', 'The smallest bird: Do not tell him who locked the gate. Do not tell him who locked the gate.'],
  },
  {
    act: 'listen', chapter: 2, spots: [at(4, -6, -26), at(4, 31, -1), at(4, -14.4, 17, DECK)], goal: 'A fifth bird is hiding, and will not show itself. Stand still and listen for it.',
    tells: ['A hidden bird: Only for one night. Only for one night.', 'A hidden bird: Hush, hush. Eight cups, and none for me.', 'A hidden bird: …and then a very small sneeze. That is how it ends.'],
    say: ['Āraṇyā: They never make things up. They have not the imagination.', 'Āraṇyā: Whoever said it stood here, under this tree, and sang while he waited. I would have seen his face. I must have seen his face.', 'Āraṇyā: Ask the star-counters, far off in the north-east. They write down every night there has ever been.'],
  },
  // IV
  {
    act: 'reach', chapter: 3, who: 13, spots: [at(5, 0, -17.8, 12)], goal: 'Find the book of nights in Jyotirnagar, at the top of the great stair.',
    film: [at(5, 0, -22, 19), at(5, 0, 21, 1)],
    say: ['Vidyā the star-counter: You have found the book! Every night since the first stair was laid is in there. One page has been torn out. Neatly. With a ruler.', 'Vidyā the star-counter: But the three rings in the square still remember it. Set them as they stood that night, and they will point.', 'Vidyā the star-counter: Stand on the sighting stone and you will see how they stood. It fades when you step off. Be quick, or bring a friend to read it out.'],
  },
  {
    act: 'align', chapter: 3, spots: [at(5, -8, 22), at(5, 0, 25), at(5, 8, 22), at(5, 0, 13.5)], goal: 'Turn the three rings to match what the sighting stone shows.',
    say: ['Vidyā the star-counter: South-east! It points at nothing. It is pointing at it very firmly.', 'Vidyā the star-counter: My chart! That man, in the coat, on the… He has a motorbike too! Stop him!'],
  },
  {
    act: 'pursue', chapter: 3, spots: [at(5, 88, 0), at(5, 88, 0), at(5, 88, 0)], goal: 'Catch the rider in the grey coat. Take the motorbike (B), and slide in the bends (C).',
    tells: ['Nārada: A sleeve! You have the whole sleeve. There was no arm in it.', 'Nārada: The other one! He has not slowed down. He has not turned his head. He… has he got a head?', 'Nārada: The collar! Hold on!'],
    say: ['Nārada: Got you! Now then, my friend, who sent…', 'Nārada: There is nobody in here. It is only a coat. It was riding along by itself.', 'Nārada: And in its pocket, a map. Every city crossed out, one each night. One is left. Vāyugaḍh, the city of mills. Tonight.'],
  },
  // V
  {
    act: 'catch', chapter: 4, who: 15, spots: [at(6, 0, 10), at(6, 0, -10), at(6, 49, 0), at(6, -49, 0)], goal: 'Run down the words blowing away in Vāyugaḍh, the city of mills.',
    tells: ['Dorje the mill-keeper: “Welcome”! That was the one. I have been standing here with my mouth open.', 'Dorje the mill-keeper: “Wife”! I had one this morning. I have two cups out.', 'Dorje the mill-keeper: “Fog”. They came with the fog. When one of them walks past, you lose a word.', 'Dorje the mill-keeper: “Please”. Oh, I am glad to have that one back.'],
    say: ['Dorje the mill-keeper: Welcome to… welcome to… No. That one is still gone. It was painted on the gate. Someone has painted over it.', 'Dorje the mill-keeper: They are camped east of here. Please. While I still have the word for please.'],
  },
  { act: 'fight', chapter: 4, spots: [land(-250, -345)], goal: 'Drive off the forgetters by the mills.', say: ['Nārada: That is the last of them. Listen. The mills are starting again.', 'Dorje the mill-keeper: They tore down our names and threw them on the wind! The mills have caught them. Up at the very top.'] },
  {
    act: 'gather', chapter: 4, spots: MILLS.map(top), goal: 'Bring down the name-flags from the tops of the five mills.',
    tells: ['The flag says: Pasang, who sharpens knives.', 'The flag says: Nyima, aged four.', 'The flag says: Lhamo.', 'The flag says: Vāyugaḍh.', 'The flag says: Sonam, who never forgets.'],
    say: ['Dorje the mill-keeper: Vāyugaḍh! Vāyugaḍh. And her name is Lhamo. She is right there. She has been right there all day.', 'Dorje the mill-keeper: Go to old Sonam. He has been asking for you. By name.'],
  },
  {
    act: 'walk', chapter: 4, who: 16, spots: [at(6, -9, 1), at(6, 1, 2), at(6, 1, 20), at(6, -10, 12)], goal: 'Walk with Grandfather Sonam. When he stops and forgets, go to him.',
    tells: ['Grandfather Sonam: My feet remember. It is only the rest of me. Walk with me, and it may come.', 'Grandfather Sonam: Here. You stood just here, and would not come in. It was raining on you and on nobody else.', 'Grandfather Sonam: Where was I going? …Ah. Somebody has a lamp. Thank you.', 'Grandfather Sonam: Home, then. I had my hand on this door, and you said my name.'],
    say: ['Grandfather Sonam: Ah. You came back. You said it would only be for one night.', 'Grandfather Sonam: You asked us all to forget. In every town. You asked so politely. You were crying.', 'Grandfather Sonam: …Hello. Do I know you?'],
  },
  // VI
  {
    act: 'talk', chapter: 5, who: 0, spots: [], goal: 'Go home, and tell Tārā.',
    say: ['Tārā: You did it? But you are nice.', 'Tārā: I have been thinking. If everybody forgot a bit, then everybody has still got a bit.', 'Tārā: Light a lamp in every town, and ask them all to say the first thing that comes. Seven towns. I will do the shouting.'],
  },
  {
    act: 'gather', chapter: 5, spots: [at(0, 0, 14), at(1, 0, 12), at(2, 0, 8), at(3, -5, 7), at(4, 7, 12), at(5, -7, 17), at(6, 8, 0)], goal: 'Light a lamp in the middle of each of the seven towns.',
    tells: ['Tārā: Ours says… “the evening boat”!', 'Zahra of the caravans: My grandmother sold them salt. Sold whom salt?', 'Lama Tenzin: There were eight bells. I have been ringing four, and wondering why it sounded thin.', 'Nāvika the bridge-keeper: Eight cups. The eighth was for the gatekeeper.', 'Āraṇyā: The song has a last line. It has always had a last line.', 'Vidyā the star-counter: A light in the south-east, every night, until the page that was torn.', 'Dorje the mill-keeper: We ground their flour. I still set aside a sack. I never knew what for.'],
    say: ['Seven towns, all at once: Smṛtipura.', 'Nārada: Oh. Oh, I knew that. How did I not know that I knew that?', 'Nārada: Look to the south-east, little spark. The mist is going.'],
    film: [at(7, -60, 118, 46), at(7, 0, 0, 3)],
  },
  // VII
  {
    act: 'reach', chapter: 6, spots: [at(7, 0, 4)], goal: 'Smṛtipura has come back to the map. Go in.',
    say: ['Nārada: I know this place. So do you. The temple, the watchtower, six huts and three stalls.', 'Nārada: It is Tārā’s village. Every stone of it. Only a hundred years older.'],
    film: [at(7, 26, 30, 13), at(7, 0, -8, 3)],
  },
  {
    act: 'gather', chapter: 6, spots: [at(7, 0, -22), at(7, 14, 24.5), at(7, -16, 14)], goal: 'Look at what they left behind: the temple, and two of the huts.',
    tells: ['Nārada: A bell with no tongue. Someone did not want it to ring.', 'Nārada: A table for eight. The dust has settled on seven of the cups.', 'Nārada: This door was locked from the outside. There are marks on it. Low down. About as high as a child.'],
    say: ['Nārada: Somebody is standing in the square. He was not there before.', 'Nārada: …He has your walk.'],
  },
  {
    act: 'fight', chapter: 6, spots: [at(7, 0, 8)], goal: 'The one who locked the gate.',
    say: ['Nārada: Off with the mask, then, and let us… No. There is nobody in this one either.', 'Nārada: But it was humming. All the while it fought you, it was humming her song.', 'Nārada: It has dropped a key. Your key, I think. What will you tell them?'],
  },
  {
    act: 'choose', chapter: 6, spots: [at(7, -5, 38), at(7, 5, 38)], goal: 'Open the south gate. Then tell them it was you, or say nothing.', words: ['Open it, and tell them it was you', 'Open it, and say nothing'],
    say: ['Nārada: There. Lamps. One, and then another, and then all of them. Look at them. They think it is the next morning.'],
    film: [at(7, 0, 54, 15), at(7, 0, 4, 2)],
  },
  { act: 'hold', chapter: 6, secs: [16, 8], spots: [at(7, -22, -15.5), at(7, -21.5, 14), at(7, 14, 25.5), at(7, 27.5, 16)], goal: 'Four houses are still dark. Knock at all four before the first falls asleep again.', say: ['Nārada: Up! Up! It has been a hundred years! …Five more minutes, he says.', 'Smṛti the gatekeeper: Everyone who comes in goes in the book, and everyone who leaves. Look yourself up, if you like. By the gate.'] },
  {
    act: 'reach', chapter: 6, spots: [at(7, 0, 40)], goal: 'Look yourself up in the guest book, by the south gate.',
    say: ['Nārada: Here you are. In. On the very night it was locked. And you went out again on… you went out…', 'Nārada: There is no “out”.', 'Nārada: You never left, little spark. So who was it that walked away?'],
    film: 'me',
  },
  {
    act: 'talk', chapter: 6, who: 0, spots: [], goal: 'Go home to Tārā.',
    say: ['Tārā: I finished it! Every single place, and no more holes. Look!', 'Tārā: …That is funny. That one was not there this morning.', 'Tārā: Why is there a hole where our house is?'],
  },
];
/** Where one who travels to a town by the map sets foot in it. */
export const arrival = (town: number): Spot => at(town, 0, 8);
/** Lines that hold something up to be seen, by how they begin. */
export const SHOWS: [string, 'map' | 'drawing' | 'finished'][] = [
  ['Tārā: I am making a map', 'map'],
  ['Nārada: It dropped something. A drawing', 'drawing'],
  ['Nārada: …Little spark. That is your scarf', 'drawing'],
  ['Tārā: I finished it!', 'finished'],
  ['Tārā: …That is funny', 'finished'],
  ['Tārā: Why is there a hole', 'finished'],
];
/** From here the lost city can be entered; from here it is awake. */
export const REVEAL = BEATS.findIndex((b) => b.chapter === 6);
export const WOKEN = BEATS.findIndex((b) => b.act === 'choose') + 1;
/** What the gatekeeper says first, by what you chose. */
export const ANSWER = ['Smṛti the gatekeeper: You told us. Nobody has ever told us anything. Sit. The soup is a hundred years old, but the bread is worse.', 'Smṛti the gatekeeper: You have the look of someone holding a door shut from the inside. It will keep. We are good at waiting.'];

/** Bands that stand only while the story needs them. */
export const BANDS: { beat: number; name: string; x: number; z: number; who: Rank[] }[] = BEATS.flatMap((b, beat) => (b.act === 'fight' ? [{ beat, name: b.goal, x: b.spots[0].x, z: b.spots[0].z, who: (b.chapter === 4 ? [6, 3, 1, 2, 7] : [4]) as Rank[] }] : []));
/** The rings: how they stand at first, and as they stood that night, in eighths of a turn. (Each needs its own number of turns.) */
export const RINGS = { from: [3, 3, 1], to: [6, 1, 3] };
/** How long a sluice wheel turns by itself, alone and with friends; and how long the sighting stone's picture stays when alone. */
export const TURNING = [11, 2.5],
  SIGHT = 22;

/** How fast an old man walks. */
export const AMBLE = 1.35;
/** Where a word that got away is blowing: two go round the square, and two round the fields outside. */
export function driftAt(i: number, t: number): Spot {
  const out = i > 1 ? 49 : 10.5,
    a = ((i % 2 ? -5.5 : 5.5) * t) / out + i * 1.9,
    r = out + 2.5 * Math.sin(t * 0.7 + i * 2);
  return at(6, Math.cos(a) * r, Math.sin(a) * r, 1.3 + 0.5 * Math.sin(t * 1.9 + i));
}
/** The rider's speed: more than a stag, more than an idle motorbike, less than one that sprints. And how far it leaps ahead. */
const PACE = 23,
  LEAP = 45;
/** Where the grey coat rides at this moment: round and round the star hill, faster than any stag. */
export function quarryAt(t: number, ahead = 0): { x: number; z: number; face: number } {
  const p = (s: number) => {
      const a = (s * PACE + ahead) / 88,
        r = 88 + 12 * Math.sin(s * 0.6);
      return { x: TOWNS[5].x + Math.cos(a) * r, z: TOWNS[5].z + Math.sin(a) * r };
    },
    a = p(t),
    b = p(t + 0.05);
  return { ...a, face: Math.atan2(b.x - a.x, b.z - a.z) };
}

const TOGETHER = 150;
/** What one player does in the story. */
export class JourneyRun {
  constructor(
    private realm: Realm,
    private me: Explorer
  ) {}
  /** What there is to do now; nothing while the next chapter waits for more lights. */
  get beat(): Beat | null {
    return this.waiting ? null : (BEATS[this.realm.beat] ?? null);
  }
  /** How many lights the next chapter still waits for; 0 once it has begun. */
  get waiting(): number {
    const b = BEATS[this.realm.beat] as Beat | undefined;
    return !b || BEATS[this.realm.beat - 1]?.chapter === b.chapter ? 0 : Math.max(0, NEEDS[b.chapter] - this.realm.lights);
  }
  private by(p: Spot, reach: number): boolean {
    return Math.hypot(p.x - this.me.x, p.z - this.me.z) < reach && Math.abs(p.y - this.me.y) < 3;
  }
  /** Friends near enough to share this with (no part of it is wider than 100 m). Nothing waits for the others. */
  get company(): Friend[] {
    return this.me.friends.filter((f) => this.beside(f));
  }
  private beside(f: Friend): boolean {
    return !f.away && Math.hypot(f.x - this.me.x, f.z - this.me.z) < TOGETHER;
  }
  private get many(): number {
    for (const f of this.me.friends) if (this.beside(f)) return 1;
    return 0;
  }
  /** Which place E would act on now, or −1. */
  get near(): number {
    const b = this.beat;
    if (!b || !['order', 'align', 'choose'].includes(b.act) || this.me.mode === 'ride' || this.me.mode === 'carpet') return -1;
    const n = b.spots.findIndex((p, i) => this.by(p, 2.6) && !(b.act === 'align' && i === 3) && !(b.act === 'order' && this.realm.hasBit(i)));
    return n;
  }
  /** The next place to go: the first not found, or the nearest where any will do. */
  get next(): number {
    const b = this.beat;
    if (!b || !b.spots.length) return -1;
    if (b.act === 'follow' || b.act === 'walk') return b.spots.findIndex((_, i) => !this.realm.hasBit(i));
    let best = -1,
      far = Infinity;
    b.spots.forEach((_, i) => {
      if (this.realm.hasBit(i) && ['gather', 'order', 'catch', 'listen'].includes(b.act)) return;
      if ((b.act === 'hold' && this.turning(i)) || (b.act === 'align' && i === 3)) return;
      const p = this.place(i);
      const d = Math.hypot(p.x - this.me.x, p.z - this.me.z);
      if (d < far) (far = d), (best = i);
    });
    return best;
  }
  /** Where the `i`th thing of this part is just now. */
  place(i: number): Spot {
    const b = this.beat!;
    if (b.act === 'catch') return driftAt(i, this.realm.beatTime);
    if (b.act === 'pursue') return { ...this.quarry(), y: this.me.y };
    return b.act === 'walk' ? this.elder()! : b.spots[i];
  }
  /** With friends, the feather goes from one to the next: whoever caught it last must let another. */
  get turns(): boolean {
    const b = this.beat,
      n = this.next;
    return b?.act === 'follow' && b.chapter === 2 && this.many > 0 && n > 0 && this.realm.teller(n - 1) === this.me.slot;
  }
  /** Where the story would have you go. Nothing, once you must find it by ear. */
  get mark(): { x: number; y?: number; z: number } | null {
    const b = this.beat;
    if (!b) return null;
    if (b.act === 'talk') return FOLK[b.who!];
    if (b.act === 'listen') return Math.hypot(TOWNS[4].x - this.me.x, TOWNS[4].z - this.me.z) > TOWNS[4].r ? TOWNS[4] : null;
    if (b.act === 'walk') return this.elder();
    // (the next bird must be heard, not pointed at)
    if (b.act === 'order' && b.spots.some((p) => Math.hypot(p.x - this.me.x, p.z - this.me.z) < 30)) return null;
    // the picture first, then the rings that make it
    if (b.act === 'align') return this.realm.lasts(3, SIGHT) && this.next !== 3 ? this.place(this.next) : b.spots[3];
    return this.next < 0 ? null : this.place(this.next);
  }
  /** The hidden singer you can hear: how far off, and whether above you. With friends each hears only some: tell them. */
  get heard(): { far: number; above: boolean } | null {
    const b = this.beat;
    if (b?.act !== 'listen') return null;
    const { x, y, z, slot } = this.me,
      friends = this.company,
      rank = friends.filter((f) => (f.slot ?? 9) < slot).length;
    let best: { far: number; above: boolean } | null = null;
    b.spots.forEach((p, i) => {
      const far = Math.hypot(p.x - x, p.y - y, p.z - z);
      if (!this.realm.hasBit(i) && i % (friends.length + 1) === rank && far < 80 && far < (best?.far ?? 1e9)) best = { far, above: p.y - y > 3 };
    });
    return best;
  }
  /** With friends, nobody can catch more than their share of the words. */
  get full(): boolean {
    const b = this.beat;
    return b?.act === 'catch' && b.spots.filter((_, i) => this.realm.hasBit(i) && this.realm.teller(i) === this.me.slot).length >= Math.ceil(b.spots.length / (this.company.length + 1));
  }
  /** The old man out walking: he goes from place to place, and stands at each until someone comes. Worked out from shared
   * marks, so friends see him in the same spot. */
  elder(): (Spot & { face: number; going: boolean }) | null {
    const b = this.beat;
    if (b?.act !== 'walk') return null;
    const home = b.spots[b.spots.length - 1],
      n = this.next < 0 ? b.spots.length : this.next,
      to = n ? b.spots[n - 1] : home,
      from = n > 1 ? b.spots[n - 2] : home,
      long = Math.hypot(to.x - from.x, to.z - from.z),
      gone = n ? Math.min(long, this.realm.since(n - 1) * AMBLE) : 0,
      k = long ? gone / long : 0,
      x = from.x + (to.x - from.x) * k,
      z = from.z + (to.z - from.z) * k;
    return { x, y: ground(x, z), z, face: Math.atan2(to.x - from.x, to.z - from.z), going: gone < long };
  }
  /** Whether the sighting stone's picture can be seen. With friends, only by whoever stands on it: they must say it aloud. */
  get sight(): boolean {
    const b = this.beat;
    return b?.act === 'align' && (this.many ? this.by(b.spots[3], 2.2) : this.realm.lasts(3, SIGHT));
  }
  /** Where the rider in the coat is now, `soon` seconds from now: worked out from shared marks, so friends see the same. */
  quarry(soon = 0): { x: number; z: number; face: number } {
    const r = this.realm;
    let ahead = 0;
    for (let i = 0; i < 2; i++) if (r.hasBit(i)) ahead += LEAP * (1 - Math.exp(-r.since(i) / 1.2));
    return quarryAt(r.beatTime + soon, ahead);
  }
  private get lasting(): number {
    return (this.beat?.secs ?? TURNING)[this.many];
  }
  turning(i: number): boolean {
    return this.realm.lasts(i, this.lasting);
  }
  /** 'hold': how many are going, and for how many more seconds until the first stops. */
  get going(): { n: number; secs: number } | null {
    const b = this.beat,
      on = b?.act === 'hold' ? b.spots.map((_, i) => i).filter((i) => this.turning(i)) : [];
    return on.length ? { n: on.length, secs: Math.ceil(Math.min(...on.map((i) => this.lasting - this.realm.since(i)))) } : null;
  }
  update(): void {
    const r = this.realm,
      b = this.beat;
    if (!b) return;
    switch (b.act) {
      case 'reach':
        // (at the book, both feet on the stair: the view from there is filmed)
        if (b.chapter === 3 ? this.me.grounded && this.by(b.spots[0], 1.8) : this.by(b.spots[0], b.spots[0].y === SEA ? 4 : 5)) r.nextBeat();
        return;
      case 'follow': {
        const n = this.next;
        if (n >= 0 && !this.turns && this.by(b.spots[n], b.chapter === 2 ? 2.6 : 4.5)) r.giveBit(n, this.me.slot);
        break;
      }
      case 'catch':
        if (!this.full) b.spots.forEach((_, i) => !r.hasBit(i) && this.by(this.place(i), 2.2) && r.giveBit(i, this.me.slot));
        break;
      case 'walk': {
        const e = this.elder()!,
          n = this.next,
          all = [this.me, ...this.company],
          by = (p: Spot, reach: number) => all.filter((o) => Math.hypot(p.x - o.x, p.z - o.z) < reach && Math.abs(p.y - o.y) < 3),
          beside = by(e, 3.2);
        if (e.going || !beside.length) return;
        if (n < 0) return r.nextBeat();
        // with friends, one is beside him and another holds the lamp where he is to go
        if (this.many && !by(b.spots[n], 4).some((o) => beside.some((s) => s !== o))) return;
        r.touchBit(n);
        r.giveBit(n, this.me.slot);
        return;
      }
      case 'listen':
      case 'gather':
        b.spots.forEach((p, i) => !r.hasBit(i) && this.by(p, 2.8) && r.giveBit(i, this.me.slot));
        break;
      case 'hold':
        b.spots.forEach((p, i) => this.by(p, 2.6) && r.touchBit(i));
        if (b.spots.every((_, i) => this.turning(i))) r.nextBeat();
        return;
      case 'align':
        if (this.by(b.spots[3], 2.2)) r.touchBit(3);
        if (RINGS.to.every((v, i) => (RINGS.from[i] + r.ring(i)) % 8 === v)) r.nextBeat();
        return;
      case 'pursue': {
        // each time you catch up, a piece of the coat comes away and it leaps ahead: three times
        const q = this.quarry(),
          n = b.spots.findIndex((_, i) => !r.hasBit(i));
        if (n < 0 || (n > 0 && r.lasts(n - 1, 3)) || Math.hypot(q.x - this.me.x, q.z - this.me.z) > 5 || Math.abs(ground(q.x, q.z) - this.me.y) > 5) break;
        r.touchBit(n);
        r.giveBit(n, this.me.slot);
        break;
      }
      case 'fight':
        if (r.camps.band(r.beat)) r.nextBeat();
        return;
      case 'order':
      case 'choose':
      case 'talk':
        break;
    }
    if (b.act !== 'talk' && b.act !== 'choose' && b.spots.every((_, i) => r.hasBit(i))) r.nextBeat();
  }
  /** E. 'yes', 'no' (wrong bird), 'turns' (a friend must wake the next one), or null: nothing here. */
  act(): 'yes' | 'no' | 'turns' | null {
    const n = this.near,
      r = this.realm,
      b = this.beat;
    if (n < 0 || !b) return null;
    if (b.act === 'align') r.turnRing(n);
    else if (b.act === 'choose') r.choose(n);
    else {
      // With friends, nobody wakes two birds running.
      if (this.many && n > 0 && r.hasBit(n - 1) && r.teller(n - 1) === this.me.slot) return 'turns';
      if (n > 0 && !r.hasBit(n - 1)) {
        r.afresh();
        return 'no';
      }
      r.giveBit(n, this.me.slot);
    }
    return 'yes';
  }
}
