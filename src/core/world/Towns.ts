import { GIANTS } from './Giants';
import { SEA, TOWNS, ground } from './Land';
import { BELL, HOUSES, MILLS, OBSERVATORY, WORKS, type House, type Build } from './Cities';
import { box, type Solid } from './Solid';
import { WYRMS } from './Wyrms';
export { HOUSES, type House, type Build };

export const townSolids = (): Solid[] => [...HOUSES.map((b) => box(-1, 'house', b.x, ground(b.x, b.z) + b.h, b.z, b.hx, b.hz, b.h + 2)), ...WORKS.map((w) => ({ ...w }))];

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
  /** Only there once the lost city has woken. */
  late?: boolean;
}
const by = (town: number, x: number, z: number) => ({ x: TOWNS[town].x + x, z: TOWNS[town].z + z });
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
  { name: 'Nāvika the bridge-keeper', ...by(3, 4, 4), dye: 5, says: ['Twelve bridges. I greet each one in the morning. Bridges notice.', 'Fall in if you like. Everyone does once. After that it is a habit.'], later: 'Your lights lie on the water like a second road. The ducks use it.' },
  { name: 'Rustam the boatman', ...by(3, -5, 30), dye: 4, says: ['A canal is a street that forgives you.', 'I raced a man on a motorbike once. I had the shorter way, and he had the longer face.'], later: 'I row at night now. No lamp. No need.' },
  { name: 'Āraṇyā, who listens to birds', ...by(4, 5, 9), dye: 3, says: ['Say nothing under the big tree that you would not like repeated.', 'The oldest tree is nine hundred. She does not look it. Do tell her so.'], later: 'The birds have learned your name. They get the vowels wrong.' },
  { name: 'Kanu the honey-gatherer', ...by(4, -24, 6), dye: 6, says: ['Up is easy. Down is quick.', 'Bees can smell a hurry.'], later: 'The bees fly by your lights. Night honey! Nobody has ever had night honey.' },
  { name: 'Vidyā the star-counter', ...by(5, 5, 14), dye: 7, says: ['Four thousand, one hundred and six. Then a cloud. So: one.', 'The big stair is a clock. The sun is the hand. We are the ones who are late.'], later: 'Twelve new stars, all of them low. I have had to put them in the book under your name.' },
  { name: 'Mirza the lens-grinder', ...by(5, -22, 4), dye: 2, says: ['A good lens is a stone that has learned to be quiet.', 'Look at small things slowly, and at large things twice.'], later: 'I looked at one of your lights through my best glass. There was a very small person waving.' },
  { name: 'Dorje the mill-keeper', ...by(6, 5, 8), dye: 4, says: ['The wind grinds the corn. I only take the credit.', 'If a mill stops, listen. It has heard something.'], later: 'The mills turn toward your lights now. I did not know mills could be curious.' },
  { name: 'Grandfather Sonam', ...by(6, -10, 12), dye: 7, says: ['I remember everything. Ask me tomorrow what I said.', 'You walk like someone I was fond of.'], later: 'So many lamps. Someone must be coming home.' },
  { name: 'Smṛti the gatekeeper', ...by(7, 5, 5), dye: 5, late: true, says: ['A hundred years. The soup is cold. Otherwise, very well kept.', 'We write everyone in, and everyone out. It is a small book. It has only once been wrong.'], later: 'We can see your lights from here. We could not see anything, before.' },
  { name: 'A boy with a crayon', ...by(7, -9, 12), dye: 2, tall: 1.2, late: true, says: ['I drew you every day. You are easy. It is mostly scarf.', 'The mist was not cold. It was only like the word on the tip of your tongue.'], later: 'I have to learn a new thing to draw now. You keep moving.' },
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
  { kind: 'deer', name: 'the old stag', x: -372, z: 172, speed: 15, home: 'village' },
  { kind: 'camel', name: 'the white camel', x: 338, z: -196, speed: 13.5, home: 'desert' },
];

/** Everything that can be ridden: the beasts, then one motorbike for each player, which comes when it is called. */
export const BIKE = STEEDS.length;
const called = (name: string, speed: number) => [0, 1, 2].map(() => ({ name, x: 9999, z: 9999, speed, home: 'village' as const }));
/** …then the wyrms who have given their word: one of each for each player, for a wyrm can be in more than one place. */
export const ALLY = BIKE + 3;
export const RIDES: Omit<Steed, 'kind'>[] = [...STEEDS, ...called('the motorbike', 21), ...WYRMS.flatMap((w) => called(w.short, w.pace[0])), ...GIANTS.flatMap((g) => called(g.short, g.pace[0]))];
/** …and last the giants of the old tales, called the same way. */
export const GIANT = ALLY + WYRMS.length * 3;
/** Which wyrm this mount is, or which giant, or −1. */
export const wyrmRidden = (steed: number): number => (steed >= ALLY && steed < GIANT ? Math.floor((steed - ALLY) / 3) : -1);
export const giantRidden = (steed: number): number => (steed >= GIANT && steed < RIDES.length ? Math.floor((steed - GIANT) / 3) : -1);

export interface Quest {
  name: string;
  /** What to do, for the line at the top. */
  goal: string;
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
  look: 'kite' | 'goat' | 'pot' | 'bell' | 'lamp' | 'well' | 'duck' | 'honey' | 'lens';
}
const on = (x: number, z: number, up = 0) => ({ x, y: ground(x, z) + up, z });
const roof = (i: number) => ({ x: HOUSES[i].x, y: ground(HOUSES[i].x, HOUSES[i].z) + HOUSES[i].h, z: HOUSES[i].z });
export const QUESTS: Quest[] = [
  { name: 'The kite on the watchtower', goal: 'Climb the watchtower and fetch the kite', who: 0, thing: 'the kite', look: 'kite', spots: [roof(1)], ask: 'Tārā: My kite is on top of the watchtower. It is not stuck. It is resting. Could you ask it to come down?', thanks: 'Tārā: You climbed the whole tower! I made you a knot for your wrist. That is one more than I had.' },
  { name: 'Three goats, going up', goal: 'Find the three goats', who: 1, thing: 'a goat', look: 'goat', spots: [on(-50, -40), on(-44, 48), on(48, -52)], ask: 'Mohan the shepherd: Three goats have gone to look at the view. Find them, and they will come home. They like being asked.', thanks: 'Mohan the shepherd: All three! And one of them is carrying a hat. Not my hat.' },
  { name: 'Pots for Marupur', goal: 'Take the pots east to Marupur', who: 2, thing: 'the pots, delivered', look: 'pot', limit: 28, spots: [on(178, -8)], ask: 'Kumbha the potter: Marupur wants these before the glaze cools, and that is half a minute. Take the motorbike (B), or the stag. Follow the road east!', thanks: 'Kumbha the potter: Not one broken? Then they were not going fast enough. Sit, sit. Have tea.' },
  { name: 'Lamps on the lake', goal: 'Light the lamps on the lake', who: 3, thing: 'a lamp', look: 'lamp', spots: [on(-14, 150), on(48, 160), on(58, 196), on(-28, 196), on(10, 222)].map((p) => ({ ...p, y: -1.1 })), ask: 'Old Setu the fisherman: Five lamps, for five who went out and did not come back. The wind has put them out. Would you light them? My knees do not swim.', thanks: 'Old Setu the fisherman: There. Now they can see the shore. …It is only smoke in my eyes. It is a smoky lake.' },
  { name: 'Three proud wells', goal: 'Walk the sand and listen for the wells', who: 4, thing: 'a well', look: 'well', hidden: true, spots: [on(232, -48), on(150, 34), on(222, 40)], ask: 'Zahra of the caravans: Three wells are under the sand. No map will help. Walk, and listen: they hum when you are near.', thanks: 'Zahra of the caravans: Three! Then the road south is open again. My grandmother used to say you could hear them. I said she was old.' },
  { name: 'Four bells, one breath', goal: 'Ring the four roof bells', who: 5, thing: 'a bell', look: 'bell', limit: 60, spots: [roof(22), roof(23), roof(25), roof(27)], ask: 'Lama Tenzin: Four roofs, four bells. They must ring before the first has finished singing. One minute. Run, climb, fall well.', thanks: 'Lama Tenzin: Hear that? All four at once. I have waited nineteen winters for someone impatient enough.' },
  { name: 'Five ducks, all mine', goal: 'Swim to the ducks', who: 10, thing: 'a duck', look: 'duck', spots: [[15, 6], [-15, 24], [-21, -15], [15, -31], [30, 15]].map(([x, z]) => ({ x: TOWNS[3].x + x, y: SEA, z: TOWNS[3].z + z })), ask: 'Rustam the boatman: My ducks have gone out. Five of them, on the canals. You will have to swim. Do not chase them. Pretend you were going that way.', thanks: 'Rustam the boatman: Five! …Six. Whose is that one? Never mind. He can stay.' },
  { name: 'Honey from the top', goal: 'Fetch the honey from the treetops', who: 12, thing: 'a comb of honey', look: 'honey', spots: WORKS.filter((w) => w.look === 'wood').filter((_, i) => [0, 2, 6, 8].includes(i)).map((w) => ({ x: w.x, y: w.y1, z: w.z })), ask: 'Kanu the honey-gatherer: Four trees, one at each corner, and the honey is at the very top. It always is. Climb, rest on the decks, climb. The bees will like you. They like everyone but me.', thanks: 'Kanu the honey-gatherer: And not one sting! What did you say to them? …You said please? I never thought of that.' },
  { name: 'Three lost lenses', goal: 'Walk the hill and listen for the lenses', who: 14, thing: 'a lens', look: 'lens', hidden: true, spots: [on(330, -160), on(330, -290), on(455, -125)], ask: 'Mirza the lens-grinder: I dropped three lenses on the hill, and a lens is the hardest thing in the world to see. But they ring a little when someone is near. Walk about, and listen.', thanks: 'Mirza the lens-grinder: All three, and not a scratch. Look through this one. No, the other way. There. That is what the ant sees.' },
  { name: 'A letter for the Lama', goal: 'Take the letter to Lama Tenzin', who: 15, thing: 'the letter, delivered', look: 'pot', limit: 30, spots: [on(-161, -192)], ask: 'Dorje the mill-keeper: This letter must reach Lama Tenzin in Himgiri before his tea is cold. South-east, in half a minute. Anything with legs will be too slow. You have something without legs, I think?', thanks: 'Dorje the mill-keeper: He sent an answer already? By pigeon? It says: “The tea was hot. Who was that?”' },
];

/** Glowing seeds: every third one lengthens your breath. In silly places. */
export const SEEDS: { x: number; y: number; z: number }[] = [
  roof(0), roof(11), roof(21), on(-60, 10), on(75, 30), on(60, 150), on(-40, 110), on(-110, -50), on(90, -40), on(-120, 30), on(165, 60), on(180, -90), on(60, -150), on(-90, -170), on(-230, -110), on(-215, 10), on(-60, 160), on(150, 160), on(5, -190), on(-30, -230), on(45, -205),
  // the outer country
  roof(BELL), roof(OBSERVATORY), roof(MILLS[0]), roof(MILLS[3]), { x: WORKS[4].x, y: WORKS[4].y1, z: WORKS[4].z }, on(-230, 330), on(-330, 20), on(-470, -120), on(-120, -420), on(150, -400), on(520, -60), on(270, 450),
].map((p) => ({ ...p, y: p.y + 0.9 }));
