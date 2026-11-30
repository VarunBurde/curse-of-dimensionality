/**
 * The Siddhi Codex: every named power from the lists the game draws on, and which power in the
 * game embodies it (an island power or a boon). Many old names describe the same gift, so several
 * entries can point to one power. Told as the traditions tell them, not as proven fact.
 */
import type { AbilityId } from './OverworldRules';
import type { BoonId } from './Villagers';

export interface CodexEntry {
  name: string;
  gloss: string;
  /** The game power that embodies it. */
  power: AbilityId | BoonId;
}

export interface CodexList {
  title: string;
  source: string;
  entries: CodexEntry[];
}

const e = (name: string, gloss: string, power: AbilityId | BoonId): CodexEntry => ({ name, gloss, power });

export const CODEX: CodexList[] = [
  {
    title: 'THE EIGHT GREAT SIDDHIS',
    source: 'Bhāgavata Purāṇa 11.15 (some lists swap in garimā or kāmāvasāyitā)',
    entries: [
      e('Aṇimā', 'as small as an atom', 'size'),
      e('Mahimā', 'as large as a mountain', 'size'),
      e('Laghimā', 'weightless', 'lightness'),
      e('Garimā', 'as heavy as a mountain', 'garima'),
      e('Prāpti', 'reaching anywhere', 'fold'),
      e('Prākāmya', 'every wish fulfilled', 'prakamya'),
      e('Īśitā', 'lordship over the elements', 'petalwind'),
      e('Vaśitā', 'beings do as you ask', 'vasita'),
      e('Kāmāvasāyitā', 'desire itself fulfilled', 'kamavasayita'),
    ],
  },
  {
    title: 'THE TEN LESSER SIDDHIS',
    source: 'Bhāgavata Purāṇa 11.15',
    entries: [
      e('Anūrmimattva', 'no hunger, thirst or tiredness', 'anurmi'),
      e('Dūra-śravaṇa', 'hearing from afar', 'echo'),
      e('Dūra-darśana', 'seeing from afar', 'farsight'),
      e('Manojava', 'moving as fast as thought', 'dash'),
      e('Kāma-rūpa', 'taking any form', 'kamarupa'),
      e('Para-kāya-praveśa', 'entering another body', 'parakaya'),
      e('Svacchanda-mṛtyu', 'leaving the body at will', 'svacchanda'),
      e('Devānāṃ saha krīḍā', 'watching the gods at play', 'devakrida'),
      e('Yathā-saṅkalpa-saṃsiddhi', 'what you resolve comes true', 'timefold'),
      e('Ājñā-apratihatā gati', 'a command nothing can block', 'pulse'),
    ],
  },
  {
    title: 'THE FIVE MINOR SIDDHIS',
    source: 'Bhāgavata Purāṇa 11.15',
    entries: [
      e('Trikāla-jñatva', 'knowing past, present and future', 'rewind'),
      e('Advandva', 'beyond heat and cold, pleasure and pain', 'advandva'),
      e('Para-citta-jñāna', 'knowing other minds', 'paracitta'),
      e('Pratiṣṭambha', 'checking fire, sun, water and poison', 'pratistambha'),
      e('Aparājaya', 'never conquered', 'ward'),
    ],
  },
  {
    title: 'THE VIBHŪTIS',
    source: 'Patañjali’s Yoga Sūtra, book 3 (numbering differs between editions)',
    entries: [
      e('Atītānāgata-jñāna', 'knowing past and future', 'rewind'),
      e('Sarva-bhūta-ruta-jñāna', 'understanding every creature’s sounds', 'ruta'),
      e('Pūrva-jāti-jñāna', 'knowing former births', 'recall'),
      e('Para-citta-jñāna', 'knowing other minds', 'paracitta'),
      e('Antardhāna', 'vanishing from sight', 'blink'),
      e('Aparānta-jñāna', 'knowing when the end will come', 'aparanta'),
      e('Maitrī-bala', 'the strength of friendliness', 'maitri'),
      e('Hasti-bala', 'the strength of an elephant', 'hastibala'),
      e('Sūkṣma-vyavahita-viprakṛṣṭa-jñāna', 'knowing the subtle, hidden and far', 'seeall'),
      e('Bhuvana-jñāna', 'knowing the worlds, through the sun', 'bhuvana'),
      e('Tārā-vyūha-jñāna', 'knowing the order of the stars, through the moon', 'tara'),
      e('Dhruva-gati-jñāna', 'knowing their motion, through the pole star', 'dhruva'),
      e('Kāya-vyūha-jñāna', 'knowing the body’s order, through the navel', 'twin'),
      e('Kṣut-pipāsā-nivṛtti', 'ending hunger and thirst', 'ksut'),
      e('Kūrma-nāḍī sthairya', 'perfect steadiness', 'kurma'),
      e('Siddha-darśana', 'seeing the perfected ones', 'siddhadarsana'),
      e('Prātibha', 'intuition', 'pratibha'),
      e('Para-śarīrāveśa', 'entering another body', 'parakaya'),
      e('Udāna-jaya', 'rising, through the upward breath', 'leap'),
      e('Samāna-jaya / jvalana', 'radiance, through the balancing breath', 'jvalana'),
      e('Divya-śrotra', 'divine hearing', 'echo'),
      e('Ākāśa-gamana', 'moving through space', 'hop'),
      e('Mahā-videhā', 'the great bodiless state', 'videha'),
      e('Bhūta-jaya', 'mastery of the elements', 'bhutajaya'),
      e('Kāya-sampat', 'a body of grace and diamond strength', 'kayasampat'),
      e('Indriya-jaya', 'mastery of the senses', 'mauna'),
      e('Nirmāṇa-citta', 'minds and bodies made at will (book 4)', 'twin'),
      e('Kaivalya', 'aloneness, freedom itself (book 4)', 'kaivalya'),
    ],
  },
  {
    title: 'THE SIX ABHIÑÑĀ AND THE IDDHIS',
    source: 'The Buddha’s higher knowledges (Pāli Canon)',
    entries: [
      e('Becoming many', 'one becomes many, many become one', 'twin'),
      e('Invisibility', 'appearing and vanishing', 'blink'),
      e('Through walls', 'passing through walls and mountains', 'blink'),
      e('Diving into earth', 'as if it were water', 'dive'),
      e('Walking on water', 'as if it were earth', 'lightness'),
      e('Flying cross-legged', 'like a bird through the sky', 'flight'),
      e('Touching sun and moon', 'with the hand', 'sunmoon'),
      e('Dibba-sota', 'the divine ear', 'echo'),
      e('Ceto-pariya-ñāṇa', 'knowing other minds', 'paracitta'),
      e('Pubbe-nivāsānussati', 'remembering former lives', 'recall'),
      e('Dibba-cakkhu', 'the divine eye', 'dibbacakkhu'),
      e('Āsavakkhaya', 'the end of the taints, liberation', 'kaivalya'),
    ],
  },
  {
    title: 'THE SIX YOGAS OF NĀROPA AND TIBETAN PRACTICES',
    source: 'Tibetan Buddhism',
    entries: [
      e('Tummo', 'inner fire', 'tummo'),
      e('Gyulü', 'the illusory body', 'illusory'),
      e('Milam', 'dream yoga', 'dream'),
      e('Ösel', 'clear light', 'clearlight'),
      e('Phowa', 'sending the mind out of the body', 'phowa'),
      e('Bardo', 'the passage between', 'bardo'),
      e('Lung-gom', 'the trance-runner’s wind', 'lunggom'),
      e('Jalü', 'the rainbow body', 'rainbow'),
    ],
  },
  {
    title: 'THE TWENTY-EIGHT LABDHIS',
    source: 'Jainism, after Nemicandra’s Pravacanasāroddhāra (other texts count 24, 64 or 69; spellings vary)',
    entries: [
      e('Āmarśauṣadhi', 'healing by touch', 'ausadhi'),
      e('Vipruḍauṣadhi', 'healing drops', 'ausadhi'),
      e('Khelauṣadhi', 'healing breath', 'ausadhi'),
      e('Jallauṣadhi', 'healing in the body’s very dust', 'ausadhi'),
      e('Sarvauṣadhi', 'every part of the body heals', 'ausadhi'),
      e('Sambhinna-śrotas', 'every sense can hear', 'ruta'),
      e('Avadhi-jñāna', 'clairvoyance', 'farsight'),
      e('Ṛjumati', 'simple mind-reading', 'paracitta'),
      e('Vipulamati', 'deep mind-reading', 'paracitta'),
      e('Cāraṇa', 'walking through the sky and on threads of light', 'carana'),
      e('Āśīviṣa', 'a word as potent as a serpent’s bite', 'tejolesya'),
      e('Kevala-jñāna', 'omniscience', 'kaivalya'),
      e('Gaṇadhara', 'the chief disciple’s gift', 'recall'),
      e('Pūrvadhara', 'holding the ancient scriptures in mind', 'recall'),
      e('Arhat', 'the worthy one', 'kaivalya'),
      e('Cakravartin', 'the strength of a world-ruler', 'hastibala'),
      e('Baladeva', 'the strength of Baladeva', 'hastibala'),
      e('Vāsudeva', 'the strength of Vāsudeva', 'hastibala'),
      e('Kṣīra-madhu-sarpir-āsrava', 'words that flow like milk, honey and ghee', 'maitri'),
      e('Koṣṭha-buddhi', 'a memory like a granary', 'recall'),
      e('Padānusāri', 'knowing the whole from one word', 'pratibha'),
      e('Bīja-buddhi', 'knowing the tree from its seed', 'pratibha'),
      e('Tejoleśyā', 'fiery energy', 'tejolesya'),
      e('Āhāraka', 'a projected body sent to ask a question', 'bilocate'),
      e('Śītaleśyā', 'cooling energy', 'mauna'),
      e('Vaikriya', 'transforming the body', 'kamarupa'),
      e('Akṣīṇa-mahānasa', 'the kitchen that never runs out', 'aksina'),
      e('Pulāka', 'a power that could crush an army', 'garima'),
    ],
  },
  {
    title: 'TAOIST POWERS OF THE IMMORTALS',
    source: 'Zhuangzi, Liezi, the Daodejing and later Daoist lore',
    entries: [
      e('Zhenren', 'the true person, unburnt by fire, unwet by water', 'zhenren'),
      e('Yufeng', 'riding the wind, like Liezi', 'yufeng'),
      e('Neidan', 'the inner golden elixir', 'neidan'),
      e('Wu wei', 'effortless action', 'wuwei'),
      e('Chengyun', 'riding the clouds', 'flight'),
      e('Yinxing', 'making the body unseen', 'videha'),
      e('Fenshen', 'dividing the body in two', 'twin'),
      e('Suodi', 'contracting the earth to shorten a road', 'fold'),
      e('Shijie', 'release from the corpse', 'rainbow'),
      e('Bigu', 'living without grain', 'anurmi'),
    ],
  },
  {
    title: 'KARĀMĀT OF THE SUFI SAINTS',
    source: 'Sufi tradition (al-Qushayrī, al-Taftāzānī and others)',
    entries: [
      e('Ṭayy al-arḍ', 'the folding of the earth', 'tayy'),
      e('Kashf', 'unveiling the hidden', 'seeall'),
      e('Firāsa', 'insight that reads hearts', 'firasa'),
      e('Rizq', 'provision in time of need', 'rizq'),
      e('Baraka', 'blessing that flows', 'baraka'),
      e('Walking on water', 'told of many saints', 'lightness'),
      e('Walking in the air', 'told of Jaʿfar ibn Abī Ṭālib', 'flight'),
      e('Being in two places', 'bilocation', 'bilocate'),
      e('Unharmed by fire', 'the fire made cool', 'pratistambha'),
      e('Knowing the secrets of hearts', 'reading the heart', 'paracitta'),
    ],
  },
  {
    title: 'GIFTS OF THE SPIRIT AND THE MYSTICS',
    source: '1 Corinthians 12:8–10, and the lives of Christian saints',
    entries: [
      e('Word of wisdom', '', 'pratibha'),
      e('Word of knowledge', '', 'recall'),
      e('Faith', 'that moves mountains', 'bhutajaya'),
      e('Gifts of healing', '', 'healing'),
      e('Working of miracles', '', 'prakamya'),
      e('Prophecy', '', 'prophecy'),
      e('Discerning of spirits', '', 'discernment'),
      e('Tongues', '', 'ruta'),
      e('Interpretation of tongues', '', 'ruta'),
      e('Levitation', 'told of Joseph of Cupertino', 'flight'),
      e('Bilocation', 'told of Padre Pio and Anthony of Padua', 'bilocate'),
      e('Inedia', 'living without food', 'anurmi'),
      e('Odour of sanctity', '', 'odor'),
      e('Speaking with creatures', 'told of Francis of Assisi', 'maitri'),
    ],
  },
];

export const CODEX_SIZE = CODEX.reduce((n, l) => n + l.entries.length, 0);

/** Patra's pages: one per list, with ✓ for each siddhi you already embody. */
export function codexPages(holds: (power: string) => boolean): string[] {
  const total = CODEX.reduce((n, l) => n + l.entries.filter((x) => holds(x.power)).length, 0);
  return [
    `THE SIDDHI CODEX · ${total} of ${CODEX_SIZE} named siddhis are yours. Many old names describe the same gift, so one power can answer to several.`,
    ...CODEX.map((l) => {
      const got = l.entries.filter((x) => holds(x.power)).length;
      return `${l.title} (${got}/${l.entries.length}) · ${l.source}: ${l.entries.map((x) => `${holds(x.power) ? '✓' : '·'} ${x.name}`).join(', ')}`;
    }),
  ];
}
