/**
 * The script of Ajita's journey, spoken by Patra, the leaf-spirit guide.
 *
 * Story: a man wakes on a small island beneath a Nāga tree that has not flowered in an age.
 * He is Ajita ("the unconquered"), and though no one has told him, he is the one who will
 * become Maitreya: the kind one, foretold as the next and last Buddha of this age, who will
 * wake beneath a Nāga tree. Before he can be kind to every small creature, he has to remember
 * what it is like to be small. So he borrows smaller bodies (0D, 1D, 2D), returns to his own
 * (3D), and then grows beyond it (4D → 11D). Every world gives him a power, and every power
 * opens the way to the next shrine.
 *
 * Ground rules (as in characters.ts): the deities stay Watchers and helpers. Ajita is a human
 * throughout; his destiny is only named at the very end.
 */

export const GUIDE_NAME = 'PATRA';
export const HERO_NAME = 'AJITA';

export const TITLE_TAGLINE =
  'A man wakes beneath a tree that has not flowered in an age. A leaf drifts down and begins to talk. Eight gates, eleven dimensions, and one promise nobody told him about.';

/** First time on the island. */
export const PROLOGUE_LINES: string[] = [
  'Oh! You’re awake! Hello, hello! I’m Patra, a leaf of this old Nāga tree. I’ve been waiting for you for a very, very long time.',
  'Do you hear how quiet it is? No birds. No bees. Ever since the tree stopped flowering, the island has been forgetting itself, one colour at a time.',
  'You are Ajita. You’re a human, so you have three directions: length, width and height. And two eyes that see depth. Not bad!',
  'See your shadow, Ajita? Imagine it could swim across a page. Now imagine it cast a shadow of its own, thin as a thread.',
  'The first three gates let you live inside those shadows. Start with the smallest one, a spark that can’t move at all.',
  'Every world will give you powers, more than one, and one of them always opens the way to the next gate. That’s how this island works.',
  'The island is big, bigger than it looks from under this tree. Old memory stones stand all over it. They remember the worlds behind the gates. Come and read them once you’ve walked those worlds.',
  'The first gate is just over there. Follow my light! And press G any time you want to talk to me.',
];

/** Coming back to the island (CONTINUE) part-way through. */
export const WELCOME_BACK = 'Welcome back, Ajita! I kept your place. Follow my light to the next gate.';

/** Patra's words when Ajita returns from each shrine (index = stage just cleared). */
export const RETURN_LINES: string[][] = [
  [
    'A worm swam and its little shadow sang. You were the spark, Ajita. And you brought its song home!',
    'Press SPACE to send out a NĀDA PULSE. See the shimmering ring around the next gate? It’s sealed by silence. Sing to it!',
    'Oh, and careful: those dark wisps are Māra’s doubts. They whisper “you are small, you are nobody”. A pulse melts them, and they leave lotus petals behind.',
    'And there’s a second gift. A point has no size, so nothing can push it. Press B to hum OM and hold still inside it: for a few breaths, no doubt can touch you.',
    'And a third. Before the sound, there was silence. Press U for MAUNA: be so quiet that every doubt near you forgets itself and hangs still.',
  ],
  [
    'A flatworm swam across a page and you followed along on the line. You still have the worm’s ears. Press Q to ECHO.',
    'And you learned something worms know: when there is only “ahead”, you can go very fast. Hold a direction and press SHIFT for a THREAD DASH.',
    'Feel that warmth below your belly? The worm kept warm all alone on its cold line. Press J for TUMMO, the inner fire. Somewhere on this island there’s ice that needs it.',
    'The next gate stands on an island in a pond, and the stepping-stones are hidden. Ping them, and they’ll answer!',
  ],
  [
    'Remember the feet above your page? Look down, Ajita. Those are your feet! Press F to hop.',
    'That ring of hedges is low. One hop, Ajita!',
    'Here’s a flat secret too: fold a page and two far-apart dots touch. Press P for a PAGE FOLD: you’ll step to the next gate you’ve walked, or home to the tree. The island is big. Use it!',
    'And a flat creature can be any shape at all. Press L for KĀMA-RŪPA and become a little bush. The doubts will drift right past you.',
  ],
  [
    'You found the flatworm in your own shadow. Now here’s a thought, Ajita. Is someone up there casting you?',
    'Hanumān’s gifts came with you: Z to go TINY, X to go GIANT, and E for the W-BLINK.',
    'The stone ring ahead has a crack only a mouse could fit through. And those big boulders by the shore… only a giant could move them. I wonder what they hide?',
    'And your body remembers being a point that needed nothing. You won’t get tired any more: ANŪRMIMATTVA. Notice how fast you walk now?',
  ],
  [
    'Three of you, in three places, at once! Press C to leave a SECOND SELF standing still. Press C again to call them to you.',
    'The next door needs two plates pressed at the same moment. One for you, and one for… you.',
    'And you can look from a new direction now. Press O for FAR SIGHT, and see the whole island at once, the way you once looked down on the flatworm’s page.',
    'And if you leave your second self somewhere, press Y for BILOCATION: you two swap places in a blink, however far apart you are.',
  ],
  [
    'A song in Brahmā’s world lasts a whole age. You can fold time now: press T to switch dawn and dusk.',
    'Look at the river. At dusk, a bridge of light appears out to the little island.',
    'Time is just a direction to you now. Took a wrong turn? Press R to REWIND, back to where you stood a few heartbeats ago.',
    'And the past is a place too. Press I for PAST-LIFE RECALL, and I’ll fly to something on this island you haven’t found yet. I think you once knew where it was.',
  ],
  [
    'Gaṅgā’s lightness is in your feet. You don’t need a bridge any more: just walk across the river. It will hold you.',
    'And gravity? In the Law-Fold it was only a dial, and you turned it down. Your hops carry twice as far now: LONG LEAP.',
    'Solid ground is only a law too. Press K to DIVE into the earth like it was water, and come up on the other side of whatever was in your way.',
  ],
  [
    'Ajita… you came back from beyond the eleventh veil. Look at the tree. LOOK AT THE TREE!',
    'You see everything now: every casket, every memory, on your map. And the wind of every world carries the petals to your hands.',
    'And your body… it’s shimmering, Ajita. It’s ready to become light. That’s the RAINBOW BODY. You’ll see what it means beneath the tree.',
    'Oh, and look at the south shore. There’s a gate there that was never there before. A twelfth direction. Go and see, if you like, before you sit.',
    'The Nāga tree is flowering, for the first time in an age. Go and sit beneath it.',
  ],
];

/** What Patra says when you stand at a gate (index = gate / stage). */
export const GATE_LINES: string[] = [
  'The Gate of the Spark. Inside, you’ll be smaller than a dot, with no eyes and nowhere to go. Only sound. Ready?',
  'The Gate of the Thread. Inside, you’ll be a little worm on a single line.',
  'The Gate of the Page. Inside, you’ll be flat as paper, with one eye and no “up”.',
  'This gate is different. It leads back to your own body, a human in three dimensions. Go home, Ajita.',
  'The Gate of the Tesseract. Beyond here you grow bigger than any human body. A fourth direction!',
  'Brahmā’s Loom. Time itself, branching like a tree.',
  'The Law-Fold. A world where gravity and distance are dials.',
  'The Breath. The last gate. Beyond it is everything, and then the smallest point of all.',
];

/** "Where do I go?": the way past each gate's barrier (index = the gate you're heading to). */
export const WAY_LINES: string[] = [
  'Walk to the glowing gate near the tree (WASD) and press SPACE in front of it.',
  'Stand next to the shimmering ring and press SPACE: your Nāda Pulse breaks the silence-seal.',
  'Stand at the edge of the pond and press Q to ECHO. The hidden stones light up. Then walk across them.',
  'Walk up to the hedges and press F to HOP over them.',
  'Find the crack in the stone ring, press Z to go TINY and squeeze through. (E to W-BLINK through the wall works too!)',
  'Stand on one plate and press C to leave your second self there. Then walk to the other plate.',
  'Go to the river bank and press T to fold time to dusk. Then cross the bridge of light.',
  'Just walk onto the river. You’re light enough now to cross it.',
];

/** What each memory stone remembers (index = the world it remembers). Read once that world is walked. */
export const MEMORY_STONES: string[][] = [
  [
    'This stone remembers Bindu, the Spark. Listen…',
    '“Before anything had a size, there was a sound. The first creature was a point that only heard. It was not lonely. It was listening.”',
    'That’s you, Ajita. You were the point. And Nārada was the voice that sang to you in the dark.',
  ],
  [
    'This one remembers the Thread.',
    '“The worm on the line could never pass its neighbour. Every meeting was a goodbye. So the worms learned to sing to each other through the line instead.”',
    'Ananta, the endless serpent, held that line. He is holding it still, somewhere under all of this.',
  ],
  [
    'The Page. Oh, I like this one.',
    '“A flat creature saw a circle appear from nowhere, grow, shrink and vanish. It called it a miracle. It was only a ball, passing through.”',
    'Vāmana took three steps and covered the worlds. One of them stepped right over a flatworm’s wall, and the flatworm never forgot it.',
  ],
  [
    'This stone remembers your own world. The Monolith. Home.',
    '“A human has three directions and two eyes. That is enough to see depth, and enough to forget that depth is a gift.”',
    'Hanumān leapt the ocean in one bound. People say he grew. Maybe he just stepped a little way into W.',
  ],
  [
    'The Tesseract.',
    '“A box sealed on six sides is open on two more. A cube’s shadow is a cube inside a cube. Nobody inside the box can see the door.”',
    'Kṛṣṇa danced with every gopī at once, one of him beside each of them. To a 4D being, that’s not a trick. That’s just standing in more places.',
  ],
  [
    'Brahmā’s Loom. Careful, this one hums.',
    '“Every choice is a branch. Every branch is still there. A life is not a line. It is a tree.”',
    'One day of Brahmā is a whole age of ours. He watched every branch of you grow, Ajita, even the ones you didn’t take.',
  ],
  [
    'The Law-Fold.',
    '“Out past the ninth direction, the rules themselves are places. Gravity is a hill. Distance is a dial. Light can be asked to wait.”',
    'Gaṅgā fell from the sky, and Śiva caught her in his hair so she wouldn’t break the earth. Even a river needs someone to be gentle with it.',
  ],
  [
    'The last stone. The Breath.',
    '“All the worlds breathe in to a point, and out to everything, and in again. The smallest and the greatest are the same place, seen from two sides.”',
    'That’s why your journey ends where it started, Ajita. Smaller than the smallest. Greater than the greatest.',
  ],
];

/**
 * Saint stones: the people whose stories these powers come from. A stone wakes once you hold its
 * power. Everything here is told as it is told: by devotees and in old books, not as proven fact.
 */
export const SAINT_STONES: { power: string; lines: string[] }[] = [
  {
    power: 'mauna',
    lines: [
      'A stone for Ramaṇa Maharṣi, who lived on the holy hill Aruṇācala.',
      'It is said people came from all over the world with long lists of questions, sat in his silence, and forgot what they had come to ask. He taught most of all by saying nothing.',
      'Your MAUNA is a little of that silence. Doubts don’t know what to do with it.',
    ],
  },
  {
    power: 'tummo',
    lines: [
      'A stone for Milarepa, the poet-yogi of Tibet.',
      'He lived for years in Himalayan caves in nothing but a thin cotton robe, warm from the fire his teacher Marpa taught him to light inside himself. People called him “Milarepa”: Mila who wears cotton.',
      'Ice is only water that forgot to be warm. Remind it, Ajita.',
    ],
  },
  {
    power: 'kamarupa',
    lines: [
      'A stone for Sai Baba of Shirdi.',
      'There’s a story that a woman left food out and a hungry dog ate it, and she shooed it away. Later Baba told her: “That dog was me. Feed me like that again.”',
      'Anyone can be wearing any shape. That’s why it’s wise to be kind to every one of them.',
    ],
  },
  {
    power: 'anurmi',
    lines: [
      'A stone for Giri Bala of Bengal, “the woman yogi who never eats”.',
      'In Yogananda’s book she says she lived for decades on air and sunlight, by a breathing practice she learned as a girl. She said she wanted to show that we are spirit, not just bodies.',
      'You don’t need to stop eating, Ajita! But you’ll never be too tired to keep walking now.',
    ],
  },
  {
    power: 'bilocate',
    lines: [
      'A stone for Swami Pranabananda, “the saint with two bodies”.',
      'Yogananda wrote that a friend waited for him at a bathing ghat in Banaras, and spoke with him there, while at that very hour the swami had never left his room.',
      'Your second self is the same trick, seen from the fourth direction.',
    ],
  },
  {
    power: 'recall',
    lines: [
      'A stone for the Buddha, on the night he woke up.',
      'It is told that in the first watch of that night he remembered his former lives, one after another, thousands of them, with their names and their joys and their sorrows.',
      'He said that powers like this are not the point. They’re just what you notice on the way.',
    ],
  },
  {
    power: 'dive',
    lines: [
      'A stone for Trailaṅga Svāmī of Vārāṇasī.',
      'People say he could float on the Gaṅgā for hours, or sink beneath her and stay there for days. Some called him the walking Śiva of Kāśī.',
      'Water and earth are only doors that most of us never open.',
    ],
  },
  {
    power: 'lightness',
    lines: [
      'A stone for Nagendranath Bhaduri, “the levitating saint”.',
      'Yogananda wrote that he was seen rising off the ground, light as a feather, through his breathing practice.',
      'You learned the same lightness from Gaṅgā’s spray. That’s why the river holds you.',
    ],
  },
  {
    power: 'petalwind',
    lines: [
      'A stone for Gandha Bābā, “the perfume saint”.',
      'In Yogananda’s book, he made the scent of any flower appear on a bare hand, just by asking it to come.',
      'Your petals come to you the same way. You only have to ask.',
    ],
  },
  {
    power: 'rainbow',
    lines: [
      'A stone for the yogis of Tibet who are said to leave a rainbow body.',
      'The old accounts say that when a great practitioner dies, rainbows fill the sky, and the body shrinks away into light until only hair and nails are left.',
      'Nobody really knows. But your body is shimmering, Ajita. Have you noticed?',
    ],
  },
  {
    power: 'touch',
    lines: [
      'A stone for Neem Karoli Bābā, Mahārāj-jī, wrapped in his plaid blanket.',
      'People say he was seen in two places at once, and that one touch from him dropped people into samādhi. Once a train threw him off for having no ticket, and it would not move again until they let him back on.',
      'But what everyone remembered most was simpler. “Love everyone. Serve everyone. Remember God.”',
    ],
  },
];

/** At the secret twelfth gate. */
export const TWELFTH_LINES: string[] = [
  'A twelfth direction. Physicists have a name for it: F-theory, one more than the eleven of M-theory. Nobody has ever stood in it.',
  'And here… there’s no puzzle. No lock. Only someone in a plaid blanket, laughing, who pats you on the head.',
  'Oh, Ajita. Everything just went very still. That’s SAMĀDHI. Press 0 anywhere to sit and breathe, back to the point you began as, and your hearts come back.',
  'And now, when a doubt touches you, it turns into a lotus. That’s the DIVINE TOUCH. You don’t need to fight them any more.',
];

/** Added to the finale if you walked the twelfth gate first. */
export const TWELFTH_FINALE: string[] = [
  'In the twelfth direction someone told you: the powers are just toys on the road. The road is love.',
];

/** Added to the finale if you hold the rainbow body. */
export const RAINBOW_FINALE = 'Look at your hands, Ajita. They’re turning into light. Red, gold, green, blue… The rainbow body. It doesn’t hurt at all.';

export const ICE_HINT = 'Ice, all the way round. A human can’t get through. But someone with a fire inside them might…';

/** Said when a power is used where it can't do anything yet. */
export const NOT_YET = 'You don’t have that power yet. Every gate gives you new ones!';

/** "Who am I here?": how Ajita relates to each world's body. */
export const BODY_FRAMING: string[] = [
  'This is a BORROWED body, the smallest there is. Remember how it feels.',
  'A BORROWED body. Remember what it’s like to only know “ahead” and “behind”.',
  'A BORROWED body, flat as a page. Remember it, and you’ll always be gentle with flat things.',
  'This one is YOURS, Ajita. You came home knowing what the small ones know.',
  'You’ve grown beyond your body now. Still Ajita, just bigger on the inside.',
  'Still you, spread out over every way your life could go.',
  'Still you, walking across laws instead of places.',
  'Still you, looking down on every world you were ever small in.',
];

export const DOUBT_TOUCH_LINES = [
  'Ouch! A doubt. Don’t listen to it, Ajita. SPACE!',
  '“You are nobody”, it says. Ha! Pulse it away!',
  'Shake it off! You’ve been a spark, a worm and a page. You’re not afraid of a shadow.',
];

export const FAINT_LINE =
  'The doubts piled up. That’s alright. Everyone sits and breathes sometimes. Back at the tree, hearts full. Let’s go again!';

export const CHEST_LINE = 'A lotus casket! Petals, and your hearts are full again. A giant’s hands are good for something.';

export const FINALE_LINES: string[] = [
  'Long, long ago, a teacher made a promise: when the world has forgotten kindness, one more will come.',
  'His name will be Maitreya, “the kind one”, and he will wake beneath a flowering Nāga tree.',
  'Every world you were small in, Someone larger looked after you. A sound, a serpent, a footstep, a leap.',
  'Now it’s your turn, Ajita. Be large, and be kind to the small. That’s what a Buddha is.',
];

export const EPILOGUE_TITLE = 'THE KIND ONE WAKES';
export const EPILOGUE_BADGE = 'BENEATH THE NĀGA TREE · 0D → 11D → 0D';
export const EPILOGUE_SOURCES = [
  'Metteyya, the Buddha still to come, is named in the Cakkavatti Sīhanāda Sutta (Dīgha Nikāya 26).',
  'He wakes beneath a Nāga tree (nāgapuṣpa) in the Maitreyavyākaraṇa. Ajita, “the unconquered”, is one of his names.',
];
