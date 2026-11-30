/**
 * The island's villagers: each has one small trouble that one of Ajita's powers can fix.
 * Helping them gives a boon: one more siddhi from the old lists (Bhāgavata Purāṇa 11.15 and
 * Patañjali's Yoga Sūtra, book 3). Kept free of Three.js so the rules can be tested.
 *
 * Positions are in "layout units" (the map as drawn at scale 1.9); the island scales them.
 */
import type { AbilityId } from './OverworldRules';

export type BoonId =
  | 'paracitta'
  | 'ruta'
  | 'garima'
  | 'prakamya'
  | 'dhruva'
  | 'kayasampat'
  | 'vasita'
  | 'pratibha'
  | 'advandva'
  | 'ksut'
  | 'maitri'
  | 'hastibala'
  // from the siddhi shrines
  | 'kamavasayita'
  | 'parakaya'
  | 'svacchanda'
  | 'devakrida'
  | 'pratistambha'
  | 'aparanta'
  | 'bhuvana'
  | 'tara'
  | 'kurma'
  | 'siddhadarsana'
  | 'jvalana'
  | 'videha'
  | 'bhutajaya'
  | 'dibbacakkhu'
  | 'flight'
  | 'sunmoon'
  | 'dream'
  | 'illusory'
  | 'phowa'
  | 'clearlight'
  | 'bardo'
  | 'lunggom'
  | 'kaivalya'
  // Jain labdhis
  | 'ausadhi'
  | 'carana'
  | 'aksina'
  | 'tejolesya'
  // Taoist
  | 'zhenren'
  | 'yufeng'
  | 'neidan'
  | 'wuwei'
  // Sufi karāmāt
  | 'tayy'
  | 'firasa'
  | 'rizq'
  | 'baraka'
  // Christian charisms
  | 'healing'
  | 'prophecy'
  | 'discernment'
  | 'odor';

export interface BoonInfo {
  id: BoonId;
  name: string;
  siddhi: string;
  key: string;
  codes: string[];
  what: string;
}

export const BOONS: BoonInfo[] = [
  { id: 'paracitta', name: 'OTHER MINDS', siddhi: 'Para-citta-jñāna · knowing the minds of others (Bhāgavata 11.15; Yoga Sūtra 3)', key: '', codes: [], what: 'You can feel where every doubt is. They show on your map.' },
  { id: 'ruta', name: 'VOICES OF ALL BEINGS', siddhi: 'Sarva-bhūta-ruta-jñāna · understanding the sounds of every creature (Yoga Sūtra 3)', key: '', codes: [], what: 'You hear doubts coming, so they never quite catch up: they chase you a third slower.' },
  { id: 'garima', name: 'GARIMĀ', siddhi: 'Garimā · becoming as heavy as a mountain (one of the eight great siddhis)', key: '', codes: [], what: 'Nothing can knock you back any more.' },
  { id: 'prakamya', name: 'PRĀKĀMYA', siddhi: 'Prākāmya · whatever you truly wish for comes (one of the eight great siddhis)', key: '1', codes: ['Digit1', 'Numpad1'], what: 'Press 1 to wish, and three lotus petals fall into your hands.' },
  { id: 'dhruva', name: 'POLE STAR', siddhi: 'Dhruva-gati-jñāna · knowing the way by the pole star (Yoga Sūtra 3)', key: '', codes: [], what: 'Your map always draws a line to where you are going next.' },
  { id: 'kayasampat', name: 'DIAMOND BODY', siddhi: 'Kāya-sampat · a body of grace, strength and diamond hardness (Yoga Sūtra 3)', key: '', codes: [], what: 'After a doubt touches you, you stay safe twice as long.' },
  { id: 'vasita', name: 'VAŚITĀ', siddhi: 'Vaśitā · every being does as you ask (one of the eight great siddhis)', key: '2', codes: ['Digit2', 'Numpad2'], what: 'Press 2 to turn the nearest doubt into a friend. It hunts the other doubts for you.' },
  { id: 'pratibha', name: 'PRATIBHĀ', siddhi: 'Pratibhā · the flash of intuition that needs no reason (Yoga Sūtra 3)', key: '', codes: [], what: 'Every power that has to rest between uses rests half as long.' },
  { id: 'advandva', name: 'BEYOND OPPOSITES', siddhi: 'Advandva · untouched by heat and cold, pleasure and pain (Bhāgavata 11.15)', key: '', codes: [], what: 'A doubt can never take your last heart.' },
  { id: 'ksut', name: 'NO HUNGER', siddhi: 'Kṣut-pipāsā-nivṛtti · free of hunger and thirst (Yoga Sūtra 3)', key: '', codes: [], what: 'Nothing slows you: your Thread Dash goes half as far again.' },
  { id: 'maitri', name: 'STRENGTH OF FRIENDSHIP', siddhi: 'Maitrī-bala · the strength that friendliness gives (Yoga Sūtra 3)', key: '', codes: [], what: 'A doubt you melt turns into two petals, not one.' },
  { id: 'hastibala', name: 'ELEPHANT STRENGTH', siddhi: 'Hasti-bala · the strength of an elephant (Yoga Sūtra 3)', key: '', codes: [], what: 'Your Nāda Pulse reaches much further.' },
  // ── found at siddhi shrines ──
  { id: 'kamavasayita', name: 'KĀMĀVASĀYITĀ', siddhi: 'Kāmāvasāyitā · every desire fulfilled (the eighth great siddhi in some lists)', key: '', codes: [], what: 'Every petal you pick up counts twice.' },
  { id: 'parakaya', name: 'PARA-KĀYA-PRAVEŚA', siddhi: 'Para-kāya-praveśa · entering another body (Bhāgavata 11.15; Yoga Sūtra 3)', key: '3', codes: ['Digit3', 'Numpad3'], what: 'Press 3 to slip into the nearest doubt’s body: you appear where it was, and it where you were.' },
  { id: 'svacchanda', name: 'SVACCHANDA-MṚTYU', siddhi: 'Svacchanda-mṛtyu · leaving the body only when you choose (Bhāgavata 11.15)', key: '', codes: [], what: 'If the doubts make you faint, you choose to stay right where you are.' },
  { id: 'devakrida', name: 'PLAY OF THE GODS', siddhi: 'Devānāṃ saha krīḍānudarśana · watching the gods at play (Bhāgavata 11.15)', key: '', codes: [], what: 'You see the gods at play: fireflies fill the air by day as well as by night.' },
  { id: 'pratistambha', name: 'PRATIṢṬAMBHA', siddhi: 'Pratiṣṭambha · checking fire, sun, water and poison (Bhāgavata 11.15)', key: '', codes: [], what: 'Every other doubt that touches you is simply stopped.' },
  { id: 'aparanta', name: 'KNOWING THE END', siddhi: 'Aparānta-jñāna · knowing when the end will come (Yoga Sūtra 3)', key: '', codes: [], what: 'A doubt about to strike you glows red, so you always see it coming.' },
  { id: 'bhuvana', name: 'KNOWLEDGE OF WORLDS', siddhi: 'Bhuvana-jñāna · knowing all the worlds, by gazing on the sun (Yoga Sūtra 3)', key: '', codes: [], what: 'Page Fold can take you to every stone and shrine you have found, not just the gates.' },
  { id: 'tara', name: 'ARRANGEMENT OF STARS', siddhi: 'Tārā-vyūha-jñāna · knowing the order of the stars, by gazing on the moon (Yoga Sūtra 3)', key: '', codes: [], what: 'At dusk the doubts lose their way under your stars and only drift.' },
  { id: 'kurma', name: 'TORTOISE STEADINESS', siddhi: 'Kūrma-nāḍī sthairya · perfect steadiness (Yoga Sūtra 3)', key: '', codes: [], what: 'While you stand perfectly still, no doubt can hurt you.' },
  { id: 'siddhadarsana', name: 'SEEING THE SIDDHAS', siddhi: 'Siddha-darśana · seeing the perfected ones (Yoga Sūtra 3)', key: '', codes: [], what: 'Nothing hidden stays hidden: secret shrines, caskets and siddhas show themselves.' },
  { id: 'jvalana', name: 'RADIANCE', siddhi: 'Jvalana · blazing radiance, from mastering the samāna breath (Yoga Sūtra 3)', key: '', codes: [], what: 'You shine. Doubts near you slow to half speed.' },
  { id: 'videha', name: 'MAHĀ-VIDEHĀ', siddhi: 'Mahā-videhā · the great bodiless state (Yoga Sūtra 3)', key: '5', codes: ['Digit5', 'Numpad5'], what: 'Press 5 to be bodiless for 8 seconds: doubts can’t see you or touch you.' },
  { id: 'bhutajaya', name: 'MASTERY OF ELEMENTS', siddhi: 'Bhūta-jaya · mastery over earth, water, fire, air and space (Yoga Sūtra 3)', key: '', codes: [], what: 'The earth obeys you: you can push boulders at any size.' },
  { id: 'dibbacakkhu', name: 'DIVINE EYE', siddhi: 'Dibba-cakkhu · the divine eye (the Buddha’s abhiññā)', key: '', codes: [], what: 'Far Sight reaches much further.' },
  { id: 'flight', name: 'FLIGHT', siddhi: 'Flying cross-legged through the sky like a bird (the iddhi of the abhiññā)', key: '6', codes: ['Digit6', 'Numpad6'], what: 'Press 6 to fly for 3 seconds, over walls, rocks and water.' },
  { id: 'sunmoon', name: 'TOUCHING SUN AND MOON', siddhi: 'Touching the sun and moon with your hand (the iddhi of the abhiññā)', key: '', codes: [], what: 'When you fold time, every doubt on the island is dazzled still for 3 seconds.' },
  { id: 'dream', name: 'DREAM YOGA', siddhi: 'Milam · dream yoga (Six Yogas of Nāropa)', key: '7', codes: ['Digit7', 'Numpad7'], what: 'Press 7 to dream awake: for 8 seconds the doubts move at half speed.' },
  { id: 'illusory', name: 'ILLUSORY BODY', siddhi: 'Gyulü · the illusory body (Six Yogas of Nāropa)', key: '', codes: [], what: 'Your second self appears six steps ahead of you, where you are looking.' },
  { id: 'phowa', name: 'PHOWA', siddhi: 'Phowa · sending the mind out of the body (Six Yogas of Nāropa)', key: '4', codes: ['Digit4', 'Numpad4'], what: 'Press 4 to send your mind straight into the last world you walked or folded to.' },
  { id: 'clearlight', name: 'CLEAR LIGHT', siddhi: 'Ösel · the clear light (Six Yogas of Nāropa)', key: '', codes: [], what: 'Dusk is never dark for you any more.' },
  { id: 'bardo', name: 'BARDO', siddhi: 'Bardo · the passage between (Six Yogas of Nāropa)', key: '', codes: [], what: 'After you faint, nothing can touch you for 6 seconds.' },
  { id: 'lunggom', name: 'LUNG-GOM', siddhi: 'Lung-gom · the trance-runner’s wind (Tibetan practice)', key: '', codes: [], what: 'Run for 3 seconds without stopping, and you speed up by half again.' },
  // ── Jain labdhis (Pravacanasāroddhāra) ──
  { id: 'ausadhi', name: 'SARVAUṢADHI', siddhi: 'Sarvauṣadhi labdhi · a body whose every part heals (Jain labdhi)', key: '', codes: [], what: 'Every 30 seconds, a lost heart comes back by itself.' },
  { id: 'carana', name: 'CĀRAṆA', siddhi: 'Cāraṇa labdhi · the sky-walker’s gait, gliding along threads of light (Jain labdhi)', key: '', codes: [], what: 'On the island’s paths you glide almost half as fast again.' },
  { id: 'aksina', name: 'AKṢĪṆA-MAHĀNASA', siddhi: 'Akṣīṇa-mahānasa labdhi · the kitchen that never runs out (Jain labdhi)', key: '', codes: [], what: 'An opened casket fills up again: walk past it a minute later for more petals.' },
  { id: 'tejolesya', name: 'TEJOLEŚYĀ', siddhi: 'Tejoleśyā labdhi · fiery energy sent out from the body (Jain labdhi)', key: '8', codes: ['Digit8', 'Numpad8'], what: 'Press 8 to send a ray of fire ahead: it melts the first doubt in its path, far away.' },
  // ── Taoist ──
  { id: 'zhenren', name: 'THE TRUE PERSON', siddhi: 'Zhenren · the true person whom fire does not burn nor water wet (Zhuangzi)', key: '', codes: [], what: 'Hedges and ice no longer stop you: you pass through them like weather.' },
  { id: 'yufeng', name: 'RIDING THE WIND', siddhi: 'Yufeng · riding the wind, as Liezi did (Zhuangzi)', key: '', codes: [], what: 'The wind catches your hops and carries them half as far again.' },
  { id: 'neidan', name: 'INNER ELIXIR', siddhi: 'Neidan · the golden elixir of inner alchemy (Daoist practice)', key: '', codes: [], what: 'Half as many petals heal a heart.' },
  { id: 'wuwei', name: 'WU WEI', siddhi: 'Wu wei · effortless action that leaves no trace (Daodejing)', key: '', codes: [], what: 'You move without stirring anything: doubts only notice you when you’re very close.' },
  // ── Sufi karāmāt ──
  { id: 'tayy', name: 'ṬAYY AL-ARḌ', siddhi: 'Ṭayy al-arḍ · the folding of the earth, told of many Sufi saints', key: '9', codes: ['Digit9', 'Numpad9'], what: 'Press 9 and the earth folds: you arrive at your next goal at once.' },
  { id: 'firasa', name: 'FIRĀSA', siddhi: 'Firāsa · the insight that reads hearts (Sufi tradition)', key: '', codes: [], what: 'You see what each villager needs: their power shows beside them on your map.' },
  { id: 'rizq', name: 'RIZQ', siddhi: 'Rizq · provision that appears in time of need (karāmāt of the saints)', key: '', codes: [], what: 'When you are hurt, petals appear at your side.' },
  { id: 'baraka', name: 'BARAKA', siddhi: 'Baraka · blessing that flows from the friends of God (Sufi tradition)', key: '', codes: [], what: 'Standing beside someone you helped slowly heals you.' },
  // ── Christian charisms and mystics ──
  { id: 'healing', name: 'GIFT OF HEALING', siddhi: 'Charisma of healing (1 Corinthians 12)', key: '', codes: [], what: 'Every time you help someone or find a shrine, all your hearts come back.' },
  { id: 'prophecy', name: 'GIFT OF PROPHECY', siddhi: 'Charisma of prophecy (1 Corinthians 12)', key: '', codes: [], what: 'You know where doubts will rise, and they never rise near you.' },
  { id: 'discernment', name: 'DISCERNING SPIRITS', siddhi: 'Discernment of spirits (1 Corinthians 12)', key: '', codes: [], what: 'A doubt you befriend with Vaśitā stays your friend twice as long.' },
  { id: 'odor', name: 'ODOUR OF SANCTITY', siddhi: 'The odour of sanctity, told of many Christian saints', key: '', codes: [], what: 'A sweet fragrance draws petals to you from far away.' },
  { id: 'kaivalya', name: 'KAIVALYA', siddhi: 'Kaivalya / āsavakkhaya · freedom itself, past every power (Yoga Sūtra 4; the sixth abhiññā)', key: '', codes: [], what: 'Nothing needs to rest any more: every power is ready at once.' },
];

/** What keeps a siddhi shrine out of easy reach, and which power gets you past it. */
export type ShrineGuard = 'hedge' | 'ice' | 'stone' | 'water' | 'boulders' | 'hidden' | 'none' | 'all';

export const SHRINES: { boon: BoonId; guard: ShrineGuard; tradition?: 'jain' | 'taoist' | 'sufi' | 'christian' }[] = [
  { boon: 'kamavasayita', guard: 'hedge' },
  { boon: 'parakaya', guard: 'stone' },
  { boon: 'svacchanda', guard: 'water' },
  { boon: 'devakrida', guard: 'hidden' },
  { boon: 'pratistambha', guard: 'ice' },
  { boon: 'aparanta', guard: 'boulders' },
  { boon: 'bhuvana', guard: 'hedge' },
  { boon: 'tara', guard: 'stone' },
  { boon: 'kurma', guard: 'water' },
  { boon: 'siddhadarsana', guard: 'none' },
  { boon: 'jvalana', guard: 'ice' },
  { boon: 'videha', guard: 'hidden' },
  { boon: 'bhutajaya', guard: 'boulders' },
  { boon: 'dibbacakkhu', guard: 'hedge' },
  { boon: 'flight', guard: 'stone' },
  { boon: 'sunmoon', guard: 'water' },
  { boon: 'dream', guard: 'hidden' },
  { boon: 'illusory', guard: 'ice' },
  { boon: 'phowa', guard: 'stone' },
  { boon: 'clearlight', guard: 'none' },
  { boon: 'bardo', guard: 'boulders' },
  { boon: 'lunggom', guard: 'hedge' },
  { boon: 'ausadhi', guard: 'hedge', tradition: 'jain' },
  { boon: 'carana', guard: 'water', tradition: 'jain' },
  { boon: 'aksina', guard: 'boulders', tradition: 'jain' },
  { boon: 'tejolesya', guard: 'stone', tradition: 'jain' },
  { boon: 'zhenren', guard: 'ice', tradition: 'taoist' },
  { boon: 'yufeng', guard: 'hedge', tradition: 'taoist' },
  { boon: 'neidan', guard: 'hidden', tradition: 'taoist' },
  { boon: 'wuwei', guard: 'none', tradition: 'taoist' },
  { boon: 'tayy', guard: 'stone', tradition: 'sufi' },
  { boon: 'firasa', guard: 'hidden', tradition: 'sufi' },
  { boon: 'rizq', guard: 'water', tradition: 'sufi' },
  { boon: 'baraka', guard: 'boulders', tradition: 'sufi' },
  { boon: 'healing', guard: 'ice', tradition: 'christian' },
  { boon: 'prophecy', guard: 'hedge', tradition: 'christian' },
  { boon: 'discernment', guard: 'hidden', tradition: 'christian' },
  { boon: 'odor', guard: 'none', tradition: 'christian' },
  { boon: 'kaivalya', guard: 'all' }, // appears beside the tree once every other siddhi is yours
];

export type Tradition = 'jain' | 'taoist' | 'sufi' | 'christian';

/** Shrine orb colour for each tradition (the Indic shrines are violet). */
export const TRADITION_COLOR: Record<Tradition, number> = { jain: 0xff6a4a, taoist: 0x3fd6a0, sufi: 0x2fc6e0, christian: 0xffd45a };

/** A temple for each tradition, with a keeper who tells its stories (as they are told). */
export const TEMPLES: { tradition: Tradition; name: string; keeper: string; lines: string[] }[] = [
  {
    tradition: 'jain',
    name: 'JAIN DERĀSAR',
    keeper: 'A Jain sādhvī in white',
    lines: [
      'A sādhvī in white, sweeping the path softly so no ant is hurt: “Welcome. We call the powers that come from austerity labdhis. Our books count twenty-eight of them.”',
      '“Gautama Svāmī, the first disciple of Mahāvīra, is said to have fed fifteen hundred hungry ascetics from one small bowl of rice pudding, and the bowl was still full. That is akṣīṇa-mahānasa.”',
      '“But the labdhis are not the goal. Non-violence to every living thing is. Four of these powers wait in shrines with red flames on this island.”',
    ],
  },
  {
    tradition: 'taoist',
    name: 'TAOIST HERMITAGE',
    keeper: 'An old Taoist hermit with a gourd',
    lines: [
      'An old hermit with a gourd at his belt, laughing: “Zhuangzi says the true person of old could climb high without fear, go into water without getting wet, and into fire without getting burnt.”',
      '“Liezi rode the wind for fifteen days at a time. Zhuangzi only teased him: he still needed the wind!”',
      '“The highest power is wu wei: doing without forcing, like water finding its way. Look for the jade-green shrines.”',
    ],
  },
  {
    tradition: 'sufi',
    name: 'SUFI KHĀNQĀH',
    keeper: 'A Sufi dervish in a tall felt hat',
    lines: [
      'A dervish in a tall felt hat, turning slowly: “The wonders of the friends of God we call karāmāt: gifts of His generosity, not proofs.”',
      '“It is told that for some saints the earth itself folded, so a journey of months took a single step. We call it ṭayy al-arḍ.”',
      '“Rābiʿa of Basra said she loved God not for paradise nor for fear of fire, only for Himself. That is greater than any wonder. Seek the turquoise shrines.”',
    ],
  },
  {
    tradition: 'christian',
    name: 'CHAPEL',
    keeper: 'A Franciscan friar in a brown habit',
    lines: [
      'A friar in a brown habit, with sparrows on his shoulders: “Saint Paul names gifts of the Spirit: wisdom, knowledge, faith, healing, miracles, prophecy, discerning spirits, tongues, and their interpretation.”',
      '“It is told that Joseph of Cupertino rose into the air in prayer, that Padre Pio was seen in two places at once, and that Francis of Assisi preached to the birds.”',
      '“But Paul also says: without love, all these are nothing. Look for the golden shrines.”',
    ],
  },
];

/** What Patra says about a guard the first time you meet one. */
export const GUARD_HINTS: Record<ShrineGuard, string> = {
  hedge: 'A siddhi shrine, ringed by a hedge. One good HOP (F)…',
  ice: 'A shrine sealed in ice. Light the fire inside you: TUMMO (J).',
  stone: 'A shrine walled in stone, with no door at all. W-BLINK (E), EARTH DIVE (K) or FLIGHT would get you in.',
  water: 'A shrine standing out on the water. You’ll need to be light enough to walk on it.',
  boulders: 'A shrine behind great boulders. Only a GIANT (X) could shove them.',
  hidden: '',
  none: '',
  all: 'The last shrine. It only opens for someone who holds every other siddhi.',
};

/** How a villager's trouble gets solved. */
export type Solve =
  | { kind: 'use'; power: AbilityId; at: [number, number]; r: number } // use this power near `at`
  | { kind: 'state'; state: 'giant' | 'bush'; at: [number, number]; r: number } // be like this near `at`
  | { kind: 'reach'; at: [number, number]; r: number } // get to `at` (somewhere hard to reach)
  | { kind: 'bells'; a: [number, number]; b: [number, number]; r: number }; // you on one bell, your second self on the other

export interface Villager {
  id: string;
  name: string;
  /** Robe colour. */
  color: number;
  pos: [number, number];
  /** Hidden until your Echo (or Seeing All) finds them. */
  hidden?: boolean;
  /** What they say when you meet them. */
  problem: string[];
  /** What they say once you've helped. */
  thanks: string[];
  solve: Solve;
  /** The power you need (for Patra's hint). */
  needs: AbilityId;
  boon: BoonId;
}

export const VILLAGERS: Villager[] = [
  {
    id: 'cowherd',
    name: 'GOPĀLA',
    color: 0x3d7bd9,
    pos: [-28, 8],
    problem: ['GOPĀLA, a cowherd boy: “My calf is stuck in the middle of a circle of doubts, and she’s too scared to move! Can you scare them off?”'],
    thanks: ['GOPĀLA: “She’s free! Thank you, thank you! Here, my grandmother taught me how to feel what others are thinking. Now you can too.”'],
    solve: { kind: 'use', power: 'pulse', at: [-26, 11], r: 4 },
    needs: 'pulse',
    boon: 'paracitta',
  },
  {
    id: 'grandmother',
    name: 'DĀDĪ',
    color: 0xc0c0d0,
    pos: [20, -8],
    problem: ['DĀDĪ, an old grandmother: “I dropped a bead from my mālā somewhere in this grass. My eyes aren’t what they were. If only it could call out to me…”'],
    thanks: ['DĀDĪ: “There it is! You heard it sing, didn’t you? Then you can learn to hear everything. Every bird, every bee… and every doubt sneaking up on you.”'],
    solve: { kind: 'use', power: 'echo', at: [23, -6], r: 5 },
    needs: 'echo',
    boon: 'ruta',
  },
  {
    id: 'potter',
    name: 'KUMHĀR',
    color: 0x9a5a2a,
    pos: [-5, 35],
    problem: ['KUMHĀR, the potter: “A great stone rolled down and blocked my kiln. Ten men couldn’t move it. My pots will never be fired!”'],
    thanks: ['KUMHĀR: “Like a feather in your hands! Let me teach you the opposite trick: how to be so heavy nothing can push you over.”'],
    solve: { kind: 'state', state: 'giant', at: [-3, 37], r: 2.6 },
    needs: 'size',
    boon: 'garima',
  },
  {
    id: 'fisher',
    name: 'MĪNĀ',
    color: 0x18a3a3,
    pos: [28, -33],
    problem: ['MĪNĀ, a fisher girl: “My net floated out into the middle of the river. It’s far too deep to swim! I’ll never get it back.”'],
    thanks: ['MĪNĀ: “You walked on the water! Wish for something, Ajita. Go on. Here, wishes really do come true now.”'],
    solve: { kind: 'reach', at: [30, -41], r: 1.6 },
    needs: 'lightness',
    boon: 'prakamya',
  },
  {
    id: 'pilgrim',
    name: 'YĀTRĪ',
    color: 0xe0a030,
    pos: [55, -8],
    problem: ['YĀTRĪ, a lost pilgrim: “I’ve walked in circles for three days. Which way is the Nāga tree? If only someone could see the whole island at once…”'],
    thanks: ['YĀTRĪ: “Now I see it! Let me give you what kept my ancestors on the road: the pole star. You’ll always know the way.”'],
    solve: { kind: 'use', power: 'farsight', at: [55, -8], r: 5 },
    needs: 'farsight',
    boon: 'dhruva',
  },
  {
    id: 'twins',
    name: 'LAVA & KUŚA',
    color: 0x8f5fd0,
    pos: [8, 38],
    problem: ['LAVA & KUŚA, twin bell-ringers: “The temple bells must ring at the very same moment, but our brother is away. One of us can’t be in two places!”'],
    thanks: ['LAVA & KUŚA: “Ding… DONG! Perfectly together! You must have a very strong body to be in two places. Here: may it become hard as diamond.”'],
    solve: { kind: 'bells', a: [2, 41], b: [14, 41], r: 1.3 },
    needs: 'twin',
    boon: 'kayasampat',
  },
  {
    id: 'weaver',
    name: 'TANTU',
    color: 0xd04a7a,
    pos: [-40, -12],
    problem: ['TANTU, the weaver: “A doubt startled me and I pulled the wrong thread. Three months of weaving, ruined in one moment. If only I could go back…”'],
    thanks: ['TANTU: “The thread is whole again! You turned back time itself. A doubt is only a frightened thing, you know. Ask it nicely and it will help you.”'],
    solve: { kind: 'use', power: 'rewind', at: [-40, -12], r: 4 },
    needs: 'rewind',
    boon: 'vasita',
  },
  {
    id: 'hermit',
    name: 'THE HIDDEN SIDDHA',
    color: 0xf2efe6,
    pos: [-50, -20],
    hidden: true,
    problem: ['A HIDDEN SIDDHA, who has sat here unseen for a hundred years: “Ah. Someone heard me. Not many do.”'],
    thanks: ['THE HIDDEN SIDDHA: “Here is the only gift worth having: knowing without reasoning. Your powers will need less rest now. Go well, Ajita.”'],
    solve: { kind: 'reach', at: [-50, -20], r: 2.4 },
    needs: 'echo',
    boon: 'pratibha',
  },
  {
    id: 'drummer',
    name: 'ḌHOLAKĪ',
    color: 0xb03030,
    pos: [38, 30],
    problem: ['ḌHOLAKĪ, a drummer who can’t sleep: “The doubts whisper all night. Not one moment of quiet in forty nights! Please, just a little silence…”'],
    thanks: ['ḌHOLAKĪ: “Ahhh… silence. I could cry. When you can sit in silence, nothing is good or bad any more. And no doubt can ever take everything from you.”'],
    solve: { kind: 'use', power: 'mauna', at: [38, 30], r: 5 },
    needs: 'mauna',
    boon: 'advandva',
  },
  {
    id: 'sadhu',
    name: 'HIMA-SĀDHU',
    color: 0x9fd0ff,
    pos: [0, -50],
    problem: ['HIMA-SĀDHU, a holy man frozen stiff on the north shore: “Brrr… I came to s-s-sit by the river, and the cold c-c-came to sit on me.”'],
    thanks: ['HIMA-SĀDHU: “Warm as a kitchen fire! I sat so long I forgot I was hungry. Now you’ll never be slowed down by hunger either.”'],
    solve: { kind: 'use', power: 'tummo', at: [0, -50], r: 4 },
    needs: 'tummo',
    boon: 'ksut',
  },
  {
    id: 'deer',
    name: 'HARIṆĪ',
    color: 0xc68a4a,
    pos: [-30, 30],
    problem: ['(A shy deer, HARIṆĪ, runs from you every time you come near. Patra whispers: “She’s afraid of people. But not of bushes…”)'],
    thanks: ['(HARIṆĪ steps up and nuzzles the little bush. Patra: “She trusts you now! When you’re a friend, even doubts give you more.”)'],
    solve: { kind: 'state', state: 'bush', at: [-30, 30], r: 3 },
    needs: 'kamarupa',
    boon: 'maitri',
  },
  {
    id: 'moles',
    name: 'MŪṢAKA',
    color: 0x7a6a5a,
    pos: [-20, -5],
    problem: ['MŪṢAKA, a mole: “My family is trapped on the other side of that rock wall, underground! Can anybody dig through rock?”'],
    thanks: ['MŪṢAKA: “You came up through the earth like a mole! Here, a little mole strength… well, more of an elephant’s strength.”'],
    solve: { kind: 'use', power: 'dive', at: [-20, -7], r: 3 },
    needs: 'dive',
    boon: 'hastibala',
  },
];

export function boonInfo(id: BoonId): BoonInfo {
  return BOONS.find((b) => b.id === id)!;
}

/** Boons held, from the villagers you've helped and the shrines you've reached. */
export function boonsFrom(helped: Iterable<string>, shrines: Iterable<string> = []): Set<BoonId> {
  const ids = new Set(helped);
  const found = new Set(shrines);
  return new Set([
    ...VILLAGERS.filter((v) => ids.has(v.id)).map((v) => v.boon),
    ...SHRINES.filter((sh) => found.has(sh.boon)).map((sh) => sh.boon),
  ]);
}

/** Kaivalya's shrine wakes only when every other siddhi boon is held. */
export function kaivalyaReady(boons: Set<BoonId>): boolean {
  return BOONS.every((b) => b.id === 'kaivalya' || boons.has(b.id));
}

/** Rest time of a power after use: halved by Pratibhā, gone with Kaivalya. */
export function cooldown(seconds: number, boons: Set<BoonId>): number {
  if (boons.has('kaivalya')) return 0;
  return boons.has('pratibha') ? seconds / 2 : seconds;
}

/** Is the trouble fixed this frame? `used` = powers pressed this frame. */
export function isSolved(
  s: Solve,
  at: { x: number; z: number; size: 'normal' | 'tiny' | 'giant'; bush: boolean; twin: { x: number; z: number } | null; used: Set<AbilityId> },
  scale: number
): boolean {
  const near = (p: [number, number], r: number, x = at.x, z = at.z) => Math.hypot(x - p[0] * scale, z - p[1] * scale) < r;
  switch (s.kind) {
    case 'use':
      return at.used.has(s.power) && near(s.at, s.r);
    case 'state':
      return (s.state === 'giant' ? at.size === 'giant' : at.bush) && near(s.at, s.r);
    case 'reach':
      return near(s.at, s.r);
    case 'bells': {
      if (!at.twin) return false;
      const t = at.twin;
      return (near(s.a, s.r) && near(s.b, s.r, t.x, t.z)) || (near(s.b, s.r) && near(s.a, s.r, t.x, t.z));
    }
  }
}
