import type { Terrain } from './EarthMap';
import type { ThingKind } from './EarthThing';
import type { Anim, Reaction } from './SiddhiEvent';

/**
 * Walking up to someone (or something) and using it, with no siddhi at all: people talk, animals let you
 * pet them, things do what things do. Each kind has a few answers; asking again gives the next one.
 * Pure, so the coverage test can check every kind in every city.
 */

type Say = [Anim, string, Reaction['sound']?];

const PEOPLE: Partial<Record<ThingKind, Record<Terrain, Say[]>>> = {
  tara: {
    village: [
      ['hop', 'You came back! Sit with me under the mango tree.', 'laugh'],
      ['look', 'Clap, clap, clap-clap. You still know it?'],
      ['glow', 'I tied that bell on your wrist sixty years ago.'],
      ['look', 'Go and see the desert city, and the snow city too. Then come and tell me.'],
    ],
    desert: [['look', 'Marupur! I always wanted to see the palace.']],
    snow: [['look', 'So cold up here. The monks ring their bells at dawn.']],
  },
  child: {
    village: [
      ['hop', 'Tag! You are it!', 'laugh'],
      ['look', 'Can you really fly? My sister says you can.'],
      ['hop', 'Watch me dance!', 'laugh'],
    ],
    desert: [
      ['hop', 'I can run on hot sand without shoes!', 'laugh'],
      ['look', 'The camel spat at my brother. It was the best day.'],
    ],
    snow: [
      ['hop', 'Snowball! Got you!', 'laugh'],
      ['look', 'My nose is frozen. Is yours?'],
    ],
  },
  villager: {
    village: [
      ['look', 'Namaste! The mangoes are sweet this year.'],
      ['look', 'Tārā talks about you every evening.'],
      ['spin', 'Me? No, I have never seen a siddhi. Well... once.'],
      ['hop', 'The market has new cloth from Marupur. Go and see!'],
    ],
    desert: [
      ['look', 'Khamma ghani, traveller! Water is at the oasis.'],
      ['look', 'The palace dome is whiter than milk at noon.'],
      ['hop', 'Stay for the evening. We dance when it gets cool.', 'laugh'],
      ['spin', 'Sand in my shoes, sand in my bread. Sand everywhere!'],
    ],
    snow: [
      ['look', 'Tashi delek! Come in from the cold.'],
      ['look', 'The yaks know the mountain paths better than we do.'],
      ['sit', 'Butter tea? It keeps the cold out.'],
      ['spin', 'Snow again. Snow yesterday, snow tomorrow.'],
    ],
  },
  potter: {
    village: [
      ['look', 'Feel this clay. Smooth as river stone.'],
      ['hop', 'Want to try the wheel? Careful, it spins fast!', 'laugh'],
    ],
    desert: [
      ['look', 'Cumin, cardamom, saffron! Smell this one.'],
      ['hop', 'For you, half price. For your sister, free.', 'laugh'],
    ],
    snow: [['look', 'Even here, people need pots.']],
  },
  priest: {
    village: [
      ['sit', 'Ring the bell as you go. The gods like to know you came.', 'bell'],
      ['look', 'Om. Peace to you, traveller.'],
    ],
    desert: [['sit', 'The sun is the oldest priest here.', 'bell']],
    snow: [
      ['sit', 'Om mani padme hum.', 'bell'],
      ['look', 'Turn the prayer flags with the wind. Every flutter is a prayer.'],
      ['sit', 'Sit with us a while. The mountain is in no hurry.'],
    ],
  },
  fisherman: {
    village: [
      ['look', 'The river is full of fish today.', 'splash'],
      ['hop', 'Want to hold the net? Do not let go!', 'laugh'],
    ],
    desert: [['look', 'No river here. Only the oasis, and the fish are tiny.']],
    snow: [['look', 'The lakes freeze. We fish through holes in the ice.']],
  },
};

const ANIMALS: Partial<Record<ThingKind, Record<Terrain, Say>>> = {
  cow: {
    village: ['look', 'The cow leans into your hand. Mooo.', 'moo'],
    desert: ['look', 'The camel blinks its long eyelashes at you.', 'moo'],
    snow: ['look', 'The yak snorts a cloud of breath. Its fur is warm.', 'moo'],
  },
  goat: {
    village: ['hop', 'The goat nibbles your sleeve. Meh-eh-eh!', 'laugh'],
    desert: ['hop', 'The goat nibbles your sleeve. Meh-eh-eh!', 'laugh'],
    snow: ['hop', 'The mountain goat leaps onto a rock to see you.', 'laugh'],
  },
  dog: {
    village: ['follow', 'Woof! The dog wants to come along.', 'bark'],
    desert: ['follow', 'Woof! The dog wants to come along.', 'bark'],
    snow: ['follow', 'Woof! The dog shakes the snow off and follows you.', 'bark'],
  },
  bird: {
    village: ['scatter', 'Flutter! The bird takes off.', 'chirp'],
    desert: ['scatter', 'Flutter! The bird takes off.', 'chirp'],
    snow: ['scatter', 'Flutter! The bird takes off into the snow.', 'chirp'],
  },
};

const OBJECTS: Record<string, Say> = {
  pot: ['hop', 'You tap the pot. It rings, clay-sweet.', 'chime'],
  bell: ['ring', 'DONGGG. The bell rings out over the roofs.', 'bell'],
  lamp: ['light', 'You light the lamp. A little flame dances.', 'chime'],
  boat: ['float', 'You push the boat. It rocks on the water.', 'splash'],
  ice: ['glow', 'So cold your fingers sting.', 'hiss'],
  boulder: ['look', 'You push with all your might. It does not budge.'],
  well: ['light', 'You draw a bucket of cool, clear water.', 'splash'],
  kite: ['float', 'You tug the string. The kite climbs higher!', 'laugh'],
  flower: ['bloom', 'You smell the flower. Sweet as honey.', 'chime'],
  tree: ['look', 'You shake the tree. Leaves come drifting down.'],
};

/** The great mango gives a mango. */
const MANGO_SAY: Say = ['bloom', 'A ripe mango drops into your hand!', 'chime'];

/** How talking to, petting or using a thing goes; the n-th time you ask (people answer in turn). */
export function talk(kind: ThingKind, land: Terrain, n: number, isMango = false): Reaction {
  const people = PEOPLE[kind];
  if (people) {
    const list = people[land].length ? people[land] : people.village;
    const [anim, line, sound] = list[((n % list.length) + list.length) % list.length];
    return { anim, line, sound };
  }
  const animal = ANIMALS[kind];
  if (animal) {
    const [anim, line, sound] = animal[land];
    return { anim, line, sound };
  }
  const [anim, line, sound] = isMango ? MANGO_SAY : OBJECTS[kind];
  return { anim, line, sound };
}

export type TalkVerb = 'talk' | 'pet' | 'use';
/** What the cursor and the prompt call it. */
export function talkVerb(kind: ThingKind): TalkVerb {
  return PEOPLE[kind] ? 'talk' : ANIMALS[kind] ? 'pet' : 'use';
}
