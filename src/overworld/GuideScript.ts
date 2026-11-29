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
  'You are Ajita. You’re a human, so you have three directions: length, width and height. And two eyes that see depth. Not bad!',
  'But you’ve forgotten something important: what it feels like to be SMALL. A point. A line. A flat page.',
  'Eight shrine gates stand around this island. Each one opens a whole world. The first three hold bodies smaller than yours. Borrow them, and remember.',
  'Every world will give you a power, and every power opens the way to the next gate. That’s how this island works.',
  'The first gate is just over there. Follow my light! And press G any time you want to talk to me.',
];

/** Coming back to the island (CONTINUE) part-way through. */
export const WELCOME_BACK = 'Welcome back, Ajita! I kept your place. Follow my light to the next gate.';

/** Patra's words when Ajita returns from each shrine (index = stage just cleared). */
export const RETURN_LINES: string[][] = [
  [
    'You were a spark with no size, and you heard the very first sound. You kept it!',
    'Press SPACE to send out a NĀDA PULSE. See the shimmering ring around the next gate? It’s sealed by silence. Sing to it!',
    'Oh, and careful: those dark wisps are Māra’s doubts. They whisper “you are small, you are nobody”. A pulse melts them, and they leave lotus petals behind.',
  ],
  [
    'On the line you could only see with echoes. You still can: press Q to ECHO.',
    'The next gate stands on an island in a pond, and the stepping-stones are hidden. Ping them, and they’ll answer!',
  ],
  [
    'The flatworm was lifted out of its page by a footstep from above. And now you can hop: press F.',
    'That ring of hedges is low. One hop, Ajita!',
  ],
  [
    'That body was yours all along. Welcome back, Ajita! You know what the small ones know now.',
    'Hanumān’s gifts came with you: Z to go TINY, X to go GIANT, and E for the W-BLINK.',
    'The stone ring ahead has a crack only a mouse could fit through. And those big boulders by the shore… only a giant could move them. I wonder what they hide?',
  ],
  [
    'Three of you, in three places, at once! Press C to leave a SECOND SELF standing still. Press C again to call them to you.',
    'The next door needs two plates pressed at the same moment. One for you, and one for… you.',
  ],
  [
    'A song in Brahmā’s world lasts a whole age. You can fold time now: press T to switch dawn and dusk.',
    'Look at the river. At dusk, a bridge of light appears out to the little island.',
  ],
  [
    'Gaṅgā’s lightness is in your feet. You don’t need a bridge any more: just walk across the river. It will hold you.',
  ],
  [
    'Ajita… you came back from beyond the eleventh veil. Look at the tree. LOOK AT THE TREE!',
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

/** Said when a power is used where it can't do anything yet. */
export const NOT_YET = 'You don’t have that power yet. Each gate gives you one!';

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
