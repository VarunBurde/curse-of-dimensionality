import { TOWNS, ground } from './Land';
import { box, type Solid } from './Solid';

/** A building's kind, middle, half-size on the ground, height and turn (quarter turns only, so its walls stay true). */
export type Build = 'hut' | 'stall' | 'temple' | 'desert' | 'dome' | 'palace' | 'snow' | 'monastery' | 'tower';
export interface House {
  kind: Build;
  x: number;
  z: number;
  hx: number;
  hz: number;
  h: number;
  turn: number;
}
const h = (town: number, kind: Build, x: number, z: number, hx: number, hz: number, tall: number, turn = 0): House => ({ kind, x: TOWNS[town].x + x, z: TOWNS[town].z + z, hx, hz, h: tall, turn });
export const HOUSES: House[] = [
  h(0, 'temple', 0, -30, 5, 6, 13), h(0, 'tower', 24, -26, 2.2, 2.2, 17),
  h(0, 'hut', -22, -20, 3, 3, 4.4), h(0, 'hut', -32, -4, 3, 3, 4.4, 1), h(0, 'hut', -26, 14, 3, 3, 4.4, 1), h(0, 'hut', -10, 28, 3, 3, 4.4, 2), h(0, 'hut', 14, 30, 3, 3, 4.4, 2), h(0, 'hut', 32, 16, 3, 3, 4.4, 3),
  h(0, 'stall', 20, -4, 1.8, 1.4, 3), h(0, 'stall', 27, -3, 1.8, 1.4, 3), h(0, 'stall', 24, 6, 1.8, 1.4, 3, 2),
  h(1, 'palace', 6, -24, 8, 7, 13),
  h(1, 'desert', -22, -16, 3.6, 3.6, 5), h(1, 'dome', -28, 0, 3.6, 3.6, 6), h(1, 'desert', -18, 18, 3.6, 3.6, 5, 2), h(1, 'desert', -2, 26, 3.6, 3.6, 5, 2), h(1, 'dome', 16, 22, 3.6, 3.6, 6, 2), h(1, 'desert', 28, 6, 3.6, 3.6, 5, 3), h(1, 'desert', 28, -10, 3.6, 3.6, 5, 3),
  h(1, 'stall', -6, 6, 1.8, 1.4, 3), h(1, 'stall', 7, 6, 1.8, 1.4, 3),
  h(2, 'monastery', 0, -22, 7, 6, 12),
  h(2, 'snow', -22, -14, 3.4, 3.4, 6), h(2, 'snow', -26, 4, 3.4, 3.4, 6, 1), h(2, 'snow', -14, 22, 3.4, 3.4, 6, 2), h(2, 'snow', 10, 24, 3.4, 3.4, 6, 2), h(2, 'snow', 25, 8, 3.4, 3.4, 6, 3), h(2, 'snow', 23, -12, 3.4, 3.4, 6, 3),
];
export const townSolids = (): Solid[] => HOUSES.map((b) => box(-1, 'house', b.x, ground(b.x, b.z) + b.h, b.z, b.hx, b.hz, b.h + 2));

/** A wandering mind of a townsperson: name, home, clothes, and what they say before and after the lights wake. */
export interface Folk {
  name: string;
  x: number;
  z: number;
  dye: number;
  /** Height, for children. */
  tall?: number;
  says: string[];
  /** Said once enough lights burn. */
  later: string;
}
export const FOLK: Folk[] = [
  { name: 'Tārā', x: 4, z: 6, dye: 2, tall: 1.25, says: ['You went up the drum hill? Did it bite?', 'When I am big I will ride the stag. He lets you if you walk up slowly.'], later: 'I can see your lights from my bed. I count them instead of sheep.' },
  { name: 'Mohan the shepherd', x: -20, z: 2, dye: 3, says: ['Goats go up. It is the only thing they know.', 'Grass is best by the old serpent. The goats will not go. Clever goats.'], later: 'The goats look at the lights all night. Nobody is getting any sleep.' },
  { name: 'Kumbha the potter', x: 17, z: 3, dye: 4, says: ['Clay remembers every hand. Mind how you hold it.', 'Marupur buys all my pots. Marupur also breaks all my pots.'], later: 'I have started painting a little figure on the pots, climbing. They sell better.' },
  { name: 'Old Setu the fisherman', x: 14, z: 112, dye: 5, says: ['The lotus out there breathes. In, out. My father timed his nets by it.', 'Swim if you like. The lake is kind. It is only deep.'], later: 'The fish come up at night now, to look at the light. I have not the heart to catch them.' },
  { name: 'Zahra of the caravans', x: 192, z: -6, dye: 6, says: ['The wells move. No. The sand moves, and the wells are too proud to say so.', 'A camel is slower than a stag and will still be walking when the stag is dead.'], later: 'We cross at night now. We steer by you.' },
  { name: 'Lama Tenzin', x: -165, z: -196, dye: 7, says: ['The mountain is not in the way. It is the way. Also, it is in the way.', 'Leap, then press again. The cloth will open. The first time is the hardest.'], later: 'Twelve lamps for one night. I have had to begin a new book.' },
  { name: 'Meera', x: -12, z: -14, dye: 3, says: ['The cliff in the south-east is painted. My aunt swears one of the birds moved.', 'There are seeds that glow, up in silly places. They make you strong.'], later: 'My aunt waved at the painted bird. It waved back, she says.' },
  { name: 'Iqbal', x: 180, z: -24, dye: 4, says: ['That black glass hill to the south? No one climbs it. No one has anything to climb with.', 'A tower north of here comes and goes. We do not deliver there.'], later: 'So that is what it looks like from the top. I asked everyone. Now I can ask you.' },
  { name: 'Pema', x: -176, z: -172, dye: 6, says: ['South of here is a tree that cannot make up its mind.', 'Snow is only slow if you hurry.'], later: 'The snow is pink in the evenings now. Thank you.' },
];

/** Beasts to ride: they stand where they are left. */
export interface Steed {
  kind: 'deer' | 'camel' | 'yak' | 'cow';
  name: string;
  x: number;
  z: number;
  /** Top speed, and the ground it loves. */
  speed: number;
  home: 'village' | 'desert' | 'snow';
}
export const STEEDS: Steed[] = [
  { kind: 'deer', name: 'the stag', x: -14, z: 40, speed: 14.5, home: 'village' },
  { kind: 'cow', name: 'Gaurī the cow', x: 36, z: -8, speed: 10, home: 'village' },
  { kind: 'deer', name: 'the hind', x: 60, z: 60, speed: 14, home: 'village' },
  { kind: 'camel', name: 'the grey camel', x: 185, z: -1, speed: 13, home: 'desert' },
  { kind: 'camel', name: 'the red camel', x: 210, z: 14, speed: 13, home: 'desert' },
  { kind: 'yak', name: 'the yak', x: -150, z: -168, speed: 12, home: 'snow' },
];

/** Everything that can be ridden: the beasts, then one motorbike for each player, which comes when it is called. */
export const BIKE = STEEDS.length;
export const RIDES: Omit<Steed, 'kind'>[] = [...STEEDS, ...[0, 1, 2].map(() => ({ name: 'the motorbike', x: 9999, z: 9999, speed: 21, home: 'village' as const }))];

export interface Quest {
  name: string;
  /** Index in FOLK of who asks. */
  who: number;
  ask: string;
  thanks: string;
  /** What each thing is, for the message as you find one. */
  thing: string;
  spots: { x: number; y: number; z: number }[];
  /** Seconds to do it in. */
  limit?: number;
  /** No marks on the map: a hum grows as you near them. */
  hidden?: boolean;
  look: 'kite' | 'goat' | 'pot' | 'bell' | 'lamp' | 'well';
}
const on = (x: number, z: number, up = 0) => ({ x, y: ground(x, z) + up, z });
const roof = (i: number) => ({ x: HOUSES[i].x, y: ground(HOUSES[i].x, HOUSES[i].z) + HOUSES[i].h, z: HOUSES[i].z });
export const QUESTS: Quest[] = [
  { name: 'The kite on the watchtower', who: 0, thing: 'the kite', look: 'kite', spots: [roof(1)], ask: 'Tārā: My kite is on top of the watchtower. It is not stuck. It is resting. Could you ask it to come down?', thanks: 'Tārā: You climbed the whole tower! I made you a knot for your wrist. That is one more than I had.' },
  { name: 'Three goats, going up', who: 1, thing: 'a goat', look: 'goat', spots: [on(-50, -40), on(-44, 48), on(48, -52)], ask: 'Mohan the shepherd: Three goats have gone to look at the view. Find them, and they will come home. They like being asked.', thanks: 'Mohan the shepherd: All three! And one of them is carrying a hat. Not my hat.' },
  { name: 'Pots for Marupur', who: 2, thing: 'the pots, delivered', look: 'pot', limit: 60, spots: [on(178, -8)], ask: 'Kumbha the potter: Marupur wants these before the glaze cools, and that is one minute. Take the stag. Follow the road east!', thanks: 'Kumbha the potter: Not one broken? Then they were not going fast enough. Sit, sit. Have tea.' },
  { name: 'Lamps on the lake', who: 3, thing: 'a lamp', look: 'lamp', spots: [on(-14, 150), on(48, 160), on(58, 196), on(-28, 196), on(10, 222)].map((p) => ({ ...p, y: -1.1 })), ask: 'Old Setu the fisherman: Five lamps, for five who went out and did not come back. The wind has put them out. Would you light them? My knees do not swim.', thanks: 'Old Setu the fisherman: There. Now they can see the shore. …It is only smoke in my eyes. It is a smoky lake.' },
  { name: 'Three proud wells', who: 4, thing: 'a well', look: 'well', hidden: true, spots: [on(232, -48), on(150, 34), on(222, 40)], ask: 'Zahra of the caravans: Three wells are under the sand. No map will help. Walk, and listen: they hum when you are near.', thanks: 'Zahra of the caravans: Three! Then the road south is open again. My grandmother used to say you could hear them. I said she was old.' },
  { name: 'Four bells, one breath', who: 5, thing: 'a bell', look: 'bell', limit: 75, spots: [roof(22), roof(23), roof(25), roof(27)], ask: 'Lama Tenzin: Four roofs, four bells. They must ring before the first has finished singing. A minute and a quarter. Run, climb, fall well.', thanks: 'Lama Tenzin: Hear that? All four at once. I have waited nineteen winters for someone impatient enough.' },
];

/** Glowing seeds: every third one lengthens your breath. In silly places. */
export const SEEDS: { x: number; y: number; z: number }[] = [
  roof(0), roof(11), roof(21), on(-60, 10), on(75, 30), on(60, 150), on(-40, 110), on(-110, -50), on(90, -40), on(-120, 30), on(165, 60), on(180, -90), on(60, -150), on(-90, -170), on(-230, -110), on(-215, 10), on(-60, 160), on(150, 160), on(5, -190), on(-30, -230), on(45, -205),
].map((p) => ({ ...p, y: p.y + 0.9 }));
