/**
 * "The Spark that Forgot": the story layer.
 *
 * You are Ajita, a man who wakes on an island beneath a Nāga tree, and who borrows smaller
 * bodies (0D–2D) before coming home to his own (3D) and growing beyond it (4D–11D).
 * His destiny, to become Maitreya, is named only at the end (see overworld/GuideScript.ts).
 * In every world a divine WATCHER from one dimension higher looks down, passes through your
 * world in ways that look impossible from inside it, and gives you the gift you need to climb.
 * Nārada Muni, who travels every world with his veena, narrates.
 *
 * Ground rules: the deities are only ever Watchers and helpers. The player never plays as,
 * traps, defeats or controls a deity. Humour comes only from Nārada (as in the traditional
 * tellings). Every quote carries its source.
 */

import { EPILOGUE_BADGE, EPILOGUE_SOURCES, EPILOGUE_TITLE, TITLE_TAGLINE } from '../overworld/GuideScript';

export type EmblemId =
  // creatures (what you become)
  | 'spark'
  | 'bacterium'
  | 'flatworm'
  | 'human'
  | 'hyperbeing'
  | 'timeweave'
  | 'lawgrid'
  | 'lamp'
  // watchers
  | 'veena'
  | 'hoods'
  | 'footprints'
  | 'gada'
  | 'flute'
  | 'lotus'
  | 'river'
  | 'conch';

export interface CreatureProfile {
  name: string;
  /** One friendly sentence, in the creature's own voice, for young players. */
  kidLine: string;
  subtitle: string;
  can: string[];
  cannot: string[];
  /** What its world feels like from inside. */
  senses: string;
  emblem: EmblemId;
}

export interface SacredQuote {
  /** Devanagari. */
  original: string;
  /** IAST transliteration. */
  transliteration: string;
  translation: string;
  source: string;
}

export interface WatcherProfile {
  name: string;
  /** One simple sentence about this Watcher for young players. */
  kidLine: string;
  epithet: string;
  /** Where the Watcher stands relative to your world. */
  dimension: string;
  /** What the Watcher's passing teaches you: the ability you climb with. */
  gift: string;
  story: string[];
  quote: SacredQuote;
  sources: string[];
  emblem: EmblemId;
}

export interface NaradaLines {
  /** Spoken on the creature card when a stage begins. */
  intro: string;
  /** Spoken as each of the stage's locks is solved, in order (the last one is the breakout). */
  locks: string[];
}

export interface StageStory {
  stageIndex: number;
  creature: CreatureProfile;
  watcher: WatcherProfile;
  narada: NaradaLines;
}

export const PROLOGUE = TITLE_TAGLINE;

/**
 * The ending, after all eight shrines (see overworld/GuideScript.ts for the whole script):
 * Ajita sits beneath the flowering Nāga tree and wakes as Maitreya, the kind one.
 */
export const EPILOGUE = {
  badge: EPILOGUE_BADGE,
  title: EPILOGUE_TITLE,
  lines: [
    'aṇor aṇīyān mahato mahīyān: smaller than the smallest, greater than the greatest. (Kaṭha Upaniṣad 1.2.20)',
    'Ajita borrowed the smallest bodies, came home to his own, and grew beyond it. Beneath the Nāga tree he remembered why: to be large, and kind to the small.',
    ...EPILOGUE_SOURCES,
  ],
};

export const STAGE_STORIES: StageStory[] = [
  // ───────────────────────────── 0D ─────────────────────────────
  {
    stageIndex: 0,
    creature: {
      name: 'THE SPARK',
      kidLine: 'I\'m a tiny Spark, smaller than a dot! I can\'t see or move. I can only feel things shaking.',
      subtitle: 'aṇu-ātmā · a point with no size',
      can: [
        'Feel vibration passing through it: its only sense',
        'Pulse in rhythm (SPACE)',
        'Lean toward a cold or a warm tide (A / D)',
      ],
      cannot: [
        'Move: there is nowhere to go',
        'See: there is no room for light',
        'Tell left from right: there is no left',
      ],
      senses: 'Only rhythm. A note passing through it is the whole of its world.',
      emblem: 'spark',
    },
    watcher: {
      name: 'NĀRADA MUNI',
      kidLine: 'Nārada Muni travels to every world playing his veena. When he plays, you feel the music!',
      epithet: 'the sage who travels every world',
      dimension: 'His veena string is a 1D line running straight through you',
      gift: 'Nāda, the first sound: rhythm becomes length',
      story: [
        'Nārada wanders through every world, lowest to highest, singing of Nārāyaṇa on his veena, Mahatī.',
        'To a point, his string is invisible. You only feel it shiver when he plucks it: a standing wave passing through the one place you are.',
        'Catch his rhythm, and the string will pull you out along its length.',
      ],
      quote: {
        original: 'देवदत्तामिमां वीणां स्वरब्रह्मविभूषिताम् । मूर्च्छयित्वा हरिकथां गायमानश्चराम्यहम् ॥',
        transliteration: 'deva-dattām imāṁ vīṇāṁ svara-brahma-vibhūṣitām, mūrcchayitvā hari-kathāṁ gāyamānaś carāmy aham',
        translation:
          'Tuning this veena, given to me by the Lord and adorned with the sound of Brahman, I travel everywhere singing of Hari.',
        source: 'Śrīmad Bhāgavatam, Canto 1, Ch. 6',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 1, Ch. 6 (Nārada and his veena)'],
      emblem: 'veena',
    },
    narada: {
      intro:
        'Nārāyaṇa, Nārāyaṇa! A spark with no size, no road and no eyes. Don’t worry, little one, you still have ears. Listen to my string.',
      locks: [
        'You felt the beat, three times in a row! Now feel which way the tide leans.',
        'Cold on one side, warm on the other. You, a point, have just discovered “sides”.',
        'Hold both notes… there! The point is stretched into a line. Welcome to length!',
      ],
    },
  },

  // ───────────────────────────── 1D ─────────────────────────────
  {
    stageIndex: 1,
    creature: {
      name: 'THE BACTERIUM-WORM',
      kidLine: 'I\'m a little worm on a wire! I can only go forward or back, so I send out a “ping” and listen for the echo.',
      subtitle: 'a glowing swimmer on a single line',
      can: [
        'Swim forward and back (A / D)',
        'Sense by SONAR: it pings and listens for echoes from ahead and behind',
        'Tell how far things are: nearer echoes come back sooner and louder',
      ],
      cannot: [
        'Use eyes: on a line there is no picture to see, only ahead and behind',
        'Hear past a solid thing: in 1D nothing can get around it',
        'Pass anything, or imagine “sideways”',
      ],
      senses: 'Echoes. A wall that appears from nowhere is a mystery; a wall that splits in two is a miracle.',
      emblem: 'bacterium',
    },
    watcher: {
      name: 'ANANTA ŚEṢA',
      kidLine: 'Ananta is a giant serpent with no end! Your whole wire is just one tiny part of His body.',
      epithet: 'the endless serpent',
      dimension: 'He coils through the 2D plane your line lies in',
      gift: 'Bending: when the endless line moves, your world curves into a plane',
      story: [
        'Ananta means “without end”. On His thousand hoods He holds whole worlds, one of them resting there like a single mustard seed.',
        'Your entire world, the straight line you swim on, is one thin strand of His body. To you it is straight and still. From the plane above, it is a coil in motion.',
        'The disks and rings sliding across your line are His coils passing through. When He stirs, your line will bend, and you will be thrown into width.',
      ],
      quote: {
        original:
          'यस्येदं क्षितिमण्डलं भगवतोऽनन्तमूर्तेः सहस्रशिरस एकस्मिन्नेव शीर्षणि ध्रियमाणं सिद्धार्थ इव लक्ष्यते',
        transliteration:
          'yasyedaṁ kṣiti-maṇḍalaṁ bhagavato ’nanta-mūrteḥ sahasra-śirasa ekasminn eva śīrṣaṇi dhriyamāṇaṁ siddhārtha iva lakṣyate',
        translation: 'This whole world, held on just one of the thousand heads of the endless Lord, looks like a single mustard seed.',
        source: 'Śrīmad Bhāgavatam, Canto 5, Ch. 25',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 5, Ch. 25 (the glories of Ananta)'],
      emblem: 'hoods',
    },
    narada: {
      intro:
        'A worm that only knows “ahead” and “behind”! I have met kings like that. Little one, your road is longer, and far more alive, than you think.',
      locks: [
        'A wall appeared and vanished? It was never a wall, only a slice of something round passing through.',
        'You slipped inside the ring! It was hollow all along; you just couldn’t see around it.',
        'Feel that? The line is bending. Ananta has stirred, and your world just grew a second direction!',
      ],
    },
  },

  // ───────────────────────────── 2D ─────────────────────────────
  {
    stageIndex: 2,
    creature: {
      name: 'THE PLANARIAN FLATWORM',
      kidLine: 'I\'m a flat paper friend with ONE eye! I can go anywhere on my paper, but I can never look up.',
      subtitle: 'length and width, but no height',
      can: [
        'Slither in four directions (WASD)',
        'See with ONE EYE: its whole picture is a single line of colour',
        'Guess distance only by how dim things look',
      ],
      cannot: [
        'Look “up”: the word means nothing to it',
        'See true depth: one eye gives no depth, only dimming',
        'Step over a line, or see the shape of anything, only where it cuts the flat world',
      ],
      senses: 'One line of colour. A circle that swells from nothing and shrinks away is the strangest thing it can imagine.',
      emblem: 'flatworm',
    },
    watcher: {
      name: 'VĀMANA · TRIVIKRAMA',
      kidLine: 'Vāmana was a small boy who grew so big that He crossed the whole world in just two steps!',
      epithet: 'the dwarf who took three strides',
      dimension: 'His steps come down onto your world from the 3rd dimension',
      gift: 'The stride: two places joined over a wall, through height',
      story: [
        'A small brahmin boy, Vāmana, asked King Bali for just three steps of land. Once it was given, He grew until a single stride covered the earth and the next covered the heavens.',
        'To a flatworm, His foot is a circle that appears out of nowhere. Two footprints far apart are one stride, joined through a direction it cannot see.',
        'Watch the drop of water at His toe. You will meet it again, much higher up.',
      ],
      quote: {
        original:
          'क्षितिं पदैकेन बलेर्विचक्रमे नभः शरीरेण दिशश्च बाहुभिः । पदं द्वितीयं क्रमतस्त्रिविष्टपं न वै तृतीयाय तदीयमण्वपि ॥',
        transliteration:
          'kṣitiṁ padaikena baler vicakrame nabhaḥ śarīreṇa diśaś ca bāhubhiḥ, padaṁ dvitīyaṁ kramatas triviṣṭapaṁ na vai tṛtīyāya tadīyam aṇv api',
        translation:
          'With one step He covered Bali’s earth; with His body, the sky; with His arms, the directions. His second step took the heavens, and for the third not even a speck was left.',
        source: 'Śrīmad Bhāgavatam, Canto 8, Ch. 20',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 8, Ch. 18–21 (Vāmana and King Bali)'],
      emblem: 'footprints',
    },
    narada: {
      intro:
        'A flat little worm in a flat little world, with an eye like a ruler. Watch the circles, child. Circles are never just circles.',
      locks: [
        'A ball, a block and a hat, and you knew each one from its slice alone! That is how every flat creature meets our world.',
        'The two islands became one bridge! Something round and upright slid through your floor; you only ever met its slices.',
        'One toy, many shadows! A shadow is what a higher thing looks like when it is pressed flat.',
        'Light runs in straight lines, even in Flatland, until a mirror sends it somewhere new. Three mirrors, one sunbeam, one shining crystal!',
        'The key left a vault with no door! One stride, two footprints, joined through height. And now He has lent you a little of His stride…',
        'Four drops of Gangā, gathered from four prisons no flat creature could open. Hop, little worm, hop!',
        'A bridge of boxes across the ink! Each one sank so the next could go further. That is how every bridge in every world is built.',
        'Backwards became forwards, not by turning but by flipping through the third direction. Remember this; you will need it again, one dimension up.',
        'Three footprints at once: the three worlds in three strides! Now you know why He needed only three steps.',
        'His foot is rising, and you are rising with it. Height, little worm! Height!',
      ],
    },
  },

  // ───────────────────────────── 3D ─────────────────────────────
  {
    stageIndex: 3,
    creature: {
      name: 'AJITA · YOUR OWN BODY',
      kidLine: 'I\'m back in my own body, a person with TWO eyes! I can walk around, look down at the paper world, and see how far away things are.',
      subtitle: 'length, width and height',
      can: [
        'Walk, run and look around (WASD, drag the mouse)',
        'See with TWO EYES: two slightly different pictures that the brain fuses into depth',
        'Reach down into Flatland like a god (SPACE)',
      ],
      cannot: [
        'See inside a closed box',
        'Leave a room sealed on all six sides',
        'Turn a left glove into a right glove without breaking it',
      ],
      senses: 'A picture with depth. Something that grows, shrinks and changes shape for no reason looks like magic.',
      emblem: 'human',
    },
    watcher: {
      name: 'HANUMĀN',
      kidLine: 'Hanumān can become as tiny as a fly or as big as a mountain, and He can leap across the ocean!',
      epithet: 'son of Vāyu, holder of the eight siddhis',
      dimension: 'He moves along W, the 4th direction you cannot point to',
      gift: 'Aṇimā and mahimā (becoming tiny or vast), which, seen from 3D, is simply stepping along W',
      story: [
        'Hanumān became as small as a cat to slip unseen into Laṅkā, and as vast as a mountain to leap the ocean carrying Rāma’s ring.',
        'To a human, that is changing size and shape. To a four-dimensional being it is just a walk: a 4D form passing through your world swells and shrinks, exactly as the sphere did for the flatworm.',
        'Six walls can hold you. They cannot hold Him. Follow His leap.',
      ],
      quote: {
        original: 'सूक्ष्म रूप धरि सियहिं दिखावा । बिकट रूप धरि लंक जरावा ॥',
        transliteration: 'sūkṣma rūpa dhari siyahiṁ dikhāvā, bikaṭa rūpa dhari laṅka jarāvā',
        translation: 'Taking a tiny form, He appeared before Sītā; taking a fearsome, vast form, He burned Laṅkā.',
        source: 'Hanumān Chālīsā (Tulsīdās)',
      },
      sources: ['Hanumān Chālīsā (Tulsīdās)', 'Vālmīki Rāmāyaṇa, Sundara Kāṇḍa (the leap and the entry into Laṅkā)'],
      emblem: 'gada',
    },
    narada: {
      intro:
        'Ah, a human! Tall enough to look down on a worm, small enough to be stuck in a box. Look up, friend. Someone is watching, and He is smiling.',
      locks: [
        'You lifted the ring out of Flatland like a god. Now you know how the worm felt.',
        'One block, three shadows! From each side it shows a different face. A 3D thing is always more than what one side shows.',
        'Tiny as a mouse, tall as a tower, just like Hanumān slipping into Laṅkā! To a flatworm you would look like a circle that grows and shrinks.',
        'Only from one place does the jumble become a lotus. Your two eyes found the one view that makes it whole. Nārāyaṇa!',
        'Six bells, one tune, and every bell rang at its turn! Sound came before shape, remember? The whole temple was listening.',
        'Left became right without breaking! You turned it through a direction you cannot even point to.',
        'In through the glass and out again, and not one seal broken! Along W, the walls were never in the way.',
        'Sūrya’s light, passed from mirror to mirror all the way to the lotus. That is how a gift travels: hand to hand.',
        'Jai Hanumān! One leap along W, and six walls mean nothing.',
      ],
    },
  },

  // ───────────────────────────── 4D ─────────────────────────────
  {
    stageIndex: 4,
    creature: {
      name: 'THE FOUR-DIMENSIONAL BEING',
      kidLine: 'I can see inside every box at once, and slide into a brand-new direction called W!',
      subtitle: 'length, width, height, and W',
      can: [
        'Slide along W (Q / E): the colour shifts cyan ↔ magenta',
        'See with eyes whose picture is a whole 3D volume: every inside of every box at once',
        'Walk around the walls that trap humans',
      ],
      cannot: [
        'Be in two moments at once',
        'Stand in two W-slices at the same time',
        'Step off the single thread of “now”',
      ],
      senses: 'Whole volumes, insides included. Yet it still lives one moment after another.',
      emblem: 'hyperbeing',
    },
    watcher: {
      name: 'ŚRĪ KṚṢṆA',
      kidLine: 'Kṛṣṇa can be in many places at once! He showed Arjuna His giant form, with countless faces and arms, shining like a thousand suns.',
      epithet: 'present in many places at once',
      dimension: 'Not limited to one place or one moment: a 5th direction',
      gift: 'Expansion: being in several places at the same moment',
      story: [
        'Nārada once visited Dvārakā, curious how Kṛṣṇa could live with 16,108 queens. He walked from palace to palace, and found Kṛṣṇa in every one at the same moment, doing something different in each.',
        'One being, many places, one “now”. That is beyond four dimensions. It needs a fifth: a direction for the self to branch along.',
        'Three plates in three W-slices must be pressed at once. You cannot do it alone, unless you learn to be more than one.',
      ],
      quote: {
        original: 'विष्टभ्याहमिदं कृत्स्नमेकांशेन स्थितो जगत् ॥',
        transliteration: 'viṣṭabhyāham idaṁ kṛtsnam ekāṁśena sthito jagat',
        translation: 'I stand, holding up this entire universe with a single fraction of Myself.',
        source: 'Bhagavad Gītā 10.42',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 10, Ch. 69 (Nārada visits Dvārakā)', 'Bhagavad Gītā 10.42'],
      emblem: 'flute',
    },
    narada: {
      intro:
        'Now you can see inside every box in creation, and still you are stuck in one “now”. I know Someone who isn’t. I have seen Him in sixteen thousand places at once!',
      locks: [
        'You carried the core across shifting slices. Floors vanished, walls appeared, and you kept walking.',
        'Sealed in every W-slice at once! Even a four-dimensional thief could not slip out of that.',
        'Three of you, at once, on three plates! Now you understand what I saw in Dvārakā. Nārāyaṇa!',
      ],
    },
  },

  // ─────────────────────────── 5D–6D ───────────────────────────
  {
    stageIndex: 5,
    creature: {
      name: 'THE TIME-WEAVER',
      kidLine: 'I can see all the ways my life could go, like the branches of a tree!',
      subtitle: 'a self that branches like a tree',
      can: [
        'Move along time (A / D)',
        'Fork and switch between branches of its life (W / S, SPACE)',
        'Fold phase space to jump sideways between branches (Q / E)',
      ],
      cannot: [
        'Escape its seed: every branch begins at the same origin',
        'Mend a flaw that was there from the very start',
        'Reach a branch grown from a different beginning, yet',
      ],
      senses: 'All of its possible lives at once, spread out like the branches of a tree.',
      emblem: 'timeweave',
    },
    watcher: {
      name: 'BRAHMĀ',
      kidLine: 'Brahmā was born on a lotus flower. He has four faces, so He can look in every direction at once!',
      epithet: 'the creator, born on the lotus',
      dimension: 'Beyond your time: one day of His lasts a thousand ages',
      gift: 'Folding time: an instant in one world can be ages in another',
      story: [
        'Brahmā was born on a lotus that grew from Viṣṇu’s navel. His four faces look in four directions at once.',
        'King Kakudmi took his daughter Revatī to Brahmā’s world to ask Him to choose her husband. They waited only a little while, as a song was ending, but when they returned to Earth, ages had passed and everyone they knew was long gone.',
        'Time is not one road. It can be folded, and a thread from another dawn can be woven in.',
      ],
      quote: {
        original: 'सहस्रयुगपर्यन्तमहर्यद्ब्रह्मणो विदुः । रात्रिं युगसहस्रान्तां तेऽहोरात्रविदो जनाः ॥',
        transliteration:
          'sahasra-yuga-paryantam ahar yad brahmaṇo viduḥ, rātriṁ yuga-sahasrāntāṁ te ’ho-rātra-vido janāḥ',
        translation:
          'Those who know that a day of Brahmā lasts a thousand ages, and his night another thousand, truly know what day and night are.',
        source: 'Bhagavad Gītā 8.17',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 9, Ch. 3 (Kakudmi and Revatī)', 'Bhagavad Gītā 8.17'],
      emblem: 'lotus',
    },
    narada: {
      intro:
        'A creature that sees all its possible lives at once! Careful, it is easy to get lost in a tree. Ask King Kakudmi: he stepped out for a song and missed a whole age.',
      locks: [
        'Your timelines are braided, each branch now helping the other.',
        'You stepped sideways between branches instead of walking the long way round. Brahmā’s world works like that.',
        'A thread from an entirely different dawn, woven into yours! You are no longer only what your seed allowed.',
      ],
    },
  },

  // ─────────────────────────── 7D–9D ───────────────────────────
  {
    stageIndex: 6,
    creature: {
      name: 'THE LAW-WALKER',
      kidLine: 'In my world I can change the rules: make things light or heavy, and bend space like a hammock!',
      subtitle: 'it travels across laws, not places',
      can: [
        'Change the strength of gravity, G (Q / E)',
        'Bend space itself: curvature κ (Z / C)',
        'Fold two far-apart worlds together (hold SPACE)',
      ],
      cannot: [
        'Reach the far shore by walking: it is infinitely far',
        'Break a law, only choose a different one',
        'Be in two worlds at once, until the fold',
      ],
      senses: 'Distance, weight and shape feel like dials, not facts.',
      emblem: 'lawgrid',
    },
    watcher: {
      name: 'GAṄGĀ · with ŚIVA',
      kidLine: 'Gaṅgā is a river that fell from the sky. Śiva caught her in His hair so she could flow gently down to Earth.',
      epithet: 'Tripathagā, she who flows on three paths',
      dimension: 'Above all three worlds: one river through heaven, earth and the underworld at once',
      gift: 'Laghimā (lightness) and the fold: three worlds touched by one river',
      story: [
        'Gaṅgā entered our universe through the tiny opening that Trivikrama’s toe made in its shell: the drop you saw in Flatland.',
        'When King Bhagīratha prayed for her to come down to Earth, her fall would have shattered the ground. So Śiva caught her in His matted hair, and she wound through its coils until she could flow down gently.',
        'Lighten her fall, let His coils bend her path, then fold the worlds so one river touches all three.',
      ],
      quote: {
        original: 'जटाटवीगलज्जलप्रवाहपावितस्थले',
        transliteration: 'jaṭāṭavī-galaj-jala-pravāha-pāvita-sthale',
        translation: 'Where the ground is made holy by the stream pouring down from the forest of His matted hair…',
        source: 'Śiva Tāṇḍava Stotram, verse 1',
      },
      sources: [
        'Śrīmad Bhāgavatam, Canto 5, Ch. 17 (Gaṅgā enters the universe)',
        'Vālmīki Rāmāyaṇa, Bāla Kāṇḍa (Bhagīratha and the descent of Gaṅgā)',
        'Śiva Tāṇḍava Stotram, verse 1',
      ],
      emblem: 'river',
    },
    narada: {
      intro:
        'Here the roads are made of law itself. Gravity is a dial, distance is a dial, and somewhere above, a river is falling from beyond the universe. Mind your head!',
      locks: [
        'Gravity turned as light as Hanumān’s leap: laghimā! The bridge floats, and her fall is softened.',
        'Bent along Śiva’s coils, the path arrives gently. No shattering today!',
        'Three worlds folded into one place, and one river flows through all of them. Tripathagā!',
      ],
    },
  },

  // ─────────────────────────── 10D–11D ──────────────────────────
  {
    stageIndex: 7,
    creature: {
      name: 'THE VISITOR',
      kidLine: 'I\'ve seen every world from above. Now I send my light down to help the little sparks still climbing!',
      subtitle: 'a spark that has seen every world from above',
      can: [
        'Tune the hidden, curled-up dimensions (A / D, Q / E)',
        'Reach down into every lower world at once',
        'Send its own light down to the sparks still climbing (SPACE)',
      ],
      cannot: [
        'Find an “outside”: there is no further up',
        'Hold on forever: universes breathe in and out',
        'Remember everything, yet',
      ],
      senses: 'Whole universes, floating like bubbles.',
      emblem: 'lamp',
    },
    watcher: {
      name: 'ŚRĪ VIṢṆU',
      kidLine: 'Viṣṇu is so vast that whole universes float out of Him like bubbles each time He breathes!',
      epithet: 'Garbhodakaśāyī and Mahā-Viṣṇu, resting on Ananta',
      dimension: 'Beyond all eleven: every universe comes from Him',
      gift: 'The return: the Greatest is found inside the smallest',
      story: [
        'Inside each universe, Garbhodakaśāyī Viṣṇu rests on the waters. A lotus grows from His navel, and on it Brahmā is born to shape that world.',
        'Beyond all universes, Mahā-Viṣṇu lies in the Causal Ocean. With each breath out, universes float from His pores like bubbles; with each breath in, they return. Countless Brahmās live for just one of His breaths.',
        'He rests on Ananta, and the thread you swam along as a blind little worm was one strand of that endless coil.',
      ],
      quote: {
        original:
          'यस्यैकनिश्वसितकालमथावलम्ब्य जीवन्ति लोमविलजा जगदण्डनाथाः । विष्णुर्महान् स इह यस्य कलाविशेषो गोविन्दमादिपुरुषं तमहं भजामि ॥',
        transliteration:
          'yasyaika-niśvasita-kālam athāvalambya jīvanti loma-vilajā jagad-aṇḍa-nāthāḥ, viṣṇur mahān sa iha yasya kalā-viśeṣo govindam ādi-puruṣaṁ tam ahaṁ bhajāmi',
        translation:
          'The lords of the universes, born from the pores of His skin, live only for the span of one of His breaths. That great Viṣṇu is a portion of Govinda, the original Person, whom I worship.',
        source: 'Brahma Saṁhitā 5.48',
      },
      sources: [
        'Brahma Saṁhitā 5.48',
        'Śrīmad Bhāgavatam, Canto 1, Ch. 3 (the Puruṣa forms and the lotus from the navel)',
        'Kaṭha Upaniṣad 1.2.20',
      ],
      emblem: 'conch',
    },
    narada: {
      intro:
        'You made it. Look down: every world you crawled through is a bubble on His breath. And look beneath Him. Does that coil look familiar? Nārāyaṇa, Nārāyaṇa!',
      locks: [
        'The petals are tuned and the lotus opens. Every universe needs a lotus, and a creator upon it.',
        'Your light went down to every spark still climbing. What you were given, you have given.',
        'Smaller than the smallest, greater than the greatest. Go back to the beginning, little spark. This time you know who is inside.',
      ],
    },
  },
];

export function getStageStory(stageIndex: number): StageStory {
  return STAGE_STORIES[Math.max(0, Math.min(STAGE_STORIES.length - 1, stageIndex))];
}
