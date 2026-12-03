import type { StorageLike } from './ProgressStore';

/**
 * One siddhi for every stage of every dimension: 12 dimensions × 10 stages = 120 siddhis, each
 * named once. Each dimension's ten are drawn from the old lists (Bhāgavata Purāṇa 11.15, Yoga
 * Sūtra 3, the abhiññā, Nāropa, the Jain labdhis, Taoist, Sufi and Christian lore; see the Codex)
 * and chosen to fit what that dimension is about: sound and stillness at the point, speed along the
 * line, form on the page, the body in 3D, many selves along W, time, choice, possible worlds,
 * matter, law, the hidden and the subtle, and freedom itself at 11D.
 *
 * In co-op every dimension has ten stages, and each stage gives its siddhi. Played alone, a world
 * has fewer stages, so its ten siddhis are shared out over the stages it has (all ten by the end).
 * Told as the traditions tell them, not as proven fact.
 */

export interface StageSiddhi {
  name: string;
  gloss: string;
  source: string;
}

const BH = 'Bhāgavata Purāṇa 11.15';
const YS = 'Yoga Sūtra 3';
const PALI = 'the abhiññā (Pāli Canon)';
const TIB = 'Tibetan practice';
const JAIN = 'the Jain labdhis';
const TAO = 'Taoist lore';
const SUFI = 'Sufi karāmāt';
const CHR = 'Christian charisms';

const s = (name: string, gloss: string, source: string): StageSiddhi => ({ name, gloss, source });

export const SIDDHIS_PER_DIMENSION = 10;

/** [dimension][stage] → its siddhi. */
export const STAGE_SIDDHIS: StageSiddhi[][] = [
  // 0D · the point: sound, stillness, the command that nothing blocks
  [
    s('Ājñā-apratihatā gati', 'a command nothing can block', BH),
    s('Divya-śrotra', 'divine hearing', YS),
    s('Indriya-jaya', 'mastery of the senses', YS),
    s('Kūrma-nāḍī sthairya', 'perfect steadiness', YS),
    s('Śītaleśyā', 'cooling energy', JAIN),
    s('Wu wei', 'effortless action', TAO),
    s('Mauna', 'teaching in silence, as Ramaṇa Maharṣi did', 'the lives of saints'),
    s('Ösel', 'the clear light', TIB),
    s('Samāna-jaya', 'radiance, through the balancing breath', YS),
    s('Aparājaya', 'never conquered: the root of your name, Ajita', BH),
  ],
  // 1D · the line: echoes, speed, the thread
  [
    s('Dūra-śravaṇa', 'hearing from afar', BH),
    s('Dibba-sota', 'the divine ear', PALI),
    s('Sambhinna-śrotas', 'every sense can hear', JAIN),
    s('Sarva-bhūta-ruta-jñāna', 'understanding every creature’s sounds', YS),
    s('Padānusāri', 'knowing the whole from one word', JAIN),
    s('Interpretation of tongues', 'hearing the meaning inside the sound', CHR),
    s('Cāraṇa', 'walking on threads of light', JAIN),
    s('Lung-gom', 'the trance-runner’s wind', TIB),
    s('Tummo', 'the inner fire of Milarepa', TIB),
    s('Manojava', 'moving as fast as thought', BH),
  ],
  // 2D · the page: form, folding, reaching
  [
    s('Kāma-rūpa', 'taking any form', BH),
    s('Vaikriya', 'transforming the body', JAIN),
    s('Gyulü', 'the illusory body', TIB),
    s('Para-kāya-praveśa', 'entering another body', BH),
    s('Bīja-buddhi', 'knowing the tree from its seed', JAIN),
    s('Firāsa', 'insight that reads hearts', SUFI),
    s('Suodi', 'contracting the earth to shorten a road', TAO),
    s('Ṭayy al-arḍ', 'the folding of the earth', SUFI),
    s('Prāpti', 'reaching any place at once', BH),
    s('Ākāśa-gamana', 'stepping into the sky', YS),
  ],
  // 3D · the body: small, great, heavy, strong, unseen
  [
    s('Aṇimā', 'as small as an atom', BH),
    s('Mahimā', 'as large as a mountain', BH),
    s('Garimā', 'as heavy as a mountain', BH),
    s('Hasti-bala', 'the strength of an elephant', YS),
    s('Kāya-sampat', 'a body of grace and diamond strength', YS),
    s('Cakravartin', 'the strength of a world-ruler', JAIN),
    s('Bigu', 'living without grain', TAO),
    s('Anūrmimattva', 'no hunger, thirst or tiredness', BH),
    s('Through walls', 'passing through walls and mountains', PALI),
    s('Antardhāna', 'vanishing from sight', YS),
  ],
  // 4D · W: many selves, far sight, and the Tesseract that opens onto every world
  [
    s('Kāya-vyūha', 'many bodies at once', YS),
    s('Becoming many', 'one becomes many, many become one', PALI),
    s('Fenshen', 'dividing the body in two', TAO),
    s('Nirmāṇa-citta', 'minds and bodies made at will', 'Yoga Sūtra 4'),
    s('Āhāraka', 'a projected body sent to ask a question', JAIN),
    s('Bilocation', 'being in two places at once, as told of Pranabananda', 'the lives of saints'),
    s('Avadhi-jñāna', 'clairvoyance', JAIN),
    s('Dūra-darśana', 'seeing from afar', BH),
    s('Dibba-cakkhu', 'the divine eye', PALI),
    s('Bhuvana-jñāna', 'knowing all the worlds: the Tesseract’s gift', YS),
  ],
  // 5D · time
  [
    s('Atītānāgata-jñāna', 'knowing past and future', YS),
    s('Aparānta-jñāna', 'knowing when the end will come', YS),
    s('Pubbe-nivāsānussati', 'remembering former lives', PALI),
    s('Pūrvadhara', 'holding the ancient scriptures in mind', JAIN),
    s('Koṣṭha-buddhi', 'a memory like a granary', JAIN),
    s('Word of knowledge', 'knowing what was and is', CHR),
    s('Prophecy', 'seeing what will be', CHR),
    s('Svacchanda-mṛtyu', 'leaving the body at the time you choose', BH),
    s('Yathā-saṅkalpa-saṃsiddhi', 'what you resolve comes true', BH),
    s('Trikāla-jñatva', 'knowing past, present and future', BH),
  ],
  // 6D · branches: choices, minds, discernment
  [
    s('Ṛjumati', 'simple mind-reading', JAIN),
    s('Vipulamati', 'deep mind-reading', JAIN),
    s('Ceto-pariya-ñāṇa', 'knowing other minds', PALI),
    s('Para-citta-jñāna', 'knowing what another heart is choosing', BH),
    s('Knowing the secrets of hearts', 'reading the heart', SUFI),
    s('Discerning of spirits', 'telling true from false', CHR),
    s('Kashf', 'unveiling the hidden', SUFI),
    s('Gaṇadhara', 'the chief disciple’s gift', JAIN),
    s('Word of wisdom', 'the right word at the fork', CHR),
    s('Prātibha', 'intuition: the flash that sees the whole tree', YS),
  ],
  // 7D · possible worlds: dreams, passages, wishes
  [
    s('Milam', 'dream yoga', TIB),
    s('Bardo', 'the passage between', TIB),
    s('Phowa', 'sending the mind out of the body', TIB),
    s('Walking on water', 'as if it were earth', PALI),
    s('Zhenren', 'the true person, unburnt by fire, unwet by water', TAO),
    s('Rizq', 'provision in time of need', SUFI),
    s('Akṣīṇa-mahānasa', 'the kitchen that never runs out', JAIN),
    s('Working of miracles', 'what could be, made so', CHR),
    s('Kāmāvasāyitā', 'desire itself fulfilled', BH),
    s('Prākāmya', 'every wish fulfilled', BH),
  ],
  // 8D · matter: fire, elements, sun and moon
  [
    s('Neidan', 'the inner golden elixir', TAO),
    s('Tejoleśyā', 'fiery energy', JAIN),
    s('Āśīviṣa', 'a word as potent as a serpent’s bite', JAIN),
    s('Pulāka', 'a power that could crush an army', JAIN),
    s('Pratiṣṭambha', 'checking fire, sun, water and poison', BH),
    s('Unharmed by fire', 'the fire made cool', SUFI),
    s('Faith', 'that moves mountains', CHR),
    s('Touching sun and moon', 'with the hand', PALI),
    s('Bhūta-jaya', 'mastery of the elements', YS),
    s('Īśitā', 'lordship over the elements', BH),
  ],
  // 9D · law: lightness, flight, the order of the stars
  [
    s('Udāna-jaya', 'rising, through the upward breath', YS),
    s('Diving into earth', 'as if it were water', PALI),
    s('Flying cross-legged', 'like a bird through the sky', PALI),
    s('Yufeng', 'riding the wind, like Liezi', TAO),
    s('Chengyun', 'riding the clouds', TAO),
    s('Levitation', 'told of Joseph of Cupertino', CHR),
    s('Walking in the air', 'told of Jaʿfar ibn Abī Ṭālib', SUFI),
    s('Tārā-vyūha-jñāna', 'knowing the order of the stars', YS),
    s('Dhruva-gati-jñāna', 'knowing their motion, through the pole star', YS),
    s('Laghimā', 'becoming weightless', BH),
  ],
  // 10D · the hidden, curled and subtle
  [
    s('Siddha-darśana', 'seeing the perfected ones', YS),
    s('Devānāṃ saha krīḍā', 'watching the gods at play', BH),
    s('Mahā-videhā', 'the great bodiless state', YS),
    s('Kṣut-pipāsā-nivṛtti', 'ending hunger and thirst', YS),
    s('Advandva', 'beyond heat and cold, pleasure and pain', BH),
    s('Maitrī-bala', 'the strength of friendliness', YS),
    s('Speaking with creatures', 'told of Francis of Assisi', CHR),
    s('Kṣīra-madhu-sarpir-āsrava', 'words that flow like milk, honey and ghee', JAIN),
    s('Gifts of healing', 'the hidden made whole', CHR),
    s('Sūkṣma-vyavahita-viprakṛṣṭa-jñāna', 'knowing the subtle, the hidden and the far', YS),
  ],
  // 11D · the ocean of universes: blessing, light, freedom
  [
    s('Baraka', 'blessing that flows', SUFI),
    s('Āmarśauṣadhi', 'healing by touch', JAIN),
    s('Sarvauṣadhi', 'every part of the body heals', JAIN),
    s('Odour of sanctity', 'a fragrance where the holy have been', CHR),
    s('Shijie', 'release from the corpse', TAO),
    s('Jalü', 'the rainbow body', TIB),
    s('Arhat', 'the worthy one', JAIN),
    s('Kevala-jñāna', 'omniscience', JAIN),
    s('Āsavakkhaya', 'the end of the taints, liberation', PALI),
    s('Kaivalya', 'aloneness, freedom itself', 'Yoga Sūtra 4'),
  ],
];

export const STAGE_SIDDHI_COUNT = STAGE_SIDDHIS.reduce((n, d) => n + d.length, 0);

export function stageSiddhi(dimension: number, stage: number): StageSiddhi | null {
  return STAGE_SIDDHIS[dimension]?.[stage] ?? null;
}

/**
 * How many of a dimension's ten siddhis are yours after `solved` of its `total` stages
 * (co-op: total is 10, so one per stage; alone: shared out evenly). Breaking out gives them all.
 */
export function siddhisEarned(solved: number, total: number, completed: boolean): number {
  if (completed) return SIDDHIS_PER_DIMENSION;
  if (total <= 0) return 0;
  const k = Math.max(0, Math.min(total, solved));
  return Math.min(SIDDHIS_PER_DIMENSION, Math.floor((k * SIDDHIS_PER_DIMENSION) / total));
}

const KEY = 'cod.stageSiddhis.v1';

/** The stage siddhis you hold, kept between visits ("dimension:stage" ids). */
export class StageSiddhiStore {
  private held = new Set<string>();

  constructor(private readonly storage: StorageLike | null) {
    try {
      const raw = storage?.getItem(KEY);
      const list = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') this.held.add(id);
    } catch {
      /* a broken save just starts empty */
    }
  }

  has(dimension: number, stage: number): boolean {
    return this.held.has(`${dimension}:${stage}`);
  }

  count(): number {
    return this.held.size;
  }

  countIn(dimension: number): number {
    let n = 0;
    for (let i = 0; i < SIDDHIS_PER_DIMENSION; i++) if (this.has(dimension, i)) n += 1;
    return n;
  }

  /** Gives every siddhi of this dimension up to (not including) `upTo`. Returns the new ones. */
  grantUpTo(dimension: number, upTo: number): StageSiddhi[] {
    const fresh: StageSiddhi[] = [];
    const end = Math.min(SIDDHIS_PER_DIMENSION, upTo);
    for (let i = 0; i < end; i++) {
      const sid = stageSiddhi(dimension, i);
      if (!sid || this.has(dimension, i)) continue;
      this.held.add(`${dimension}:${i}`);
      fresh.push(sid);
    }
    if (fresh.length > 0) {
      try {
        this.storage?.setItem(KEY, JSON.stringify([...this.held]));
      } catch {
        /* storage can be full or blocked; the run still has them */
      }
    }
    return fresh;
  }
}
