/**
 * The Saga of the Lost Echoes: the story the eleven expeditions tell together.
 *
 * When Tārā rang her bell for Ajita, its song fell down through every dimension. Saṃśaya, the
 * First Doubt, sent its doubts after it. In each world they hold three echoes of the bell, one per
 * act, and a guardian holds the last. In each world a native companion walks with Ajita.
 * In 11D Saṃśaya turns out to be Ajita's own forgetting.
 *
 * Lines are "Speaker: words". Room lines go with the room plan in Worlds.ts (roomPlan):
 * act 1 = puzzle slots 0 and 1, act 2 = slots 2 and 3, act 3 = slots 4 and 5, then a champion.
 */
export interface Act {
  title: string;
  /** The scene that opens the act. */
  scene: string[];
  /** One beat for each of the act's two puzzle rooms. */
  rooms: [string, string];
  /** The doubt-champion who closes the act, and what it says. */
  champion: string;
  taunt: string;
}
export interface Saga {
  companion: string;
  acts: [Act, Act, Act];
  /** Before the guardian. */
  guardian: string[];
  ending: string[];
}

export const TRY_AGAIN = 'Nārada: Again, Ajita. The faint rings are things just off your floor: follow them.';
export const LOW_HEALTH = 'Nārada: Your strength is thin, Ajita. Dodge with Shift, and look for pink herbs.';

export const PROLOGUE = [
  'Nārada: Tārā rang her bell for you, Ajita, and its song fell through every dimension, from the ocean of worlds down to the spark.',
  'Nārada: Saṃśaya, the First Doubt, sent its doubts after the falling song. In every world they hold its echoes.',
  'Nārada: Walk each world. Learn its true law, gather its echoes, and the song will be whole again. Nārāyaṇa, Nārāyaṇa!',
];

export const SAGAS: Record<number, Saga> = {
  1: {
    companion: 'Sūtra, a bead who has only ever seen its two neighbours',
    acts: [
      {
        title: 'Act I · The Jam',
        scene: [
          'Sūtra: A traveller? From where? There is only forward and back.',
          'Nārada: Ajita, nothing passes anything on a line. Not you, not a doubt, not a friend.',
          'Nārada: In the far north they tell how the world began in Ginnungagap, the yawning gap, with fire on one side and ice on the other. Where the two met, the frost thawed and the first life stirred (Prose Edda, Gylfaginning). They were telling of a spark, Ajita, though they did not know it was you.',
        ],
        rooms: [
          'Sūtra: The echo hums at both ends of the thread. Light both ends and it will come to the middle.',
          'Sūtra: Something is passing through us, a dot that becomes a line and then a dot. It comes from somewhere I cannot point to.',
        ],
        champion: 'Agra, the Front of the Queue',
        taunt: 'Agra: I am first in line, and on a line, first is forever.',
      },
      {
        title: 'Act II · The Long Road',
        scene: [
          'Sūtra: The thread is longer than I knew. It goes on past my neighbours!',
          'Nārada: In 1D you are only one number. Everything you meet, you meet head-on.',
        ],
        rooms: [
          'Sūtra: Visitors again. Strike them only at their widest. That is when most of them is here.',
          'Sūtra: More lamps along the road. Light them together.',
        ],
        champion: 'Ruddha, the Blocker',
        taunt: 'Ruddha: Step around me? There is no “around”, little worm.',
      },
      {
        title: 'Act III · The Far End',
        scene: [
          'Saṃśaya: You cannot pass. Nothing passes here. Turn back.',
          'Sūtra: It is only a voice. Voices are dots too.',
        ],
        rooms: [
          'Sūtra: Three visitors at once. One will be widest while another is thin.',
          'Sūtra: The last visitors. Then the end of the world, if a line can end.',
        ],
        champion: 'Antima, the Last in Line',
        taunt: 'Antima: Behind me is only me again.',
      },
    ],
    guardian: [
      'Rekhā: I am the line itself. Every road you walk is mine.',
      'Saṃśaya: A gap is nothing, worm. You came out of nothing, and you will go back to it.',
      'Nārada: In the old telling the gap was never empty. It was where fire met ice and life began.',
      'Sūtra: Then walk straight through it, Ajita. It is the only way there is.',
    ],
    ending: [
      'Sūtra: The echo runs the whole length of the thread. I heard it in both directions at once!',
      'Nārada: The worm you once were heard it too. One world remembers.',
    ],
  },
  2: {
    companion: 'Patrī, a flat weaver-girl who has never seen up',
    acts: [
      {
        title: 'Act I · The Page',
        scene: [
          'Patrī: You came from nowhere. One moment there was no line of you, then there was.',
          'Nārada: In 2D you can walk around things at last. But no one here can ever see “up”.',
          'Nārada: In Aotearoa the Māori tell of Ranginui the sky and Papatūānuku the earth, held so close that their children lived in the dark between them, until Tāne set his feet against the sky and pushed. Light came in, and room to stand. And the light that came in? It had been waiting, small as a spark.',
        ],
        rooms: [
          'Patrī: Two of Tārā’s lamps went out at the edges of the page. We light them together.',
          'Patrī: A circle is growing in the field. Now it shrinks! Is it alive?',
        ],
        champion: 'Bindu-Kṣaya, the Shrinking Dot',
        taunt: 'Bindu-Kṣaya: You see a circle. You will never see what I really am.',
      },
      {
        title: 'Act II · The Fences',
        scene: [
          'Patrī: Draw a loop around anything and it can never get out. Everyone here knows that.',
          'Nārada: The Jordan curve theorem, little weaver. Here a snare really holds.',
        ],
        rooms: [
          'Patrī: Two visitors from your world above. Catch each one at its widest.',
          'Patrī: More lamps, farther apart. The page is bigger than my village thought.',
        ],
        champion: 'Pāśa, the Noose',
        taunt: 'Pāśa: Every loop closes, flatling. Mine closes on you.',
      },
      {
        title: 'Act III · The Torn Edge',
        scene: [
          'Saṃśaya: Up? There is no up. You made it up.',
          'Patrī: Ajita came from there. I saw him arrive.',
        ],
        rooms: [
          'Patrī: The visitors come faster now. Swell, shrink, swell.',
          'Patrī: The last of them. Then the one who drew the circle around the echo.',
        ],
        champion: 'Paridhi, the Rim',
        taunt: 'Paridhi: I am the edge of the page. Past me, nothing.',
      },
    ],
    guardian: [
      'Vṛtta: I have drawn myself around the last echo. No flat thing can cross a closed curve.',
      'Saṃśaya: Stay pressed flat, little weaver. “Up” is only a story.',
      'Patrī: Tāne pushed up into a story too, and the light came in. Break the curve!',
    ],
    ending: [
      'Patrī: The circle broke, and for a moment I felt a direction I have no name for.',
      'Nārada: Call it up, child. The flatworm in Ajita’s shadow turned toward the sound.',
    ],
  },
  3: {
    companion: 'Kapi, a monkey child who can climb Y',
    acts: [
      {
        title: 'Act I · The Orbit Gardens',
        scene: [
          'Kapi: Up! Down! You can go up here. Did you know? I always know.',
          'Nārada: Home, Ajita. Three directions, and 1/r² gravity, the only law that keeps orbits stable.',
          'Nārada: In China they tell of Pangu, asleep inside an egg. When he woke he stood between sky and earth and grew ten feet a day for eighteen thousand years, holding them apart (Xu Zheng, Sanwu Liji). Height was never given. It was held up. And before he woke, all of him lay folded in the egg, the way a whole world lay folded in you.',
        ],
        rooms: [
          'Kapi: One lamp in the treetops and one in the roots. Rise and fall with Q and E!',
          'Kapi: A seal hangs somewhere above or below. Only its slice shows. Find where it is widest.',
        ],
        champion: 'Bhrama, the Spinner',
        taunt: 'Bhrama: Round and round the wells. In 3D you never fall out, and never get free.',
      },
      {
        title: 'Act II · The Seers’ Gift',
        scene: [
          'Kapi: Two arrows make a third one, sideways to both. My grandmother called it the Seers’ trick.',
          'Nārada: The cross product. Only 3D and 7D have one. Remember that.',
        ],
        rooms: [
          'Kapi: Take the beam. Aim, pick your axis, and the beam goes sideways to both.',
          'Kapi: Three lamps this time, high, low and between!',
        ],
        champion: 'Bandha, the Binder',
        taunt: 'Bandha: In 3D a knot holds forever. I tied one around your road.',
      },
      {
        title: 'Act III · The Knot',
        scene: [
          'Saṃśaya: Three directions is all there is. Who told you about a fourth?',
          'Kapi: A monkey never believes the ceiling.',
        ],
        rooms: [
          'Kapi: Two seals now, one high and one low. Read their slices.',
          'Kapi: The beam once more. The sigils are on a new line.',
        ],
        champion: 'Jaṭila, the Tangle',
        taunt: 'Jaṭila: Untie me? Only a creature with a fourth direction could.',
      },
    ],
    guardian: [
      'Granthi: I am the Knot. In your world I cannot be undone, only cut.',
      'Saṃśaya: Let the sky fall, Ajita. Holding it up is so tiring.',
      'Kapi: Pangu held it for eighteen thousand years! Cut the knot!',
    ],
    ending: [
      'Kapi: The echo went round the garden once, like a moon, and came down into your hand.',
      'Nārada: In this world a moon can circle forever. In the next, nothing will.',
    ],
  },
  4: {
    companion: 'Caturā, a W-walker who can see inside closed boxes',
    acts: [
      {
        title: 'Act I · The Fourth Way',
        scene: [
          'Caturā: You keep looking left and right. Look the other way, the one at right angles to all of those.',
          'Nārada: W, Ajita. Every knot slips loose here, and gravity falls as 1/r³: no stable orbits.',
          'Nārada: In Australia the oldest peoples tell of the Dreaming, when the ancestors walked the land and sang it into shape. It never ended. It runs beneath every day, a time at right angles to time, and somewhere under it the first spark is still singing.',
        ],
        rooms: [
          'Caturā: The two lamps stand at different W. Each shrinks to nothing as you drift away from it.',
          'Caturā: A seal at an unknown W. It is widest at its centre, like a ball crossing Flatland, one step up.',
        ],
        champion: 'Ghana, the Cube',
        taunt: 'Ghana: I am a solid cube. Walls on every side. Nothing gets in.',
      },
      {
        title: 'Act II · Eight Cells',
        scene: [
          'Caturā: I can see inside that cube the way you see inside a square on paper.',
          'Nārada: A tesseract is made of eight cubes, as a cube is made of six squares.',
        ],
        rooms: [
          'Caturā: Another seal, farther along W. Use the resonance.',
          'Caturā: Three lamps across two hidden ways. Bring friends, or run.',
        ],
        champion: 'Śṛṅkhala, the Chain',
        taunt: 'Śṛṅkhala: My chains held in 3D…',
      },
      {
        title: 'Act III · The Fold Through W',
        scene: [
          'Saṃśaya: Four directions? You cannot picture it. So it is not real.',
          'Caturā: I cannot picture you either, and you keep talking.',
        ],
        rooms: [
          'Caturā: Two seals. No snare will help you. In 4D every loop slips free.',
          'Caturā: Three seals at once. Then the Eight-Celled.',
        ],
        champion: 'Chāyā-Ghana, the Shadow Cube',
        taunt: 'Chāyā-Ghana: You see only my slice. You will never see all of me.',
      },
    ],
    guardian: [
      'Caturbhuja: I fold through W and away. Chase me across the floor if you like.',
      'Saṃśaya: There is no time beneath time. There is only now, and now you are lost.',
      'Caturā: Not across. Along W!',
    ],
    ending: [
      'Caturā: Eight cubes opened like petals. The echo was never hidden, only one step along W.',
      'Nārada: The human in the room below grew and shrank as you walked. Your 3D shadow remembers.',
    ],
  },
  5: {
    companion: 'Pañcamī, a cartographer of the roomiest ball',
    acts: [
      {
        title: 'Act I · The Roomiest Ball',
        scene: [
          'Pañcamī: Welcome to the most spacious ball in all the dimensions. Volume 8π²/15. I measured it myself.',
          'Nārada: V joins W now. R picks which hidden direction Q and E move along.',
          'Nārada: In Egypt they told of Nun, the still dark water, and the first mound that rose out of it. Atum stood there, and order, Maat, began. Before the mound there was one point of dry land. You know the feeling.',
        ],
        rooms: [
          'Pañcamī: Two lamps, far apart along a hidden axis. The gauges show where you stand on each.',
          'Pañcamī: A seal in all this room. Read its slice, and trust the resonance.',
        ],
        champion: 'Vistāra, the Sprawl',
        taunt: 'Vistāra: So much room, and you will never find anything in it.',
      },
      {
        title: 'Act II · Forty at Once',
        scene: [
          'Pañcamī: Forty equal balls can touch one ball here. Maybe more. Nobody knows!',
          'Nārada: The kissing number. Do not let forty doubts touch you at once.',
        ],
        rooms: [
          'Pañcamī: Another seal, deeper in V.',
          'Pañcamī: Three lamps this time. Map the way between them.',
        ],
        champion: 'Saṅghāta, the Crowd',
        taunt: 'Saṅghāta: Forty of us, one of you.',
      },
      {
        title: 'Act III · Three Solids',
        scene: [
          'Saṃśaya: From five up, only three perfect shapes survive. Everything beautiful dies as it climbs.',
          'Pañcamī: Three is plenty. The simplex, the cube and the cross. I drew them all.',
        ],
        rooms: [
          'Pañcamī: Two seals. Tune with T when you lose your bearings.',
          'Pañcamī: Three seals at once. Then the Five-Fold.',
        ],
        champion: 'Ekāṅga, the One-Shaped',
        taunt: 'Ekāṅga: Only three shapes left. Soon, only none.',
      },
    ],
    guardian: [
      'Pañcaka: I step along a different axis every time. Where will I be?',
      'Saṃśaya: Order? Everything sinks back into the still water in the end.',
      'Pañcamī: Wherever the gauges say. Tune to it!',
    ],
    ending: [
      'Pañcamī: My map has one more place on it now: where we found the echo.',
      'Nārada: After 5D every ball grows smaller. The roomiest world was this one.',
    ],
  },
  6: {
    companion: 'Mayūra, a peacock with fifteen ways to turn',
    acts: [
      {
        title: 'Act I · The Marsh',
        scene: [
          'Mayūra: Fifteen planes to turn in! I can spin like a wheel in every one of them.',
          'Nārada: Most of a ball lies near its skin now. Supplies and doubts wait far out along the axes.',
          'Nārada: In the north they tell of Yggdrasil, the ash tree whose branches hold nine worlds (Poetic Edda, Völuspá). Every branch from one root, and every root from one seed.',
          'Saṃśaya: At last, face to face. Look down that branch, Ajita. There you never left. Tārā is eight, and the mangoes are ripe, and you are home.',
          'Saṃśaya: Step onto it and I will stop following you. That is all I ever wanted: for you to stop.',
          'Mayūra: It is a branch of the tree, not the tree. Do not let it make you small.',
        ],
        rooms: [
          'Mayūra: Two lamps out where the marsh is deep.',
          'Mayūra: The seal is near the skin of the world, as nearly everything here is.',
        ],
        champion: 'Paṅka, the Mire',
        taunt: 'Paṅka: Your breath runs out before you reach anything.',
      },
      {
        title: 'Act II · Sixty-Four Corners',
        scene: [
          'Mayūra: A 6-cube has sixty-four corners. I have tail feathers to spare.',
          'Nārada: Count them by doubling. 2, 4, 8, … 64.',
        ],
        rooms: [
          'Mayūra: Another seal. Keep an eye on your prāṇa.',
          'Mayūra: Three lamps scattered over four hidden ways.',
        ],
        champion: 'Ṣaṭkoṇa, the Six-Cornered',
        taunt: 'Ṣaṭkoṇa: Turn in fifteen planes and you will still face me.',
      },
      {
        title: 'Act III · The Skin',
        scene: [
          'Saṃśaya: Everything here is far from everything. You are alone.',
          'Mayūra: I am right here, and I am very bright.',
        ],
        rooms: [
          'Mayūra: Two seals, both far out.',
          'Mayūra: Three seals. Then the Six-Limbed.',
        ],
        champion: 'Dūra-Kara, the Far Hand',
        taunt: 'Dūra-Kara: I reach through four hidden axes. You reach through one.',
      },
    ],
    guardian: [
      'Ṣaḍaṅga: Six limbs, one in every direction.',
      'Saṃśaya: Nine worlds, and not one of them is yours.',
      'Mayūra: And fifteen ways to dodge them!',
    ],
    ending: [
      'Mayūra: The echo was waiting at the edge, where most of everything is.',
      'Nārada: High dimensions keep their treasures near the skin.',
      'Nārada: You turned down a home that was not yours to take. That is harder than any guardian. Saṃśaya will not offer twice. It will try force.',
    ],
  },
  7: {
    companion: 'Aruṇa, youngest student of the Seven Seers',
    acts: [
      {
        title: 'Act I · The Spires',
        scene: [
          'Aruṇa: These spires are built from octonions, numbers with seven imaginary parts. Please do not touch.',
          'Nārada: Here, and nowhere else but 3D, two arrows make a third at right angles to both.',
          'Nārada: The K’iche’ Maya tell in the Popol Vuh how the makers tried again and again: people of mud, who melted; people of wood, who forgot them; and at last people of maize, who remembered. Every world folded from one wish to be remembered.',
        ],
        rooms: [
          'Aruṇa: Two lamps in the spires. Light them together, as the Seers do.',
          'Aruṇa: A seal hides along one of five hidden axes.',
        ],
        champion: 'Asamañjasa, the Mismatch',
        taunt: 'Asamañjasa: Your arrows will not multiply here.',
      },
      {
        title: 'Act II · The Fano Plane',
        scene: [
          'Aruṇa: Seven points, seven lines, three points on each. Every line is one rule of the product.',
          'Nārada: That is the 7D cross product, drawn as a triangle with a circle inside.',
        ],
        rooms: [
          'Aruṇa: The Seers’ beam. In 7D, aim × axis can point straight into a hidden direction.',
          'Aruṇa: Three lamps among the spires.',
        ],
        champion: 'Viparyaya, the Reversal',
        taunt: 'Viparyaya: a × b is −(b × a). Everything you do, I undo.',
      },
      {
        title: 'Act III · Twenty-Eight Spheres',
        scene: [
          'Saṃśaya: Even a sphere is not one thing here. Twenty-eight of them pretend to be the same.',
          'Aruṇa: Milnor found them. They are beautiful, not frightening.',
        ],
        rooms: [
          'Aruṇa: Two seals. Read the slices.',
          'Aruṇa: The beam again. Choose the axis that reaches both sigils.',
        ],
        champion: 'Kūṭa, the Counterfeit Sphere',
        taunt: 'Kūṭa: I look round. I am not the sphere you think.',
      },
    ],
    guardian: [
      'Saptarṣi: We are seven, and we speak as one. Show us you understand our arrow.',
      'Saṃśaya: Every people the makers made forgot them in the end. You will forget her.',
      'Aruṇa: Teachers! He does!',
    ],
    ending: [
      'Aruṇa: The Seers bowed to you. They never bow.',
      'Nārada: Of all the dimensions, only yours and theirs know that trick.',
    ],
  },
  8: {
    companion: 'Ratna, an apprentice who stacks spheres',
    acts: [
      {
        title: 'Act I · The Lattice',
        scene: [
          'Ratna: E8! The tightest stack there is. Every ball touches two hundred and forty others.',
          'Nārada: Maryna Viazovska proved it in 2016. The doubts crowd in like a lattice.',
          'Nārada: The Yoruba tell how Obàtálá shaped people out of clay, and Olódùmarè breathed life into them. Light into body. Every body began as a breath, and every breath from a point.',
        ],
        rooms: [
          'Ratna: Two lamps at opposite corners of the lattice.',
          'Ratna: Random directions here are nearly at right angles. Unaimed shots miss you. Find the seal.',
        ],
        champion: 'Ghana-Vyūha, the Packed Host',
        taunt: 'Ghana-Vyūha: Two hundred and forty of us touch you.',
      },
      {
        title: 'Act II · The Octaves',
        scene: [
          'Ratna: Eight is the octonions’ number too. Everything here comes in eights.',
          'Nārada: The largest number system you can divide in lives in 8D.',
        ],
        rooms: [
          'Ratna: Another seal among six hidden axes.',
          'Ratna: Three lamps. The lattice is wide.',
        ],
        champion: 'Ati-Pūrṇa, the Overfull',
        taunt: 'Ati-Pūrṇa: There is no room for you in a perfect packing.',
      },
      {
        title: 'Act III · The 241st Ball',
        scene: [
          'Saṃśaya: A perfect world has no room for one more. No room for you.',
          'Ratna: Then we will make room.',
        ],
        rooms: [
          'Ratna: Two seals. Tune, move, read the slice.',
          'Ratna: Three seals. Then the Lattice itself.',
        ],
        champion: 'Saṃkoca, the Squeeze',
        taunt: 'Saṃkoca: Closer. Closer. No gaps.',
      },
    ],
    guardian: [
      'Aṣṭamūrti: I spray in every direction.',
      'Saṃśaya: Clay crumbles, Ajita. You are dust that got ideas.',
      'Ratna: And in 8D almost every direction misses!',
    ],
    ending: [
      'Ratna: The echo was the 241st ball, the one that could never fit.',
      'Nārada: It never needed to fit. It needed to be heard.',
    ],
  },
  9: {
    companion: 'Dūrī, a wanderer who is always near the edge',
    acts: [
      {
        title: 'Act I · The Rim',
        scene: [
          'Dūrī: Over ninety-two parts in a hundred of this world lie in its outer quarter. I live out there.',
          'Nārada: Concentration of measure. Lamps, doubts and fruit all wait near the rim.',
          'Nārada: Hesiod sang that first came Chaos, the yawning void, and out of it order (Theogony). Genesis begins: let there be light. Law out of the deep, light out of nothing at all, or out of something very, very small.',
        ],
        rooms: [
          'Dūrī: Two lamps, both near the edge, as everything is.',
          'Dūrī: The seal is near the skin too. Seven hidden axes: tune and search.',
        ],
        champion: 'Paryanta, the Boundary',
        taunt: 'Paryanta: Everything is at the edge. You will be too.',
      },
      {
        title: 'Act II · The Ball in the Box',
        scene: [
          'Dūrī: Pack 512 balls in a box. The ball between them has radius 2 here. It touches the walls!',
          'Nārada: √9 − 1 = 2. In 10D it would poke right out of the box.',
        ],
        rooms: [
          'Dūrī: Another seal. Gravity falls as 1/r⁸ here. Keep clear of the wells.',
          'Dūrī: Three lamps along the rim.',
        ],
        champion: 'Bhrānti, the Illusion',
        taunt: 'Bhrānti: The inside is bigger than the box. You cannot trust anything.',
      },
      {
        title: 'Act III · Lost Walkers',
        scene: [
          'Saṃśaya: Walk at random here and you will almost never come home. Pólya proved it.',
          'Dūrī: Then I will not walk at random. I will walk toward the song.',
        ],
        rooms: [
          'Dūrī: Two seals, deep in the hidden ways.',
          'Dūrī: Three seals. Then the Nine.',
        ],
        champion: 'Bhramaṇa, the Wanderer Who Never Returns',
        taunt: 'Bhramaṇa: I have been walking since the beginning. I am never coming back.',
      },
    ],
    guardian: [
      'Navagraha: We leap between hidden axes faster than any guardian before.',
      'Saṃśaya: Before the light there was the void, and the void will have it back.',
      'Dūrī: Then we leap faster.',
    ],
    ending: [
      'Dūrī: The echo was near the edge all along.',
      'Nārada: A wanderer who walks toward the song always comes home.',
    ],
  },
  10: {
    companion: 'Vīṇā, a string that sings',
    acts: [
      {
        title: 'Act I · The Strings',
        scene: [
          'Vīṇā: Six of my directions are curled into circles too small to see. That is how I hum.',
          'Nārada: Superstring theory, Ajita: consistent mathematics in 10 dimensions, unproven as nature.',
          'Nārada: In Japan the Kojiki tells how Izanagi and Izanami stirred the sea with a jewelled spear, and one drop from its tip became the first island. A whole land from one drop. A whole world curled in one spark.',
        ],
        rooms: [
          'Vīṇā: Two lamps on the large directions.',
          'Vīṇā: Wind me! Choose a curled axis and walk all the way round it once.',
        ],
        champion: 'Granthila, the Snarl',
        taunt: 'Granthila: Tangled strings sing nothing.',
      },
      {
        title: 'Act II · The Calabi–Yau',
        scene: [
          'Vīṇā: The shape my curls make decides every particle and force. Change the shape, change the world.',
          'Nārada: Up close gravity feels all nine directions. Farther out than a curl, only three.',
        ],
        rooms: [
          'Vīṇā: A seal hides among the curls.',
          'Vīṇā: Three lamps across the large ways.',
        ],
        champion: 'Vikṛti, the Misshapen',
        taunt: 'Vikṛti: I bent your curls. Your laws are mine now.',
      },
      {
        title: 'Act III · Winding',
        scene: [
          'Saṃśaya: Strings? Nobody has ever seen one. You are chasing a guess.',
          'Vīṇā: Then listen instead of looking.',
        ],
        rooms: [
          'Vīṇā: Wind me twice round without turning back.',
          'Vīṇā: Two seals among the curls. Then the Coiled.',
        ],
        champion: 'Śithila, the Slack String',
        taunt: 'Śithila: Let go. A slack string is a quiet string.',
      },
    ],
    guardian: [
      'Kuṇḍalī: I hide inside the curls, where your eyes cannot follow.',
      'Saṃśaya: One drop in an endless sea. Who would miss it?',
      'Vīṇā: Eyes no. Gauges yes!',
      'Nārada: Ajita, your bell! It is ringing on its own, louder and louder. It is standing between you and the blow.',
    ],
    ending: [
      'Vīṇā: The coil unwound and I can sing again.',
      'Nārada: Tārā’s echo hums at the size of a string.',
      'Nārada: But the bell… It took the guardian’s last blow for you. There is only a red thread on your wrist now, and a little brass dust.',
      'Nārada: She tied it so that you could be found. It found you. Now you will have to be the bell.',
    ],
  },
  11: {
    companion: 'Hiraṇya, a bubble-universe child',
    acts: [
      {
        title: 'Act I · Between the Branes',
        scene: [
          'Hiraṇya: My whole universe is a thin sheet. Yours is too! There is a wall at each end of M.',
          'Nārada: M-theory: string theory’s ten and one short interval. An idea, Ajita, not yet a fact.',
          'Nārada: Egypt and Greece drew the ouroboros, the serpent eating its own tail: the end is the beginning. The Kaṭha Upaniṣad says it plainly: smaller than the smallest, greater than the greatest. Every story I have told you, Ajita, was about the point you started from.',
        ],
        rooms: [
          'Hiraṇya: One lamp on each brane, at the two ends of M. Light them together.',
          'Hiraṇya: Wind a curled string. The way home runs round the smallest circles.',
        ],
        champion: 'Bhitti, the Wall',
        taunt: 'Bhitti: You cannot pass a brane. You cannot leave your world.',
      },
      {
        title: 'Act II · The Gap',
        scene: [
          'Hiraṇya: When two branes touch, something begins. Some say that is how a Big Bang happens.',
          'Nārada: Speculation. But a beautiful one.',
        ],
        rooms: [
          'Hiraṇya: A seal in the gap between the walls.',
          'Hiraṇya: Three lamps, two on the branes and one between.',
        ],
        champion: 'Ākāśa-Bheda, the Splitter of Space',
        taunt: 'Ākāśa-Bheda: I keep the branes apart. Nothing new will ever begin.',
      },
      {
        title: 'Act III · The Forgetting',
        scene: [
          'Saṃśaya: Do you know who I am, Ajita? I am the part of you that forgot.',
          'Hiraṇya: Then remember!',
        ],
        rooms: [
          'Hiraṇya: Wind the string twice. Remember the way round.',
          'Hiraṇya: Two seals, the last ones. After this, the bubble of worlds.',
        ],
        champion: 'Vismṛti, Forgetting Itself',
        taunt: 'Vismṛti: You were a spark that heard a song. Forget the song.',
      },
    ],
    guardian: [
      'Mahā-Brahmāṇḍa: I leap from brane to brane. Follow me along M, if you can.',
      'Saṃśaya: Your bell is dust. Without it she cannot hear you. Forget her.',
      'Ajita: I remember. She taught me with her hands first.',
      'Nārada: Clap · clap-clap · (pause) · clap. Listen, Ajita: every world just went quiet to hear it.',
      'Nārada: Then remember them all. Kabīr’s unstruck sound, Gautama Svāmī on the sunbeams, Liezi on the wind, Ramaṇa’s stillness, Joseph rising in prayer. Each of them learned one piece of you.',
      'Ajita: I hold what they held. All of it, at once.',
    ],
    ending: [
      'Hiraṇya: The branes touched and something began.',
      'Nārada: Every echo rings at once. The song is whole, and the First Doubt was only a forgetting.',
      'Tārā: Come home.',
    ],
  },
};
