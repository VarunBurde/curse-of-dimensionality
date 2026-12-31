import { ASCENT_SITES, SEA, TOWNS, ground } from './Land';
import { DECK, HOUSES, MILLS } from './Cities';
import type { Rank } from './Sites';

/**
 * The long story of the open land. The mist has eaten every town but one, and nobody will say what was there. Eight
 * chapters, one to a town. Each has three main missions with three side missions between them: main, side, main, side,
 * main, side. The third main one gives a new power, each side one makes it stronger, and the sixth says the next town's
 * name aloud: a place comes back when somebody outside it remembers what it is called.
 */
export type Act =
  | 'talk' | 'reach' | 'follow' | 'hold' | 'order' | 'align' | 'pursue' | 'fight' | 'gather' | 'choose' | 'listen' | 'catch' | 'walk'
  /** Light a climb; make a wyrm give its word; gates against a clock; one thing brought before it is spent; one right answer. */
  | 'light' | 'wyrm' | 'race' | 'carry' | 'pick';
export interface Spot {
  x: number;
  y: number;
  z: number;
}
/** What the things of a part look like. */
export type Prop = 'feather' | 'tracks' | 'book' | 'flags' | 'lamps' | 'doors' | 'fires' | 'coats' | 'bells' | 'floats' | 'stars' | 'wells' | 'cups' | 'trees' | 'water' | 'flame' | 'light' | 'sack';
interface Part {
  act: Act;
  goal: string;
  look?: Prop;
  /** Whom to talk to, or to walk with, in FOLK. */
  who?: number;
  spots: Spot[];
  /** Said as it begins, and when it is done. */
  open?: string[];
  say: string[];
  /** Said as well when brothers and sisters play it together. {two}, {both}, {twins}: as many as there are. */
  kin?: string;
  /** Said as each place is found, in the order of the places. 'pick': what is written on each. */
  tells?: string[];
  /** 'hold': how long each stays going. 'race': time to each next gate. 'carry': before it is spent. Alone, and with friends. */
  secs?: [number, number];
  /** 'choose': what each lamp means. */
  words?: [string, string];
  /** On the button, where E does something. */
  verb?: string;
  /** 'pick': the right one. 'light': which climb. 'wyrm': which wyrm. */
  which?: number;
  /** 'fight': who stands there. */
  foes?: Rank[];
  /** Its last words are filmed: on the player's own face, or from the first place toward the second. (Talks always are.) */
  film?: 'me' | [Spot, Spot];
  /** Its place in saves from before the story had missions. */
  was?: number;
}
export interface Beat extends Part {
  /** Which town's chapter, and which mission of all of them. */
  chapter: number;
  mission: number;
}
/** Missions to a town: main and side by turns. */
export const PER_TOWN = 6;

const at = (town: number, x: number, z: number, up = 0): Spot => ({ x: TOWNS[town].x + x, y: ground(TOWNS[town].x + x, TOWNS[town].z + z) + up, z: TOWNS[town].z + z }),
  land = (x: number, z: number, up = 0): Spot => ({ x, y: ground(x, z) + up, z }),
  water = (town: number, x: number, z: number): Spot => ({ x: TOWNS[town].x + x, y: SEA, z: TOWNS[town].z + z }),
  top = (i: number): Spot => ({ x: HOUSES[i].x, y: ground(HOUSES[i].x, HOUSES[i].z) + HOUSES[i].h, z: HOUSES[i].z });
/** Where one who travels to a town by the map sets foot in it. */
export const arrival = (town: number): Spot => at(town, 0, 8);

/** `before`: what has happened, for whoever opens the game again in the middle of it. */
export const CHAPTERS: { name: string; town: number; before: string }[] = [
  { name: 'The hole in the map', town: 0, before: 'Tārā is drawing a map of everything, and past the last field the crayon slides off.' },
  { name: 'The wells that hold their breath', town: 1, before: 'You said Marupur, and Marupur came back. Something lies across its caravan road, breathing in.' },
  { name: 'Shoes facing the other way', town: 2, before: 'There was a loaf in Marupur with a lama’s name on it, and the snow came out of the mist.' },
  { name: 'The boat that comes back empty', town: 3, before: 'Himgiri rang its bells, and a bell across the water answered. Setupura has one for the evening boat.' },
  { name: 'What the birds repeat', town: 4, before: 'Every evening Setupura lays eight cups for seven people. In the eighth was a forest feather.' },
  { name: 'The night that was torn out', town: 5, before: 'The birds of Vanapuri heard a man under their tree. “Do not tell him who locked the gate.”' },
  { name: 'A town forgetting its name', town: 6, before: 'An empty coat was crossing out cities, one each night. One was left.' },
  { name: 'Smṛtipura', town: 7, before: 'Grandfather Sonam knew you. You asked them all to forget, he said. You were crying.' },
];

type Told = { name: string; parts: Part[] };
/** By town; within a town: main, side, main, side, main, side. */
const TALE: Told[][] = [
  // ── I. Tārā's village ────────────────────────────────────────────────
  [
    { name: 'Where the crayon slides off', parts: [
      {
        act: 'talk', who: 0, spots: [], goal: 'Talk to Tārā. She has a question about her map.', was: 0,
        say: ['Tārā: I am making a map of everything. See? Our village. The lake. And past the last field, the crayon slides off.', 'Tārā: I asked everybody what goes there. They get a look. Then they talk about goats.', 'Tārā: You go everywhere. Will you go and look? Take your motorbike. I like it. It is loud.'],
        kin: 'Tārā: And you are {twins}, so you can look {two} ways at once.',
      },
      {
        act: 'reach', spots: [land(100, -26)], goal: 'Follow the east road to where it stops.', was: 1,
        say: ['Nārada: A good road, and it stops in the middle of a field. Nobody builds a road to a field.', 'Nārada: There was a name on this milestone. Scratched off. The dust is still warm, little spark.'],
      },
      {
        act: 'follow', spots: [land(100, -34), land(96, -42), land(100, -49), land(104, -55)], goal: 'A small lamp, with nobody near it. Follow it.', was: 2,
        open: ['Nārada: There. A lamp, going along by itself. No, not by itself. Someone very small is holding it.'],
        say: ['Nārada: Straight into the mist, and gone. You cannot follow. Whoever walks in there walks out where they began.', 'Nārada: It dropped something. A drawing, in crayon. A house, a bell, and somebody waving.', 'Nārada: …Little spark. That is your scarf.'],
        kin: 'Nārada: And beside it, very small, {two} pairs of feet. One of you had better start remembering.',
        film: 'me',
      },
    ] },
    { name: 'Eight cups of wet clay', parts: [
      {
        act: 'talk', who: 2, spots: [], goal: 'Ask Kumbha the potter why nobody buys his eighth cup.',
        say: ['Kumbha the potter: I make them eight at a time. I sell seven. I had not noticed until you asked, and now I shall not sleep.', 'Kumbha the potter: These are still wet, and the mist cracks them if they stand still. They want sun on every side.', 'Kumbha the potter: Run them round the village, past the six flags. Do not dawdle, or I start again from mud.'],
      },
      {
        act: 'race', spots: [land(56, -5), land(30, -44), land(-10, -56), land(-48, -36), land(-56, 4), land(-40, 34)], secs: [14, 20], goal: 'Run the wet clay past all six flags before it cracks.',
        say: ['Kumbha the potter: Eight, and not one cracked. My father taught me eight. “Eight to a table,” he said. Whose table?', 'Kumbha the potter: Take the eighth. No. Leave it. It is waiting for somebody.'],
      },
    ] },
    { name: 'The first lamp', parts: [
      {
        act: 'light', which: 0, spots: [], goal: 'Climb the drum hill, north-east of the village, and light its lamp.',
        say: ['Nārada: One light. Every lamp up here gives the land a little of its memory back.', 'Tārā: I saw past the last field! Only for a blink. There was somebody standing there. In a coat.', 'Tārā: They were not doing anything. They were only standing. I did not like it.'],
      },
    ] },
    { name: 'A coat on a stick', parts: [
      {
        act: 'talk', who: 6, spots: [], goal: 'Ask Meera about people who stand very still in coats.',
        say: ['Meera: When my aunt was a girl, a traveller came, from beyond the eastern sea. You could not hit her. You hit her coat, and there was a log in it.', 'Meera: And there she stood, behind you, laughing. Kawarimi, she called it. One body changed for another.', 'Meera: I have put three coats on sticks. Go up to each, and then be behind it.'],
      },
      {
        act: 'gather', look: 'coats', spots: [land(-34, -30), land(-46, -8), land(-36, 22)], goal: 'Step round behind Meera’s three coats.',
        tells: ['Meera: Not there. Behind it! See? Its whole back is open.', 'Meera: Leave them something to look at. It is the only thing they were ever looking at.', 'Meera: Better. My aunt says the last part cannot be taught. Somebody has to truly try to hit you.'],
        say: ['Meera: She never said where she learned it, that traveller. Only that it is a sad trick.', 'Meera: “You can do it to a blow,” she said. “Take care you never do it to a person.”'],
      },
    ] },
    { name: 'Somebody in the east field', parts: [
      {
        act: 'talk', who: 1, spots: [], goal: 'Mohan’s goats are all looking the same way. Ask him why.',
        say: ['Mohan the shepherd: They stand in a row, all night, and look east. Goats do not do rows.', 'Mohan the shepherd: So I looked where they look. Three of them, in coats, in my field. I said good evening. The coats said nothing.', 'Mohan the shepherd: I am not afraid. I am busy. Somebody who is not busy should go.'],
      },
      {
        act: 'fight', foes: [0, 0, 3], spots: [land(82, -34)], goal: 'Drive the grey coats out of the east field.',
        say: ['Nārada: Nobody in it. Nobody in that one either. Coats, and a log inside to hold them up.', 'Nārada: And you! A blow came down, and there was a log where you had been, and you were behind it. Meera did not teach you that.', 'Nārada: You already knew it. I wonder what you last used it for.'],
        kin: 'Nārada: {Both} of you, at the same moment, to the same side. Blood does not forget what heads do.',
      },
    ] },
    { name: 'The first name', parts: [
      {
        act: 'gather', spots: [land(-18.4, 2), land(17, 4.8), land(-12, -12.2)], goal: 'Ask in the village what used to lie to the east.',
        tells: ['Mohan the shepherd: Sand. My grandfather came home with sand in his shoes. I never asked where from.', 'Kumbha the potter: Somebody over there breaks all my pots. I was so fond of being angry with them. What were they called?', 'Meera: My aunt says it begins the way a goat ends. Ma…'],
        say: ['Tārā: Sand, and broken pots, and Ma. Ma… Marupur. It is Marupur!', 'Nārada: Say it again. Louder. Look at the east road!', 'Nārada: So that is how it is done. A place comes back when somebody outside it says its name. And that is how it was put out.'],
        film: [land(40, -34, 34), land(170, -15, 4)],
      },
    ] },
  ],
  // ── II. Marupur ──────────────────────────────────────────────────────
  [
    { name: 'The caravan that came back', parts: [
      {
        act: 'talk', who: 4, spots: [], goal: 'Go down the east road to Marupur, and find Zahra of the caravans.',
        say: ['Zahra of the caravans: You came by the west road? There is no west road. …There is a west road. How long has there been a west road?', 'Zahra of the caravans: My brother took eleven camels into that mist, with salt. An hour later they walked out again. Backwards.', 'Zahra of the caravans: Their tracks are still there. Read them for me. I am too angry to read.'],
        kin: 'Zahra of the caravans: {Two} of you, with one face. My brother and I were like that. People paid us twice by mistake.',
      },
      {
        act: 'follow', look: 'tracks', spots: [land(222, -40), land(236, -62), land(250, -82), land(262, -102), land(268, -120)], goal: 'Follow the caravan’s tracks to where they turned.',
        say: ['Nārada: Here they stopped. And here, look, small feet came out of the mist and went along the line. It patted every camel.', 'Nārada: Here is the salt bill, caught in a thorn bush. Eight sacks for eight houses. Seven names, and a hole where the last one was.', 'Nārada: Burned out. Very neatly, all round the edge. Somebody was being careful of the other seven.'],
      },
    ] },
    { name: 'Iqbal’s bet', parts: [
      {
        act: 'talk', who: 7, spots: [], goal: 'Iqbal has lost a bet and will not say to whom. Ask him.',
        say: ['Iqbal: I made a bet with a man in a grey coat. Once round Marupur, and the loser says the name of the town.', 'Iqbal: He went round. He did not stop. So did I lose? He never came back to tell me.', 'Iqbal: Six posts. Beat his time, and I will feel better. Take something fast.'],
      },
      {
        act: 'race', spots: [at(1, -55, 30), at(1, -62, -10), at(1, -36, -52), at(1, 8, -62), at(1, 48, -44), at(1, 62, -6)], secs: [11, 15], goal: 'Go round Marupur by the six posts, faster than the grey coat.',
        say: ['Iqbal: Faster! By a camel’s neck. So he lost, and he owes me a name.', 'Iqbal: You sit on that thing just as he did, you know. Only he had his collar up. I never saw a face.'],
      },
    ] },
    { name: 'Water for the ovens', parts: [
      {
        act: 'carry', look: 'water', secs: [24, 24], spots: [at(1, 34, -38), at(1, 8, 14), at(1, -17, 6), at(1, -6, -19)], goal: 'Bring well water to the three ovens before the skin leaks dry.',
        open: ['Zahra of the caravans: It has breathed in again, out on the road, and the wells have gone down. There is a hand’s depth left in the north one.', 'Zahra of the caravans: The ovens have not been lit for nine days. Bring them water. The skin leaks. Everything leaks. Run.'],
        tells: ['', 'Zahra of the caravans: One! The dough remembers what it is for.', 'Zahra of the caravans: Two! Listen, the baker is singing. Make him stop.', 'Zahra of the caravans: Three!'],
        say: ['Zahra of the caravans: Now we can bake. If the ovens would light. They are afraid of what is on the road.', 'Zahra of the caravans: It lies there, and breathes in, and the wells go down. My grandmother called it Azhdahā. She said it politely.'],
      },
    ] },
    { name: 'Three proud wells', parts: [
      {
        act: 'pick', look: 'wells', which: 2, verb: 'Dig here', spots: [land(152, 6), land(164, 26), land(180, 40)], goal: 'Three wells, and only one tells the truth. Read them, then dig where the water is.',
        tells: ['The north well says: “The water is in the crooked well.”', 'The crooked well says: “There is no water in me.”', 'The old well says: “There is no water in me.”'],
        say: ['Zahra of the caravans: The old one! Anywhere else, and two of them would have been telling the truth.', 'Zahra of the caravans: It said it had nothing. The ones who have it always do.'],
      },
    ] },
    { name: 'The ember on the road', parts: [
      {
        act: 'wyrm', which: 1, spots: [], goal: 'Face Azhdahā, the ember dragon, on the caravan road south-east of Marupur.',
        say: ['Azhdahā: They came to drink the names out of the wells, those coats. So I lay down on the road, and nothing passed. Nothing at all. I thought that was guarding.', 'Zahra of the caravans: It was keeping us safe? For nine days? Somebody should have told it we were hungry.', 'Zahra of the caravans: Hold out your hands. My people call the storm by its name, Āndhī, and it comes round them like a dog. Now it knows you.'],
        kin: 'Zahra of the caravans: It will know {both} of you. It goes by smell.',
      },
    ] },
    { name: 'Forty loaves', parts: [
      {
        act: 'gather', look: 'fires', spots: [at(1, 8, 14), at(1, -17, 6), at(1, -6, -19), at(1, 21, -10)], goal: 'Light Marupur’s four ovens.',
        tells: ['Zahra of the caravans: Ten loaves for the drivers.', 'Zahra of the caravans: Ten for the well-diggers, who will complain.', 'Zahra of the caravans: Ten for whoever comes down the west road, now that there is one.', 'Iqbal: And ten for… there is a name on this one. In flour. “For Lama Tenzin, who never comes down.”'],
        say: ['Zahra of the caravans: Down from where? We always sent ten loaves up. Up into the snow. To…', 'Iqbal: Himgiri! We sent them to Himgiri!', 'Nārada: There. In the north-west. That is not mist any more, little spark. That is snow.'],
        film: [land(-40, -70, 60), land(-165, -185, 20)],
      },
    ] },
  ],
  // ── III. Himgiri ─────────────────────────────────────────────────────
  [
    { name: 'Shoes facing the other way', parts: [
      {
        act: 'talk', who: 5, spots: [], goal: 'Go up to Himgiri, in the snow of the north-west, and find Lama Tenzin.',
        say: ['Lama Tenzin: Ah. You are late. Or I am early. One of us is a hundred years out.', 'Lama Tenzin: Somebody walked round every house last night, and stood at every door, and did not knock.', 'Lama Tenzin: The prints go off to the west. I would follow them, but they are going the wrong way. You will see.'],
        kin: 'Lama Tenzin: {Two} faces and one breath. I have a word for that, and it is also the word for “soup”.',
      },
      {
        act: 'follow', look: 'tracks', spots: [land(-186, -216), land(-198, -232), land(-212, -246), land(-222, -260), land(-228, -274)], goal: 'Follow the footprints out over the snow.',
        say: ['Nārada: They stop here. No. They start here. Somebody walked out of the mist backwards, so that it should look like going in.', 'Nārada: What an odd, careful, unhappy thing to do.', 'Nārada: Put your foot in one, little spark. …Oh.'],
        kin: 'Nārada: It fits you. It fits {both} of you. I liked this better when it was about goats.',
        film: 'me',
      },
    ] },
    { name: 'Four fires in the wind', parts: [
      {
        act: 'talk', who: 8, spots: [], goal: 'Pema’s fires keep going out. Give her a hand.',
        say: ['Pema: Four hearths, and one of me. I light the last, and the wind has put out the first. I have been going round since breakfast.', 'Pema: Get all four burning at once, and they keep each other company. Then they stay.'],
      },
      {
        act: 'hold', look: 'fires', secs: [24, 12], spots: [at(2, -21, -19), at(2, 22, -17), at(2, 22, 18), at(2, -20, 19)], goal: 'Get all four of Pema’s fires burning at once.',
        say: ['Pema: Warm! All the way round! My mother used to light eight. I do not know where the other four hearths went. I walk round the empty places.', 'Pema: I say “excuse me” when I do. Is that not strange? There is nobody there.'],
      },
    ] },
    { name: 'The bells under the snow', parts: [
      {
        act: 'listen', look: 'bells', spots: [at(2, -46, 12), at(2, 38, -36), at(2, 14, 46)], goal: 'Bells are buried round Himgiri. Stand still, listen, and dig them out.',
        open: ['Lama Tenzin: I ring four bells, and it sounds thin. I have thought it was my arms. But last night, in the quiet, I heard some others. Not ringing. Very loudly not ringing.'],
        tells: ['Nārada: There! It hums. Someone has wrapped it in a blanket first. One does not wrap a thing one hates.', 'Nārada: Another. And a note, in the blanket: “Sorry about the noise you will not be making.”', 'Nārada: And this one has a crayon mark on it. A small sun. Very bad drawing. Very good sun.'],
        say: ['Lama Tenzin: Put to bed, not thrown away. Whoever did this meant to come back in the morning.', 'Lama Tenzin: Leave them in the sun. They must thaw before they can sing. And we have another guest on the roof.'],
      },
    ] },
    { name: 'The tea tray', parts: [
      {
        act: 'talk', who: 8, spots: [], goal: 'Pema says there is only one proper way down a mountain. Ask her.',
        say: ['Pema: On a tea tray! I have the record. I have had it since I was seven. It is lonely, having a record.', 'Pema: Past the five flags, down to the south-west. A motorbike is allowed. It is only a loud tray.'],
      },
      {
        act: 'race', spots: [land(-196, -158), land(-218, -138), land(-236, -116), land(-248, -92), land(-256, -66)], secs: [9, 13], goal: 'Down the mountain past the five flags, before Pema’s record runs out.',
        say: ['Pema: Beaten! Oh, that is a relief. Now I can try again.', 'Pema: There was a boy who nearly had it once. From another town. We were going to race on the last day of winter. …Which town?'],
      },
    ] },
    { name: 'The thunder on the roofs', parts: [
      {
        act: 'wyrm', which: 2, spots: [], goal: 'Face Druk, the thunder dragon, over the snow roofs east of Himgiri.',
        say: ['Druk: I was not angry with the roofs. I was looking under them. There used to be somebody up here who shouted back.', 'Lama Tenzin: Then he has forgotten too, and it made him louder. It makes most people quiet.', 'Lama Tenzin: Sit. Breathe down, to here. Milarepa sat out whole winters in a cotton shirt with only this. Tummo. The fire that is yours. Whoever strikes you strikes a stove.'],
        kin: 'Lama Tenzin: And if one of you is cold, sit closer. That is not a secret teaching. That is only siblings.',
      },
    ] },
    { name: 'The eighth bell', parts: [
      {
        act: 'order', look: 'bells', verb: 'Ring the bell', spots: [at(2, -14, 27), at(2, -5, 27), at(2, 5, 27), at(2, 15, 24)], goal: 'Ring the four thawed bells, from the biggest to the smallest.',
        say: ['Lama Tenzin: Eight! Eight bells! So that is what it was. That is what it always was.', 'Lama Tenzin: Shh. Listen. Far to the south, over water. Another bell is answering ours.', 'Lama Tenzin: That is the evening boat. That is Setupura.', 'Nārada: And there goes the mist, all down the south coast. You are getting good at this. I am not sure that I like it.'],
        film: [land(40, 300, 60), land(90, 440, 4)],
      },
    ] },
  ],
  // ── IV. Setupura ─────────────────────────────────────────────────────
  [
    { name: 'The boat that comes back empty', parts: [
      {
        act: 'talk', who: 9, spots: [], goal: 'Cross to Setupura, the city of bridges in the south, and ask about its bell.', was: 3,
        say: ['Nāvika the bridge-keeper: That is our bell. It rings for the evening boat. The evening boat comes in empty. It always has.', 'Nāvika the bridge-keeper: We lay eight cups for it. Seven people come. We never talk about why. Odd, now I say it.', 'Nāvika the bridge-keeper: Tonight it is stuck behind the sluice. Two wheels, and both must be turning at once. Quick feet will do. A friend is better.'],
      },
      { act: 'hold', spots: [at(3, -21, 0), at(3, 21, 0)], goal: 'Turn both sluice wheels, east and west, before either stops.', was: 4, say: ['Nāvika the bridge-keeper: There she comes! Down by the south-east crossing.'] },
      {
        act: 'reach', spots: [water(3, 15, 15)], goal: 'Look in the boat, where the canals cross in the south-east.', was: 5,
        say: ['Nāvika the bridge-keeper: Empty. As always. …No. Look, under the seat. A cup.', 'Nārada: Eight cups. The eighth is still warm.', 'Nāvika the bridge-keeper: Then somebody sat here tonight. In our boat. Beside nobody.'],
      },
    ] },
    { name: 'One flame, three landings', parts: [
      {
        act: 'talk', who: 10, spots: [], goal: 'Rustam rows without a lamp. Ask him about his passenger.',
        say: ['Rustam the boatman: Every night I row somebody home. I never see them. The boat sits lower, that is all. They never pay.', 'Rustam the boatman: I think they would like a light on the landings. But the wind here eats matches.', 'Rustam the boatman: There is one flame, by the bell. Carry it, one landing at a time, and shield it with your hand.'],
      },
      {
        act: 'carry', look: 'flame', secs: [17, 17], spots: [at(3, 0, 4), at(3, 24, 2), at(3, -28, -6), at(3, 2, 25)], goal: 'Carry the flame from the bell to the three landings before the wind has it.',
        tells: ['', 'Rustam the boatman: The east landing. There, the ducks have applauded.', 'Rustam the boatman: The west landing. Now I can see what I keep bumping into.', 'Rustam the boatman: And mine.'],
        say: ['Rustam the boatman: The boat came up, just now. As if somebody had got out, and gone up the steps.', 'Rustam the boatman: They left a coin. It is a hundred years old. It is the right fare.'],
      },
    ] },
    { name: 'The cup nobody drank from', parts: [
      {
        act: 'pick', look: 'cups', which: 2, verb: 'This cup', spots: [at(3, -7, -4), at(3, -4, -8), at(3, 4, -8), at(3, 7, -4)], goal: 'Seven guests drank here. One only poured, and never sat down. Which cup was theirs?',
        open: ['Nāvika the bridge-keeper: I have never cleared the table. I could not say why. Four cups at this end. Look at them properly, for once.'],
        tells: ['A cup with a fish on it. Tea leaves at the bottom, and the chair pushed back.', 'A cup with a chip in the rim. Dry, with a brown ring, and a spoon in it.', 'A cup turned upside down on its saucer. Clean. The teapot stands beside it, with the handle toward it.', 'A cup held together with wire. Half full, and cold. Somebody left in a hurry.'],
        say: ['Nāvika the bridge-keeper: Of course. Whoever pours has the pot. And never gets to sit.', 'Nāvika the bridge-keeper: So it was not a guest we have been waiting for. It was the host.'],
      },
    ] },
    { name: 'The toll on the north road', parts: [
      {
        act: 'fight', foes: [1, 0, 3, 2], spots: [land(92, 352)], goal: 'Clear the grey toll-takers off the north road.',
        open: ['Nāvika the bridge-keeper: There is a toll on my north road, and I did not put it there. They do not take money. My cousin paid, and now he cannot find his own house.'],
        say: ['Nārada: A whole purse of them. “Aunt.” “Tuesday.” “The way home.” Shake it out. Let them fly back.', 'Nāvika the bridge-keeper: My cousin has just walked in and asked what is for supper. I have never been so pleased to be asked.'],
      },
    ] },
    { name: 'What the canal kept', parts: [
      {
        act: 'gather', look: 'floats', spots: [water(3, 15, -10), water(3, -15, 11), water(3, 15, 31), water(3, -15, -31)], goal: 'Swim out for the four things floating on the canals.',
        open: ['Nāvika the bridge-keeper: The tide has turned. It never brings anything. Tonight it has brought four things, and it is holding them up to be looked at.'],
        tells: ['Nārada: A sandal. For the left foot. Small.', 'Nārada: A comb, with red wool in it. Scarf wool.', 'Nārada: A toy boat, with a name on the side. The ink has run. It begins with an S.', 'Nārada: A bottle, with a letter in it. “Only for one night. I will come and fetch you all in the morning.”'],
        say: ['Nāvika the bridge-keeper: In the morning. Which morning?', 'Nārada: I know this handwriting. I am not going to say whose it is. I am a coward, and a god, in that order.', 'Nāvika the bridge-keeper: The water likes you. Jwār, we call it, the tide that comes when it is called. Call it.'],
        kin: 'Nārada: No. It is not signed with one name, little sparks. It is signed with {two}.',
      },
    ] },
    { name: 'Greeting the bridges', parts: [
      {
        act: 'race', spots: [at(3, 24, 0), at(3, 28, -23), at(3, 0, -23), at(3, -28, -23), at(3, -24, 0), at(3, -28, 23), at(3, 0, 23)], secs: [11, 15], goal: 'Greet Nāvika’s bridges for her, all the way round, before the tide does.',
        open: ['Nāvika the bridge-keeper: I greet the bridges every morning, and today my knee will not. They sulk if they are missed. Go round for me. Be brisk. They hate small talk.'],
        say: ['Nāvika the bridge-keeper: All of them! And they told you something. I can see it in your hand.', 'Nāvika the bridge-keeper: That was in the eighth cup? A feather. Green underneath. There is only one forest with birds like that, over in the west.', 'Nāvika the bridge-keeper: They live in the trees there. In… in Vanapuri!'],
        film: [land(-280, 230, 60), land(-430, 190, 12)],
      },
    ] },
  ],
  // ── V. Vanapuri ──────────────────────────────────────────────────────
  [
    { name: 'The feather', parts: [
      {
        act: 'follow', look: 'feather', who: 11, goal: 'Take the feather west to Vanapuri, and follow it up into the trees.', was: 6,
        // (past Āraṇyā, up the winding stair, and over a plank to the deck beside the biggest bird’s)
        spots: [at(4, 7, 12), at(4, 16.1, 22.9, 0.85), at(4, 12, 13.7, 4.25), at(4, 18.2, 14, DECK), at(4, 17, 8.5, DECK), at(4, 17, -3, DECK)],
        say: ['Āraṇyā: You climb like someone who has been here before. That feather is one of ours. Our birds say only what they have heard, and they say it exactly.', 'Āraṇyā: Four of them learned one song, all on the same night, and will not sing it for me.'],
        kin: 'Āraṇyā: And they are looking from one of you to the other. I have never seen them do that.',
      },
    ] },
    { name: 'Bees can smell a hurry', parts: [
      {
        act: 'talk', who: 12, spots: [], goal: 'Kanu will not come down from the honey. Find out why.',
        say: ['Kanu the honey-gatherer: The bees are cross. All of them. They smell a coat, a grey one, and it smells of nothing, and that is the worst smell there is.', 'Kanu the honey-gatherer: Smoke calms them. Three pots, and all three must smoke together. Walk. No. Run, but think slowly.'],
      },
      {
        act: 'hold', look: 'fires', secs: [20, 10], spots: [at(4, -30, 8), at(4, -8, -30), at(4, 28, 8)], goal: 'Keep all three smoke pots going at once.',
        say: ['Kanu the honey-gatherer: There. Like kittens. Ugly kittens.', 'Kanu the honey-gatherer: There was a man who used to stand under this tree and sing to them. They have kept him a comb of honey ever since. Nobody sings to bees who is all bad.'],
      },
    ] },
    { name: 'One song, four birds', parts: [
      {
        act: 'order', verb: 'Wake the bird', spots: [at(4, 17, -17, DECK), at(4, -17, 17, DECK), at(4, 17, 17, DECK), at(4, -17, -17, DECK)].map((p, i) => ({ ...p, x: p.x + (i % 2 ? 2.6 : -2.6) })), goal: 'Up on the decks, wake the four birds, from the biggest to the smallest.', was: 7,
        open: ['Āraṇyā: Wake them as they learned it. The biggest has the lowest voice, and it comes first. The smallest comes last.'],
        say: ['Nārada: I know that song. Tārā’s mother sings it over the washing. Nobody here has ever met Tārā’s mother.', 'The biggest bird: …Hush. He must not find out.', 'The smallest bird: Do not tell him who locked the gate. Do not tell him who locked the gate.'],
      },
    ] },
    { name: 'The oldest tree', parts: [
      {
        act: 'pick', look: 'trees', which: 1, verb: 'This is the oldest', spots: [at(4, -44, -40), at(4, -58, -20), at(4, -60, 6)], goal: 'Only the youngest of three trees lies. Listen to them, and find the oldest.',
        open: ['Āraṇyā: Three trees at the west edge, and I owe the oldest a birthday. They have all told me their age, and the youngest one lies. The young do.'],
        tells: ['The crooked tree says: “The broad tree is older than I am.”', 'The broad tree says: “I am older than the hollow tree.”', 'The hollow tree says: “I am the oldest of us all.”'],
        say: ['Āraṇyā: The broad one! It never even said so. The old ones leave it out.', 'Āraṇyā: And see, low down in the bark. Somebody small has been measured here, every spring. Seven marks. Then no more springs.'],
      },
    ] },
    { name: 'The fifth bird', parts: [
      {
        act: 'listen', spots: [at(4, -6, -26), at(4, 31, -1), at(4, -14.4, 17, DECK)], goal: 'A fifth bird is hiding, and will not show itself. Stand still and listen for it.', was: 8,
        tells: ['A hidden bird: Only for one night. Only for one night.', 'A hidden bird: Hush, hush. Eight cups, and none for me.', 'A hidden bird: …and then a very small sneeze. That is how it ends.'],
        say: ['Āraṇyā: They never make things up. They have not the imagination.', 'Āraṇyā: Whoever said it stood here, under this tree, and sang while he waited. I would have seen his face. I must have seen his face.', 'Āraṇyā: Here is something I have not forgotten. Stand still, and say “vana”, forest, and mean it. The grove comes up round you, and what is hurt mends.'],
      },
    ] },
    { name: 'The hushers', parts: [
      {
        act: 'fight', foes: [6, 6, 1, 2], spots: [at(4, 74, -14)], goal: 'Drive off the grey coats who have come to hush the birds.',
        open: ['Āraṇyā: They have come for the birds. Four coats, at the east edge, and each one holds a finger up where its mouth should be.'],
        say: ['Āraṇyā: Hear that? Every bird in the wood, all at once, and every one of them rude.', 'The smallest bird: Ask the ones who count the nights. Ask in Jyotirnagar. Jyotirnagar!', 'Nārada: Far off, in the north-east. A hill, and a stair on it as big as a hill. And somebody at the top, counting.'],
        film: [land(290, -110, 60), land(400, -210, 14)],
      },
    ] },
  ],
  // ── VI. Jyotirnagar ──────────────────────────────────────────────────
  [
    { name: 'The book of nights', parts: [
      {
        act: 'reach', look: 'book', who: 13, spots: [at(5, 0, -17.8, 12)], goal: 'Find the book of nights in Jyotirnagar, at the top of the great stair.', was: 9,
        film: [at(5, 0, -22, 19), at(5, 0, 21, 1)],
        say: ['Vidyā the star-counter: You have found the book! I was sitting on it. Every night since the first stair was laid is in there.', 'Vidyā the star-counter: And one page has been torn out. Neatly. With a ruler. Who tears a page out with a ruler?', 'Nārada: The same person who burns out a name without singeing the one beside it.'],
      },
    ] },
    { name: 'A spoonful of daylight', parts: [
      {
        act: 'talk', who: 14, spots: [], goal: 'Mirza has a lens that is losing its light. See what he needs.',
        say: ['Mirza the lens-grinder: This lens drinks sunlight, and pours it out again. But slowly it spills. Everything I love does that.', 'Mirza the lens-grinder: Three dark lamps in the town. Fill the lens at my stone, and pour before it is empty. One lamp to a lensful.'],
      },
      {
        act: 'carry', look: 'light', secs: [20, 20], spots: [at(5, -23, 7), at(5, 13, 20), at(5, -13, 20), at(5, 24, 2)], goal: 'Carry daylight in the lens to three dark lamps before it spills.',
        tells: ['', 'Mirza the lens-grinder: One. See how it does not flicker. That is Tuesday, that light. Good, plain Tuesday.', 'Mirza the lens-grinder: Two!', 'Mirza the lens-grinder: And the far one.'],
        kin: 'Mirza the lens-grinder: And through it there is only one of you. I counted twice.',
        say: ['Mirza the lens-grinder: Now look through it, at yourself. Go on. …Well, that is odd. It is quite clear, and it is a little late. As if you moved, and then it saw you.', 'Mirza the lens-grinder: I shall say it is the glass.'],
      },
    ] },
    { name: 'The three rings', parts: [
      {
        act: 'align', verb: 'Turn the ring', spots: [at(5, -8, 22), at(5, 0, 25), at(5, 8, 22), at(5, 0, 13.5)], goal: 'Turn the three rings to match what the sighting stone shows.', was: 10,
        open: ['Vidyā the star-counter: The three rings in the square still remember the torn-out night. Set them as they stood, and they will point.', 'Vidyā the star-counter: Stand on the sighting stone and you will see how they stood. It fades when you step off. Be quick, or bring a friend to read it out.'],
        say: ['Vidyā the star-counter: South-east! It points at nothing. It is pointing at it very firmly.'],
      },
    ] },
    { name: 'Four thousand, one hundred and six', parts: [
      {
        act: 'gather', look: 'stars', spots: [at(5, 62, 34), at(5, 74, -18), at(5, 30, -72), at(5, -40, -66)], goal: 'Pick up the four splinters of star on the hill, so that Vidyā can finish counting.',
        open: ['Vidyā the star-counter: I am four short. Every night, four short. They fall on the hill, and someone has to fetch them, and I have my shoes off.'],
        tells: ['Vidyā the star-counter: Four thousand, one hundred and three. Go on.', 'Vidyā the star-counter: And four.', 'Vidyā the star-counter: And five. It is warm? Good. It is a young one.', 'Vidyā the star-counter: And six!'],
        say: ['Vidyā the star-counter: And… seven. No. There is one too many. Low down, in the south-east, just where the rings are pointing.', 'Vidyā the star-counter: That is not a star. Stars do not have curtains. That is a window, and somebody has left a lamp in it.'],
      },
    ] },
    { name: 'The rider in the grey coat', parts: [
      {
        act: 'pursue', spots: [at(5, 88, 0), at(5, 88, 0), at(5, 88, 0)], goal: 'Catch the rider in the grey coat. Take the motorbike (B), and slide in the bends (C).', was: 11,
        open: ['Vidyā the star-counter: My chart! That man, in the coat, on the… He has a motorbike too! Stop him!'],
        tells: ['Nārada: A sleeve! You have the whole sleeve. There was no arm in it.', 'Nārada: The other one! He has not slowed down. He has not turned his head. He… has he got a head?', 'Nārada: The collar! Hold on!'],
        say: ['Nārada: Got you! Now then, my friend, who sent…', 'Nārada: There is nobody in here. It is only a coat. Somebody left it to be looked at, and went.', 'Nārada: You know that trick. You know it rather well. …Vidyā says you may have a star for your trouble. Ulkā, a falling one. Point, and stand back.'],
      },
    ] },
    { name: 'A light for the mills', parts: [
      {
        act: 'hold', look: 'fires', secs: [22, 11], spots: [at(5, -27, 21), at(5, 0, 33), at(5, 27, 21)], goal: 'Light all three signal fires at once, so that they can be read far off.',
        open: ['Vidyā the star-counter: In the coat’s pocket, a map. Every city crossed out, one each night. One is left, for tonight. The name is smudged.', 'Vidyā the star-counter: Light the three signal fires. If anybody is out there, they will signal back.'],
        say: ['Mirza the lens-grinder: There! Far in the west! Arms, going round. Somebody is spelling. V. Ā. Y…', 'Vidyā the star-counter: Mills! Those are mills! Vāyugaḍh!', 'Nārada: And they do not know what is coming to them tonight. Ride, little spark.'],
        film: [land(-230, -260, 60), land(-340, -350, 14)],
      },
    ] },
  ],
  // ── VII. Vāyugaḍh ────────────────────────────────────────────────────
  [
    { name: 'Words on the wind', parts: [
      {
        act: 'catch', who: 15, spots: [at(6, 0, 10), at(6, 0, -10), at(6, 49, 0), at(6, -49, 0)], goal: 'Run down the words blowing away in Vāyugaḍh, the city of mills.', was: 12,
        tells: ['Dorje the mill-keeper: “Welcome”! That was the one. I have been standing here with my mouth open.', 'Dorje the mill-keeper: “Wife”! I had one this morning. I have two cups out.', 'Dorje the mill-keeper: “Fog”. They came with the fog. When one of them walks past, you lose a word.', 'Dorje the mill-keeper: “Please”. Oh, I am glad to have that one back.'],
        say: ['Dorje the mill-keeper: Welcome to… welcome to… No. That one is still gone. It was painted on the gate. Someone has painted over it.', 'Dorje the mill-keeper: They are camped east of here. Please. While I still have the word for please.'],
      },
      { act: 'fight', foes: [6, 3, 1, 2, 7], spots: [land(-250, -345)], goal: 'Drive off the forgetters by the mills.', was: 13, say: ['Nārada: That is the last of them. Listen. The mills are starting again.', 'Dorje the mill-keeper: They tore down our names and threw them on the wind! The mills have caught them. Up at the very top.'] },
    ] },
    { name: 'Faster than the wind', parts: [
      {
        act: 'talk', who: 15, spots: [], goal: 'Dorje wants to show you what the wind can do. Hear him out.',
        say: ['Dorje the mill-keeper: Before you climb my mills, you should be introduced. The wind is proud. It likes a race, and it likes to lose, but only just.', 'Dorje the mill-keeper: Six streamers, all round the town. If you stand still, it goes home.'],
      },
      {
        act: 'race', spots: [at(6, 58, 10), at(6, 46, -38), at(6, 6, -60), at(6, -40, -44), at(6, -60, 0), at(6, -42, 42)], secs: [11, 15], goal: 'Race the wind past six streamers, all round Vāyugaḍh.',
        say: ['Dorje the mill-keeper: Only just! Oh, well done. Look how fast they turn. It is laughing.', 'Dorje the mill-keeper: My wife says there used to be a race, every spring, all the towns together. Eight teams. She says seven. She says eight. She has gone to lie down.'],
      },
    ] },
    { name: 'The names on the mills', parts: [
      {
        act: 'gather', look: 'flags', spots: MILLS.map(top), goal: 'Bring down the name-flags from the tops of the five mills.', was: 14,
        tells: ['The flag says: Pasang, who sharpens knives.', 'The flag says: Nyima, aged four.', 'The flag says: Lhamo.', 'The flag says: Vāyugaḍh.', 'The flag says: Sonam, who never forgets.'],
        say: ['Dorje the mill-keeper: Vāyugaḍh! Vāyugaḍh. And her name is Lhamo. She is right there. She has been right there all day.', 'Dorje the mill-keeper: There is somebody you should see. Old Sonam. He has been asking for you. By name.'],
        kin: 'Dorje the mill-keeper: By {two} names. In the right order.',
      },
    ] },
    { name: 'Sonam’s door', parts: [
      {
        act: 'pick', look: 'doors', which: 2, verb: 'Knock here', spots: [at(6, -26, 22), at(6, -34, 8), at(6, -32, -14)], goal: 'Only the note on Sonam’s own door tells the truth. Which door is his?',
        open: ['Dorje the mill-keeper: Which house is his? He could not remember either, so he wrote notes. Then the wind moved them. He says the note on his own door is true, and the other two are not.'],
        tells: ['The note on the red door says: “Sonam lives behind the blue door.”', 'The note on the blue door says: “Sonam lives behind the red door.”', 'The note on the green door says: “Sonam does not live behind the red door.”'],
        say: ['Dorje the mill-keeper: The green one! And he is not in. He has gone for a walk, to try and find the green one.', 'Nārada: There is a small bed in here, made up, with the corner turned down. And dust on the pillow. A hundred years of it.'],
      },
    ] },
    { name: 'A walk with Grandfather Sonam', parts: [
      {
        act: 'walk', who: 16, spots: [at(6, -9, 1), at(6, 1, 2), at(6, 1, 20), at(6, -10, 12)], goal: 'Walk with Grandfather Sonam. When he stops and forgets, go to him.', was: 15,
        tells: ['Grandfather Sonam: My feet remember. It is only the rest of me. Walk with me, and it may come.', 'Grandfather Sonam: Here. You stood just here, and would not come in. It was raining on you and on nobody else.', 'Grandfather Sonam: Where was I going? …Ah. Somebody has a lamp. Thank you.', 'Grandfather Sonam: Home, then. I had my hand on this door, and you said my name.'],
        say: ['Grandfather Sonam: Ah. You came back. You said it would only be for one night.', 'Grandfather Sonam: You asked us all to forget. In every town. You asked so politely. You were crying.', 'Grandfather Sonam: The wind carried you off, up and up, as if there were stairs. It still would. Marut, tell it. …Hello. Do I know you?'],
        kin: 'Grandfather Sonam: You held hands, the {two} of you. You would not let go even to knock.',
      },
    ] },
    { name: 'The sack nobody fetches', parts: [
      {
        act: 'carry', look: 'sack', secs: [22, 22], spots: [at(6, 8, -4), at(6, 24, 20), at(6, -20, 22), at(6, -8, -28)], goal: 'Take the flour round Vāyugaḍh’s three corners before the wind has emptied the sack.',
        open: ['Dorje the mill-keeper: Three sacks for three corners, and quickly, there is a hole in every one. I sew them, and the wind unpicks them.'],
        tells: ['', 'Dorje the mill-keeper: That is the baker.', 'Dorje the mill-keeper: That is the baker’s brother. They do not speak.', 'Dorje the mill-keeper: And that is the widow Pasang.'],
        say: ['Dorje the mill-keeper: And there is always one sack over. Every week. I set it by the south-east door. I have never known who it is for.', 'Dorje the mill-keeper: There is a label. Look. It is only a piece of a name. “Smṛ…”. The rest is not faded. It was never there. We have only the one piece.', 'Nārada: One piece each. Seven towns. Oh, that is clever. That is so careful, and so clever, and I could weep.'],
      },
    ] },
  ],
  // ── VIII. Smṛtipura ──────────────────────────────────────────────────
  [
    { name: 'Seven lamps', parts: [
      {
        act: 'talk', who: 0, spots: [], goal: 'Go home, and tell Tārā.', was: 16,
        say: ['Tārā: You did it? But you are nice.', 'Tārā: I have been thinking. If everybody forgot a bit, then everybody has still got a bit.', 'Tārā: Light a lamp in every town, and ask them all to say the first thing that comes. Seven towns. I will do the shouting.'],
        kin: 'Tārā: Did you {both} do it? Together? Then you can {both} stop looking at your shoes.',
      },
      {
        act: 'gather', look: 'lamps', spots: [at(0, 0, 14), at(1, 0, 12), at(2, 0, 8), at(3, -5, 7), at(4, 7, 12), at(5, -7, 17), at(6, 8, 0)], goal: 'Light a lamp in the middle of each of the seven towns.', was: 17,
        tells: ['Tārā: Ours says… “the evening boat”!', 'Zahra of the caravans: My grandmother sold them salt. Sold whom salt?', 'Lama Tenzin: Eight bells. One for each town, and one for the gate.', 'Nāvika the bridge-keeper: Eight cups. The eighth was for the gatekeeper.', 'Āraṇyā: The song has a last line. It has always had a last line.', 'Vidyā the star-counter: A light in the south-east, every night, until the page that was torn.', 'Dorje the mill-keeper: We ground their flour. I still set aside a sack.'],
        say: ['Seven towns, all at once: Smṛtipura.', 'Nārada: Oh. Oh, I knew that. How did I not know that I knew that?', 'Nārada: Look to the south-east, little spark. The mist is going.'],
        film: [at(7, -60, 118, 46), at(7, 0, 0, 3)],
      },
    ] },
    { name: 'Your own footsteps', parts: [
      {
        act: 'follow', look: 'tracks', spots: [land(262, 254), land(276, 268), land(292, 280), land(308, 290), land(322, 300)], goal: 'Pick up the old tracks by the Bridge to Nothing, and follow them in.',
        say: ['Nārada: The same shoe as in the snow. The same careful feet. They go in. I keep looking for the ones that come out.', 'Nārada: Do not look at me like that. I only play the vīṇā.'],
        kin: 'Nārada: {Two} sets, side by side, in step. You always did walk in step.',
      },
    ] },
    { name: 'The one who locked the gate', parts: [
      {
        act: 'reach', spots: [at(7, 0, 4)], goal: 'Smṛtipura has come back to the map. Go in.', was: 18,
        say: ['Nārada: I know this place. So do you. The temple, the watchtower, six huts and three stalls.', 'Nārada: It is Tārā’s village. Every stone of it. Only a hundred years older.'],
        film: [at(7, 26, 30, 13), at(7, 0, -8, 3)],
      },
      {
        act: 'gather', spots: [at(7, 0, -22), at(7, 14, 24.5), at(7, -16, 14)], goal: 'Look at what they left behind: the temple, and two of the huts.', was: 19,
        tells: ['Nārada: A bell with no tongue. Someone did not want it to ring.', 'Nārada: A table for eight. The dust has settled on seven of the cups.', 'Nārada: This door was locked from the outside. There are marks on it. Low down. About as high as a child.'],
        say: ['Nārada: Somebody is standing in the square. He was not there before.', 'Nārada: …He has your walk.'],
        kin: 'Nārada: He has {both} your walks. He keeps changing which.',
      },
      {
        act: 'fight', foes: [4], spots: [at(7, 0, 8)], goal: 'The one who locked the gate.', was: 20,
        say: ['Nārada: Off with the mask, then, and let us… No. There is nobody in this one either.', 'Nārada: But it was humming. All the while it fought you, it was humming her song.', 'Nārada: It has dropped a key. Your key, I think.'],
      },
    ] },
    { name: 'A hundred cold hearths', parts: [
      {
        act: 'carry', look: 'flame', secs: [20, 20], spots: [at(7, 0, 4), at(7, 14, 25.5), at(7, -21.5, 14), at(7, -22, -15.5)], goal: 'They are all asleep, sitting up. Carry the square’s last ember to three cold hearths.',
        open: ['Nārada: They are all here, you know. In their chairs. With their hands folded, as one waits for a boat. It is very cold for them.'],
        tells: ['', 'Nārada: A woman with flour to her elbows. She has just put something in the oven. Just.', 'Nārada: Two old men and a chessboard. It is the left one’s move. It has been for some time.', 'Nārada: A boy, asleep on a drawing. All of the crayons are blunt but the red.'],
        say: ['Nārada: Nobody was hurt. I will say that for whoever did it. They went from chair to chair and tucked them in.', 'Nārada: Something was coming that eats what is remembered. So somebody made them impossible to remember. And then forgot where they had put them.'],
      },
    ] },
    { name: 'The south gate', parts: [
      {
        act: 'choose', spots: [at(7, -5, 38), at(7, 5, 38)], goal: 'Open the south gate. Then tell them it was you, or say nothing.', words: ['Open it, and tell them it was you', 'Open it, and say nothing'], was: 21,
        say: ['Nārada: There. Lamps. One, and then another, and then all of them. Look at them. They think it is the next morning.'],
        film: [at(7, 0, 54, 15), at(7, 0, 4, 2)],
      },
      { act: 'hold', look: 'doors', secs: [16, 8], spots: [at(7, -22, -15.5), at(7, -21.5, 14), at(7, 14, 25.5), at(7, 27.5, 16)], goal: 'Four houses are still dark. Knock at all four before the first falls asleep again.', was: 22, say: ['Nārada: Up! Up! It has been a hundred years! …Five more minutes, he says.', 'Smṛti the gatekeeper: You said you would come in the morning, and you have. Nobody told us which. Smṛti, that is my name, and it only means “remembering”. Take it. Whatever you have spent, it brings back.'] },
    ] },
    { name: 'The guest book', parts: [
      {
        act: 'reach', spots: [at(7, 0, 40)], goal: 'Look yourself up in the guest book, by the south gate.', was: 23,
        say: ['Nārada: Here you are. In. On the very night it was locked. And you went out again on… you went out…', 'Nārada: There is no “out”.', 'Nārada: A coat, and something left inside it to be looked at. You did it to a blow, little spark. Meera’s aunt said never to do it to a person.', 'Nārada: You never left. So who was it that walked away?'],
        kin: 'Nārada: {Two} names, in one hand. {Both} of you in. None of you out.',
        film: 'me',
      },
      {
        act: 'talk', who: 0, spots: [], goal: 'Go home to Tārā.', was: 24,
        say: ['Tārā: I finished it! Every single place, and no more holes. Look!', 'Tārā: …That is funny. That one was not there this morning.', 'Tārā: Why is there a hole where our house is?'],
      },
    ] },
  ],
];

export interface Mission {
  town: number;
  side: boolean;
  /** 1–3 within its kind. */
  nth: number;
  name: string;
  /** Its parts in BEATS: from, and up to but not including. */
  from: number;
  to: number;
}
export const BEATS: Beat[] = [];
export const MISSIONS: Mission[] = TALE.flatMap((told, town) =>
  told.map((m, i) => {
    const from = BEATS.length;
    for (const p of m.parts) BEATS.push({ ...p, chapter: town, mission: town * PER_TOWN + i });
    return { town, side: i % 2 === 1, nth: (i >> 1) + 1, name: m.name, from, to: BEATS.length };
  })
);
/** Coins for each of the first two missions, which give nothing else yet. */
export const WAGE = 20;
/** The bit of the mission that ends with part `n` of the story, if it is one that pays, else 0. */
export function wageOf(n: number): number {
  const m = BEATS[n - 1]?.mission ?? 2;
  return m < 2 && BEATS[n]?.mission !== m ? 1 << m : 0;
}
/** Where a save from before the missions goes on. Nothing done is asked for again, except that whoever had not begun in Setupura
 * plays the two towns that were not in the story yet. */
export function fromOld(beat: number): number {
  if (beat >= 3 && beat <= 5) return MISSIONS[PER_TOWN].from;
  const i = BEATS.findIndex((b) => b.was === beat);
  return i < 0 ? (beat > 0 ? BEATS.length : 0) : i;
}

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
export const REVEAL = BEATS.findIndex((b) => b.look === 'lamps') + 1;
export const WOKEN = BEATS.findIndex((b) => b.act === 'choose') + 1;
/** What the gatekeeper says first, by what you chose. */
export const ANSWER = ['Smṛti the gatekeeper: You told us. Nobody has ever told us anything. Sit. The soup is a hundred years old, but the bread is worse.', 'Smṛti the gatekeeper: You have the look of someone holding a door shut from the inside. It will keep. We are good at waiting.'];

/** The words for as many as there are of one blood. */
export const ofBlood = (line: string, n: number): string => {
  const two = n > 2 ? 'three' : 'two',
    both = n > 2 ? 'all three' : 'both',
    up = (s: string) => s[0].toUpperCase() + s.slice(1);
  return line.replace('{twins}', n > 2 ? 'triplets' : 'twins').replace(/\{two\}/g, two).replace(/\{Two\}/g, up(two)).replace(/\{both\} your/g, n > 2 ? 'all three of your' : 'both your').replace(/\{both\}/g, both).replace(/\{Both\}/g, up(both));
};

// ── whose country this is ────────────────────────────────────────────────
/** The village's green country reaches a little further than half way. */
const HOME_REACH = 30;
/** Which town's country a place lies in. A climb lies wholly in one: the one its middle is in. */
export function countryOf(x: number, z: number): number {
  // (where the outskirts of two climbs meet, the nearer has it)
  let of = -1,
    least = 14;
  for (let d = 0; d < ASCENT_SITES.length; d++) {
    const s = ASCENT_SITES[d],
      past = Math.hypot(x - s.x, z - s.z) - s.r;
    if (past < least) (least = past), (of = d);
  }
  return of < 0 ? nearestTown(x, z) : COUNTRY_OF_CLIMB[of];
}
function nearestTown(x: number, z: number): number {
  let best = 0,
    least = Infinity;
  for (let t = 0; t < TOWNS.length; t++) {
    const d = Math.hypot(x - TOWNS[t].x, z - TOWNS[t].z) - (t ? 0 : HOME_REACH);
    if (d < least) (least = d), (best = t);
  }
  return best;
}
export const COUNTRY_OF_CLIMB = ASCENT_SITES.map((s) => nearestTown(s.x, s.z));
