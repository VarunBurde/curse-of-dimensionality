import { formFor } from './Form';
import { beingForm } from './BeingForms';
import { humanForm } from './HumanForms';
/**
 * "The Spark that Forgot": the story layer.
 *
 * You are Ajita ("the unconquered"), a spark smaller than a point who has forgotten who is
 * inside it. To remember, it climbs every dimension: it borrows the smallest bodies (0D–2D),
 * comes home to a human body (3D), and then stays human while each higher dimension gives it a
 * new power over the world: a fourth direction, time, choice, possibility, matter, law, the
 * hidden curled dimensions, and finally whole universes (4D–11D). Then it goes home to 0D.
 * In every world a divine WATCHER from one dimension higher looks down and gives a gift.
 * Nārada Muni, who travels every world with his veena, narrates and answers questions (G).
 *
 * Ground rules: the deities are only ever Watchers and helpers. The player never plays as,
 * traps, defeats or controls a deity. Humour comes only from Nārada (as in the traditional
 * tellings). Every quote carries its source. The ending is Vaishnava: He was within you.
 */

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
  | 'hourglass'
  | 'atom'
  | 'bubbles'
  // watchers
  | 'veena'
  | 'hoods'
  | 'footprints'
  | 'gada'
  | 'flute'
  | 'lotus'
  | 'river'
  | 'damaru'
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

export const HERO_NAME = 'AJITA';

export const PROLOGUE =
  'A spark smaller than a point hears a song. To remember who is hidden inside it, it must climb every dimension: a point, a line, a page, a human body, and beyond, all the way to the ocean of universes.';

/** The ending, after 11D: the spark is back at 0D, and knows who was inside it all along. */
export const EPILOGUE = {
  badge: 'THE SPARK REMEMBERS',
  title: 'HE WAS WITHIN YOU',
  lines: [
    'aṇor aṇīyān mahato mahīyān: smaller than the smallest, greater than the greatest. (Kaṭha Upaniṣad 1.2.20)',
    'You were a point, a line, a page, a person, and then a person who could hold time, choice, matter, law and whole universes. At the very top, you found the One who rests beneath all the worlds, and He was the same One who was inside you at the very bottom.',
    'Sources: Kaṭha Upaniṣad 1.2.20; Brahma Saṁhitā 5.48; Śrīmad Bhāgavatam.',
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
        'No forward, no back, no left, no right: a point is all “here”. And yet your note rose three times. A point cannot go anywhere, but it can change inside: that is all 0D is. Now feel which way the tide leans.',
        'Cold on one side, warm on the other. You, a point, have just discovered “sides”.',
        'You kept the rhythm! A point has no size at all, yet it knows “before” and “after”. And that last one, clap · clap-clap · pause · clap… I didn’t make it up. It came from far, far away. I wonder who sent it.',
        'Perfectly in tune! When two notes are nearly the same they wobble; when they are exactly the same, the wobble disappears. Musicians tune their instruments this very way.',
        'Stillness! Two waves, exactly opposite, cancel each other out. Noise-cancelling headphones do just this.',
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
        'A square, a circle and a triangle, and you never saw any of them! Only their slices, growing and shrinking. Clever worm.',
        'Through three doors you could not see, by echoes alone! Bats and dolphins find their way exactly like that.',
        'Round and back again! Your line was never straight: it is Ananta’s coil, biting its own tail. A circle is still only one direction, if you’re a worm.',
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
        'You counted his sides without ever seeing his shape! That is how every Flatlander knows another: by how the light falls along a line.',
        'The key left a vault with no door! One stride, two footprints, joined through height. And now He has lent you a little of His stride…',
        'Four drops of Gangā, gathered from four prisons no flat creature could open. Hop, little worm, hop!',
        'The same thread, and the circle held the most. Queen Dido knew it when she laid her ox-hide thread round Carthage.',
        'Backwards became forwards, not by turning but by flipping through the third direction. Remember this; you will need it again, one dimension up.',
        'Front and back were one side all along! Go round once and you are upside down; go round twice and you are home. A strange page… and a strange world can be glued the same way.',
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
        'Tiny, you weighed almost nothing; giant, you weighed more than you could carry. Galileo saw it too: that is why an ant lifts its own weight many times over and an elephant needs legs like pillars.',
        'Left became right without breaking! You turned it through a direction you cannot even point to.',
        'In through the glass and out again, and not one seal broken! Along W, the walls were never in the way.',
        'Five, and only five! Triangles three, four or five at a corner, squares three, pentagons three. Euclid proved it, and Plato thought the whole world was built from them.',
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
      epithet: 'who is Time itself, present in many places at once',
      dimension: 'Not held by one moment: He sees time as a 5th direction',
      gift: 'Many moments at once: a copy of you from another moment',
      story: [
        'Nārada once visited Dvārakā, curious how Kṛṣṇa could live with 16,108 queens. He walked from palace to palace, and found Kṛṣṇa in every one at the same moment, doing something different in each.',
        'In the Gītā He tells Arjuna, “I am Time” (kālo ’smi, 11.32), and shows him past and future all at once. To Kṛṣṇa, every moment is open, the way every inside of a box is open to you now.',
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
        'You took the key out of a locked chest without touching the lid! To a 4D being, every closed box is as open as a square drawn on paper.',
        'Not one thread cut, and the knot is a plain loop! In four dimensions every knot falls open. Sailors would be very confused.',
        'Three shadows, one tesseract! A 4D shape casts 3D shadows the way your toys cast flat ones in Flatland. Turn it, and the shadow changes.',
        'Three of you, at once, on three plates, each a copy of you from a different moment! Now you understand what I saw in Dvārakā. Next stop: time itself. Nārāyaṇa!',
      ],
    },
  },

  // ───────────────────────────── 5D ─────────────────────────────
  {
    stageIndex: 5,
    creature: {
      name: 'AJITA · WHO CAN WALK IN TIME',
      kidLine: 'I\'m still me, a human! But now time is like a road: I can walk things backwards to yesterday, or forwards to tomorrow.',
      subtitle: 'a human for whom time is a direction',
      can: [
        'Rewind one thing back to how it was (hold Q)',
        'Fast-forward one thing to how it will be (hold E)',
        'Leave a Time Echo: the you of a few moments ago walks again beside you (T)',
      ],
      cannot: [
        'Change what is in another branch of the future',
        'Undo a choice: rewinding a pot doesn’t un-choose dropping it',
        'See the other ways things could have gone (that is 6D)',
      ],
      senses: 'Every object carries its past behind it and its future ahead of it, like a long ribbon.',
      emblem: 'hourglass',
    },
    watcher: {
      name: 'BRAHMĀ',
      kidLine: 'Brahmā was born on a lotus flower. For Him, a single day lasts a thousand ages!',
      epithet: 'the creator, for whom a day is a thousand ages',
      dimension: 'Beyond your time: He sees it all laid out, like a road seen from a hill',
      gift: 'Kāla’s touch: time as a road you can walk back and forth',
      story: [
        'King Kakudmi took his daughter Revatī up to Brahmā’s world to ask Him to choose her husband. Brahmā was listening to music, so they waited politely until the song ended.',
        'Brahmā laughed kindly: “While you waited, ages have passed on Earth. Everyone you knew is long gone.” A few minutes for them was a huge stretch of time below.',
        'From high enough, time is not a river that carries you. It is a road you can look along, both ways.',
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
        'Look at you: a human again, in your own two feet! But time is different here. Yesterday is just behind you, like the road you walked. Try walking back.',
      locks: [
        'The pot is whole again! You didn’t glue it. You moved it back along time, to a moment when it wasn’t broken yet.',
        'The bridge came back plank by plank, exactly the way it fell, only backwards. Time has a direction, and you just walked it the other way.',
        'A seed, a sapling, a tree: the same thing at different times. You only chose which moment to show!',
        'Two of you at once! The one standing on the plate is you from a minute ago, still walking her old minute. Kṛṣṇa was in every palace; you managed two plates. Not bad.',
        'There she is! You didn’t guess where she went: you looked back along time and followed her footsteps, one moment after another.',
        'You couldn’t speak to her across all those years, but a bell can ring across time. Tārā heard it, on the night you left, and smiled.',
        'Look how the road splits ahead… Time is not one road after all. It branches, every time someone chooses.',
      ],
    },
  },

  // ───────────────────────────── 6D ─────────────────────────────
  {
    stageIndex: 6,
    creature: {
      name: 'AJITA · WHO SEES EVERY BRANCH',
      kidLine: 'Every time I choose, the world splits like a tree branch. I can step sideways into the world where I chose the other way!',
      subtitle: 'a human who can step between possible worlds',
      can: [
        'See the other branches of the world (the ghostly ones beside you)',
        'Step sideways into the next branch (Q / E)',
        'Carry what you hold from one branch into another',
      ],
      cannot: [
        'Jump to a far-away branch in one step: you walk branch by branch',
        'Reach a world that grew from a different beginning',
        'Change the laws of nature: every branch has the same rules',
      ],
      senses: 'A crowd of almost-the-same worlds, side by side, each one a different choice.',
      emblem: 'timeweave',
    },
    watcher: {
      name: 'BRAHMĀ · WHO SAW TWO WORLDS',
      kidLine: 'Brahmā has four faces, looking four ways at once. Once, He saw two whole worlds side by side, and both were real!',
      epithet: 'the four-faced one, who looks every way at once',
      dimension: 'He sees the branches from above, the way you see two paths from a hilltop',
      gift: 'The branch-step: walking sideways between possible worlds',
      story: [
        'Brahmā once hid all of Kṛṣṇa’s cowherd friends and their calves in a cave, to see what Kṛṣṇa would do.',
        'Kṛṣṇa simply became every boy and every calf, exactly the same, and life in the village went on as if nothing had happened. A year later Brahmā came back and saw two whole sets of friends: the ones in His cave, and the ones playing with Kṛṣṇa. Both were real.',
        'Two versions of the same world, side by side. That is what a sixth-dimensional view looks like.',
      ],
      quote: {
        original:
          'यावद्वत्सपवत्सकाल्पकवपुर्यावत्कराङ्घ्र्यादिकं यावद्यष्टिविषाणवेणुदलशिग्यावद्विभूषाम्बरम् । यावच्छीलगुणाभिधाकृतिवयो यावद्विहारादिकं सर्वं विष्णुमयं गिरोऽङ्गवदजः सर्वस्वरूपो बभौ ॥',
        transliteration:
          'yāvad vatsapa-vatsakālpaka-vapur yāvat karāṅghry-ādikaṁ yāvad yaṣṭi-viṣāṇa-veṇu-dala-śig yāvad vibhūṣāmbaram, yāvac chīla-guṇābhidhākṛti-vayo yāvad vihārādikaṁ sarvaṁ viṣṇu-mayaṁ giro ’ṅga-vad ajaḥ sarva-svarūpo babhau',
        translation:
          'Exactly as many calves and cowherd boys, with the same small bodies, hands and feet, the same sticks, horns and flutes, the same clothes, habits, names, ages and games: the Unborn Lord became all of it.',
        source: 'Śrīmad Bhāgavatam 10.13.19',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 10, Ch. 13–14 (Brahmā and the hidden calves)'],
      emblem: 'lotus',
    },
    narada: {
      intro:
        'Every choice you make, the world makes a copy and lets the copy choose the other way. Most people only ever see their own branch. You, my friend, are about to see the whole tree.',
      locks: [
        'You fed the calf AND opened the gate! Not by cheating: in one branch you chose one, in the other you chose the other. Both happened.',
        'Three keys from three worlds! Each world was missing something the others had. You stitched them together.',
        'Lamps saved in one branch, garlands in the other, and both together on one shrine! Every choice you didn’t make is still growing somewhere.',
        'Three half-built bridges, and you crossed on all of them at once. That is how a sixth-dimensional traveller crosses a river.',
        'Two tiny choices, and four very different worlds! A breeze here, a closed window there… Small choices grow into big differences.',
        'Brahmā folds the whole tree like a cloth… every branch touches every other. Hold on!',
      ],
    },
  },

  // ───────────────────────────── 7D ─────────────────────────────
  {
    stageIndex: 7,
    creature: {
      name: 'AJITA · WHO FOLDS POSSIBILITY',
      kidLine: 'I can fold the map of every possible world, so far-away worlds touch, and step straight into the one I want!',
      subtitle: 'a human who can fold the plane of possible worlds',
      can: [
        'Choose any world that could have grown from the same beginning (Q / E rain, Z / C cold)',
        'Fold to it in one step, without walking the long way through time (SPACE)',
        'Bring things from one possible world to another',
      ],
      cannot: [
        'Reach a world that began differently (with a different Big Bang)',
        'Change the rules: every world here obeys the same laws',
        'Stay in two worlds at once',
      ],
      senses: 'A great map of worlds: drier, wetter, warmer, colder, all from the same first moment.',
      emblem: 'river',
    },
    watcher: {
      name: 'GAṄGĀ · TRIPATHAGĀ',
      kidLine: 'Gaṅgā is a river so holy that she flows through three worlds at once: heaven, our Earth, and the world below!',
      epithet: 'she who flows on three paths at once',
      dimension: 'One river touching three worlds at once: she is what a fold looks like',
      gift: 'The fold: far-apart worlds made to touch',
      story: [
        'When Trivikrama’s great toe touched the shell of the universe, it made a tiny hole, and Gaṅgā poured in from beyond. (Remember the drop at His toe in Flatland?)',
        'She flows through heaven, through our Earth and through the world below, all at the same time. That is why she is called Tripathagā: she who takes three paths.',
        'Three worlds, one river. Fold the map until far places touch, and you will be standing in her water.',
      ],
      quote: {
        original: 'पवनः पवतामस्मि रामः शस्त्रभृतामहम् । झषाणां मकरश्चास्मि स्रोतसामस्मि जाह्नवी ॥',
        transliteration: 'pavanaḥ pavatām asmi rāmaḥ śastra-bhṛtām aham, jhaṣāṇāṁ makaraś cāsmi srotasām asmi jāhnavī',
        translation:
          'Of all that purifies I am the wind, of warriors I am Rāma, of sea creatures I am the makara, and of flowing rivers I am the Gaṅgā.',
        source: 'Bhagavad Gītā 10.31',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 5, Ch. 17 (Gaṅgā enters the universe)', 'Bhagavad Gītā 10.31'],
      emblem: 'river',
    },
    narada: {
      intro:
        'Walking from branch to branch is slow, like visiting every house in a city to find one friend. Fold the city instead! Gaṅgā has been doing it since the beginning of time.',
      locks: [
        'You didn’t dig a riverbed or wait a thousand years. You folded over to the world where the rain never came, and walked across.',
        'A world with an ice age, folded right under your feet! The lake froze, and the island was yours.',
        'Three seeds from three worlds that never met, until you folded them together. Gaṅgā would be proud.',
        'A sand dune from one world, an ice bridge from another, and you climbed them both. Gaṅgā flows through worlds; so, now, do you.',
        'Sunshine and rain together, and there it is: a bridge of colours! Even a rainbow needs exactly the right world.',
        'Every world here began from the same first moment. But what if the beginning had been different? Hold on to your matter…',
      ],
    },
  },

  // ───────────────────────────── 8D ─────────────────────────────
  {
    stageIndex: 8,
    creature: {
      name: 'AJITA · WHO MAKES AND UNMAKES',
      kidLine: 'I can turn energy into matter, like making a stone out of light, and turn matter back into energy again!',
      subtitle: 'a human at the beginning of universes',
      can: [
        'Create matter out of energy (Q): a stone, a star’s first spark',
        'Destroy matter back into energy (E), and use that energy again',
        'Choose how much matter a new universe begins with',
      ],
      cannot: [
        'Make something from nothing: every stone costs energy',
        'Change the laws of nature (that is 9D)',
        'Make a universe with too little matter shine, or with too much survive',
      ],
      senses: 'Every universe that could ever begin, each a different seed, waiting to be planted.',
      emblem: 'atom',
    },
    watcher: {
      name: 'ŚIVA NAṬARĀJA',
      kidLine: 'Śiva is the king of dancers! In one hand His drum makes new worlds begin; in another, His fire clears old ones away.',
      epithet: 'lord of the dance of making and unmaking',
      dimension: 'Above every beginning: His dance starts universes and ends them',
      gift: 'Making and unmaking: matter from energy, and energy from matter',
      story: [
        'Śiva Naṭarāja dances inside a ring of fire. In one hand He holds a little drum, the ḍamaru: its beat is the first sound from which worlds begin. In another hand He holds fire, which clears worn-out worlds away so new ones can grow.',
        'Remember the very first stage, when you were a spark that could only feel a sound? Every beginning starts with a beat.',
        'Making and unmaking are one dance. Matter and energy are one thing, wearing two costumes.',
      ],
      quote: {
        original: 'डमड्डमड्डमड्डमन्निनादवड्डमर्वयं चकार चण्डताण्डवं तनोतु नः शिवः शिवम् ॥',
        transliteration: 'ḍamaḍ-ḍamaḍ-ḍamaḍ-ḍaman-ninādavaḍ-ḍamarvayaṁ cakāra caṇḍa-tāṇḍavaṁ tanotu naḥ śivaḥ śivam',
        translation: 'To the drum’s ḍamat ḍamat ḍamat, He danced the mighty tāṇḍava. May Śiva bring us what is good.',
        source: 'Śiva Tāṇḍava Stotram, verse 1',
      },
      sources: ['Śiva Tāṇḍava Stotram, verse 1', 'The Naṭarāja image (Chola bronzes, c. 10th century)'],
      emblem: 'damaru',
    },
    narada: {
      intro:
        'Every universe begins with a measure of matter, like a cook measuring flour. Too little, and nothing rises; too much, and it’s a brick. Shall we bake?',
      locks: [
        'Stones out of light, and light out of stones! You didn’t make anything from nothing: you only changed energy’s costume.',
        'Just the right amount! Too little and the universe stays a thin dark fog; too much and it crushes itself. Yours made stars.',
        'You squeezed matter together until it lit itself. That’s all a star is: matter, pressed so hard it shines.',
        'Not too hot, not too cold: a planet with oceans! Scientists call that the “Goldilocks zone”. Every world with life needs one.',
        'Flash! Matter met its mirror twin, and both turned into pure light. Making and unmaking, in one bright moment.',
        'Every universe here obeyed the same laws. Now… what if the laws themselves could change? Mind your step: gravity is about to become a dial.',
      ],
    },
  },

  // ───────────────────────────── 9D ─────────────────────────────
  {
    stageIndex: 9,
    creature: {
      name: 'AJITA · WHO TURNS THE LAWS',
      kidLine: 'Here the laws of nature are dials! I can make gravity weak and leap like Hanumān, or bend space like a trampoline.',
      subtitle: 'a human who can change the rules of a world',
      can: [
        'Turn gravity down or up (Q / E), and jump (SPACE)',
        'Bend space itself, so far things come near (Z / C)',
        'Feel what each law does to a whole world',
      ],
      cannot: [
        'Break a law: only choose a different one',
        'Keep stars shining if gravity is far too strong or too weak',
        'See the hidden shape that decides every law (that is 10D)',
      ],
      senses: 'Weight, distance and the bending of space, all felt as dials you can turn.',
      emblem: 'lawgrid',
    },
    watcher: {
      name: 'GAṄGĀ · with ŚIVA',
      kidLine: 'Gaṅgā fell from the sky so hard she could have broken the Earth! So Śiva caught her in His long hair and let her flow down gently.',
      epithet: 'the river who fell from heaven, and the one who caught her',
      dimension: 'Above every law: Gaṅgā’s fall and Śiva’s hair decide how hard she lands',
      gift: 'Laghimā (lightness) and the bending of space',
      story: [
        'King Bhagīratha prayed for Gaṅgā to come down from heaven and bring water to his dry land. But her fall would have shattered the Earth.',
        'So Śiva stood beneath her and caught her in His matted hair. She wound around and around through its coils, slowing down, until she could flow gently onto the land.',
        'Lighten her fall, bend her path, and the dry land will turn green.',
      ],
      quote: {
        original: 'जटाटवीगलज्जलप्रवाहपावितस्थले गलेऽवलम्ब्य लम्बितां भुजङ्गतुङ्गमालिकाम् ।',
        transliteration: 'jaṭāṭavī-galaj-jala-pravāha-pāvita-sthale gale ’valambya lambitāṁ bhujaṅga-tuṅga-mālikām',
        translation:
          'Where the ground is made holy by the stream pouring down from the forest of His matted hair, a great serpent hangs around His neck like a garland…',
        source: 'Śiva Tāṇḍava Stotram, verse 1',
      },
      sources: [
        'Vālmīki Rāmāyaṇa, Bāla Kāṇḍa (Bhagīratha and the descent of Gaṅgā)',
        'Śiva Tāṇḍava Stotram, verse 1',
      ],
      emblem: 'river',
    },
    narada: {
      intro:
        'Here the roads are made of law itself. Gravity is a dial, distance is a dial, and somewhere above, a river is falling from beyond the universe. Mind your head!',
      locks: [
        'Light as a feather: laghimā! With gravity weak, every jump becomes a leap. Hanumān would approve.',
        'You didn’t build a bridge. You bent the space between the cliffs until they almost touched. That’s what gravity really is: bent space.',
        'Gaṅgā arrives gently, spiralling down through Śiva’s coils, and the dry land drinks. You chose the laws that let a world live.',
        'You turned up the magnet law and the iron obeyed. Gravity, magnets, light: every pull in nature is a law, and here every law is a dial.',
        'You bent space, and the starlight curved around the planet! Astronomers see exactly this when light passes a heavy galaxy.',
        'The comet is yours. Near a heavy star, time really does run slow: clocks on satellites have to be corrected for it every day. Every choice up here has a price somewhere else.',
        'Every law at once… What decides the laws? Something very, very small, curled up inside every point. Let’s go and look.',
      ],
    },
  },

  // ───────────────────────────── 10D ─────────────────────────────
  {
    stageIndex: 10,
    creature: {
      name: 'AJITA · WHO SEES THE CURLED DIMENSIONS',
      kidLine: 'If I shrink small enough, a rope turns into a tube I can walk around! Tiny dimensions are curled up everywhere.',
      subtitle: 'a human who can shrink down to the hidden dimensions',
      can: [
        'Shrink to the size of an ant, and smaller (Z)',
        'Walk around a curled-up dimension and come back where you began',
        'Tune the curled shape that decides a universe’s laws (Q / E)',
      ],
      cannot: [
        'See the curled dimensions at normal size: they are far too small',
        'Find an “outside” of all universes yet (that is 11D)',
        'Pick laws one by one: they all come from one shape',
      ],
      senses: 'Every point of space is a tiny folded lotus, and its shape is the recipe for a universe.',
      emblem: 'lotus',
    },
    watcher: {
      name: 'GARBHODAKAŚĀYĪ VIṢṆU',
      kidLine: 'Viṣṇu rests on the waters inside the universe. A lotus grows from His navel, and on it Brahmā is born!',
      epithet: 'who rests on the waters within the universe',
      dimension: 'Inside every universe, beneath it all: the lotus of possibilities grows from Him',
      gift: 'The hidden lotus: the curled shape inside every point',
      story: [
        'Inside each universe, Viṣṇu rests on the waters in yogic sleep. From His navel grows a lotus, and on that lotus Brahmā is born to shape the world.',
        'The lotus is a bud before it opens: everything a universe could become is folded up inside it.',
        'Scientists who study string theory say something like it too: tiny dimensions, curled up in every point, whose shape decides what a universe can be.',
      ],
      quote: {
        original: 'यस्याम्भसि शयानस्य योगनिद्रां वितन्वतः । नाभिह्रदाम्बुजादासीद्ब्रह्मा विश्वसृजां पतिः ॥',
        transliteration: 'yasyāmbhasi śayānasya yoga-nidrāṁ vitanvataḥ, nābhi-hradāmbujād āsīd brahmā viśva-sṛjāṁ patiḥ',
        translation:
          'As He lay on the waters in yogic sleep, from the lotus in the lake of His navel came Brahmā, the lord of the world’s makers.',
        source: 'Śrīmad Bhāgavatam 1.3.2',
      },
      sources: ['Śrīmad Bhāgavatam, Canto 1, Ch. 3 (the lotus from the navel)'],
      emblem: 'conch',
    },
    narada: {
      intro:
        'A rope from far away is a line. Ask an ant, and it is a whole round road! Shrink down, friend. The biggest secrets in the universe are very, very small.',
      locks: [
        'You walked around the rope, under the knot, and out the other side! That “around” direction was there all along, just curled up too small to see.',
        'All three curls seen, and the smallest cost the most. To see smaller you need shorter waves, and shorter waves need more energy: that is why the hidden dimensions are still hidden. The lotus opens; its shape is the recipe for every law you met in 9D.',
        'You chose the universe Brahmā will shape. Stars, rivers, worms, flatworms, people… it all begins with a lotus.',
        'Off one edge and back on the other! Two curled dimensions make a donut-shaped world. String theory needs six of them, all curled at once.',
        'Three strings, three patterns, three particles! Some scientists think everything is made of tiny vibrating strings. I always said music came first.',
        'Up the stem, up out of the universe itself! What could be outside everything? Something even greater.',
      ],
    },
  },

  // ───────────────────────────── 11D ─────────────────────────────
  {
    stageIndex: 11,
    creature: {
      name: 'AJITA · ON THE OCEAN OF UNIVERSES',
      kidLine: 'I can see whole universes floating like bubbles! When two of them touch, a brand-new universe begins.',
      subtitle: 'a human standing outside every universe',
      can: [
        'Walk among universes floating like bubbles',
        'Move two sheet-worlds along the 11th dimension until they touch (Q / E)',
        'Send your light down to the sparks still climbing (SPACE)',
      ],
      cannot: [
        'Find an edge to the ocean',
        'Stop the breath: universes rise and return',
        'Stay up here forever: every journey goes home',
      ],
      senses: 'Countless universes, each a bubble of everything, rising and falling with a great slow breath.',
      emblem: 'bubbles',
    },
    watcher: {
      name: 'MAHĀ-VIṢṆU',
      kidLine: 'Mahā-Viṣṇu is so vast that whole universes float out of Him like bubbles each time He breathes!',
      epithet: 'who lies in the Causal Ocean, beyond all universes',
      dimension: 'Beyond all eleven: every universe comes from Him and returns',
      gift: 'The return: the Greatest is found inside the smallest',
      story: [
        'Beyond all universes, Mahā-Viṣṇu lies in the Causal Ocean. With each breath out, universes float from His skin like bubbles; with each breath in, they return.',
        'Countless Brahmās live for just one of His breaths. And He rests on Ananta, the endless serpent you once swam along as a little worm.',
        'The greatest of all is also the smallest of all, hidden inside every spark. Even the one you began as.',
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
      sources: ['Brahma Saṁhitā 5.48', 'Śrīmad Bhāgavatam, Canto 1, Ch. 3 (the Puruṣa forms)', 'Kaṭha Upaniṣad 1.2.20'],
      emblem: 'conch',
    },
    narada: {
      intro:
        'You made it. Look down: every world you crawled through is a bubble on His breath. And look beneath Him. Does that coil look familiar? Nārāyaṇa, Nārāyaṇa!',
      locks: [
        'You walked across on a string, because it was never only a string! Make strings pull hard enough on each other and an eleventh dimension opens up: that was Witten’s great surprise in 1995, and its name is M-theory.',
        'Two worlds touched, and a new universe flashed into being! Some scientists think our own Big Bang began just like that.',
        'Wait… that rhythm. The song that woke the little spark at the very beginning… was YOU, all along, sending your light back down. And who taught it to you? Tārā.',
        'A spark, a worm, a flatworm, a person… you remembered every one of them. The coil you walked on was the same endless Ananta you once swam along as a worm.',
        'A ripe mango, from a universe where time runs fast! Mmm. In Brahmā’s world a song lasts an age; in that bubble, a summer lasts a minute.',
        'Smaller than the smallest, greater than the greatest. Go back to the beginning, little spark. This time you know who is inside.',
      ],
    },
  },
];

export function getStageStory(stageIndex: number): StageStory {
  const story = STAGE_STORIES[Math.max(0, Math.min(STAGE_STORIES.length - 1, stageIndex))];
  // Played as a being of that dimension: you become the being, and Nārada speaks of its puzzles
  const f = formFor(story.stageIndex);
  const b = f === 'being' ? beingForm(story.stageIndex) : humanForm(story.stageIndex);
  if (!b) return story;
  return { ...story, creature: b.creature, narada: { intro: b.intro, locks: b.naradaLocks } };
}
