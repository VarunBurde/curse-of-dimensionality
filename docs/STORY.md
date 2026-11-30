# Ajita: The Kind One Who Forgot

The story script for *Curse of Dimensionality*. The words Patra speaks in the game are all in
`src/overworld/GuideScript.ts`; this file is the outline.

## Premise

A man wakes on a small island beneath a Nāga tree that hasn't flowered in an age. He is **Ajita**
("the unconquered"). Nobody has told him yet, but he is the one who will become **Maitreya**, the
kind one: the next and last Buddha of this age, foretold to wake beneath a flowering Nāga tree.

He can't be kind to every small creature until he remembers what being small is like. So he
borrows smaller bodies, comes home to his own, and then grows beyond it.

**Patra**, a glowing leaf of the Nāga tree, is his guide. She flits around him, chimes when she
has something to say, darts off to point at the next goal, and answers questions when you press **G**.

## The journey: one island, eight gates

The island is big (radius ~63 m, about twice what it was). It has eight gates, four caskets, and eight
**memory stones**, one for each world. A stone stays asleep until you have walked its world. After that,
Patra reads it aloud the first time you come close (`MEMORY_STONES` in `GuideScript.ts`).

Every dimension gives **three powers**, and a secret **12D** gate gives two more: 26 in all. Each power is
a **siddhi** taken from one of these sources:
- **Bhāgavata Purāṇa 11.15:** the eight great siddhis, plus the ten lesser and five minor ones
- **Patañjali's Yoga Sūtra, book 3:** the vibhūtis
- **The Buddhist abhiññā:** the "higher knowledges"
- **The Tibetan Six Yogas of Nāropa**
- **The lives of saints**, told the way devotees and old books tell them

One power from each world is the key to the next gate. The others help you get around the island, or open secrets.

| Gate | World | Powers (key) · source |
|---|---|---|
| 0D | Bindu | Nāda Pulse (SPACE) · *ājñā-apratihatā gati*; Om Ward (B) · *aparājaya*; **Mauna** (U) · Ramaṇa Maharṣi's silence |
| 1D | Thread | Echo (Q) · *dūra-śravaṇa*; Thread Dash (SHIFT) · *manojava*; **Tummo** (J) · Milarepa's inner fire, melts the ice casket |
| 2D | Flatland | Hop (F) · *ākāśa-gamana*; Page Fold (P) · *prāpti*; **Kāma-rūpa** (L) · become a bush (Shirdi Sai Baba's "that dog was me") |
| 3D | Monolith | Tiny/Giant (Z/X) · *aṇimā & mahimā*; W-Blink (E) · *antardhāna*; **Anūrmimattva** (always on) · Giri Bala, walk faster |
| 4D | Tesseract | Second Self (C) · *kāya-vyūha*; Far Sight (O) · *dūra-darśana*; **Bilocation** (Y) · Pranabananda / Neem Karoli Baba, swap with your second self |
| 5D–6D | Loom | Fold Time (T) · *yathā-saṅkalpa*; Rewind (R) · *trikāla-jñatva*; **Past-life Recall** (I) · the Buddha's first watch, Patra flies to what you haven't found |
| 7D–9D | Law-Fold | Lightness · *laghimā*; Long Leap · *udāna-jaya*; **Earth Dive** (K) · iddhi, pass under walls, rocks and trees |
| 10D–11D | Breath | Seeing All · *sūkṣma…-jñāna*; Petal Wind · *īśitā*; **Rainbow Body** · *jalü*, Ajita dissolves into light at the finale |
| 12D (secret) | the twelfth direction (F-theory) | **Divine Touch** · doubts turn into petals; **Samādhi** (0) · sit and breathe, hearts return (both after Neem Karoli Baba) |

**Saint stones.** Eleven stones each wake when you hold the power their person inspired. The people are
Ramaṇa, Milarepa, Shirdi Sai Baba, Giri Bala, Pranabananda, the Buddha, Trailaṅga Svāmī, Bhaduri Mahasaya,
Gandha Bābā, the Tibetan rainbow-body yogis, and Neem Karoli Bābā (`SAINT_STONES`). Their stories are told
as stories ("it is said…"), not as fact.

Which stones have spoken, and whether the twelfth gate was walked, are saved in the browser (`cod.islandMemory`).
The 12D powers come back only once a run's tree is in flower again.

**The twelfth gate** appears on the south shore once the tree flowers. Inside there is no puzzle. Walking it
grants the 12D powers and adds a line to the finale: "the powers are just toys on the road. The road is love."

Borrowing the bodies of a point, a worm and a flatworm is itself an old siddhi: *para-kāya-praveśa*, entering
another body (Bhāgavata 11.15, Yoga Sūtra 3). Both texts also warn that siddhis are distractions on the way to
liberation, and that is why the story ends in kindness, not in power.

The powers also open secrets: a hedge-ringed casket (Hop), a ring of boulders (Giant), a casket
hidden in the grass (Echo, or Seeing All), and one across the river (Lightness).

## Villagers and siddhi shrines (61 siddhis in all)

The island is about 2.6× its original width (radius ~86 m). Its landmarks are laid out in `L` units, so
they spread out with it.

**Twelve villagers** (`src/overworld/Villagers.ts`) each have one trouble that one power fixes, and each
gives a boon siddhi:

| Villager | Trouble · power | Boon siddhi |
|---|---|---|
| Gopāla, cowherd | calf trapped by doubts · Nāda Pulse | Para-citta-jñāna: doubts on your map |
| Dādī, grandmother | lost mālā bead · Echo | Sarva-bhūta-ruta-jñāna: doubts chase slower |
| Kumhār, potter | stone on the kiln · Giant | Garimā: no knock-back |
| Mīnā, fisher girl | net out on the river · Lightness | Prākāmya (1): wish up petals |
| Yātrī, pilgrim | lost · Far Sight | Dhruva: map line to your goal |
| Lava & Kuśa | two bells at once · Second Self | Kāya-sampat: longer safety after a hit |
| Tantu, weaver | broken thread · Rewind | Vaśitā (2): a doubt fights for you |
| A hidden siddha | can't be seen · Echo | Pratibhā: powers rest half as long |
| Ḍholakī, drummer | no silence · Mauna | Advandva: last heart can't be taken |
| Hima-sādhu | frozen · Tummo | Kṣut-pipāsā-nivṛtti: longer dash |
| Hariṇī, deer | too shy · Kāma-rūpa | Maitrī-bala: double petals from doubts |
| Mūṣaka, mole | family behind rock · Earth Dive | Hasti-bala: wider pulse |

**Twenty-three siddhi shrines** are placed the same way every visit (seeded) all over the island. Each is
guarded by something you need a power to get past:
- **hedge:** Hop
- **ice:** Tummo
- **closed stone ring:** Blink, Earth Dive or Flight
- **river:** Lightness or Flight
- **boulders:** Giant or Bhūta-jaya
- **hidden:** Echo, Seeing All or Siddha-darśana

The shrines cover the rest of the classical lists:
- **Bhāgavata 11.15:** kāmāvasāyitā, para-kāya-praveśa (3), svacchanda-mṛtyu, devānāṃ saha krīḍā, pratiṣṭambha
- **Yoga Sūtra 3:** aparānta-jñāna, bhuvana-jñāna, tārā-vyūha, kūrma-nāḍī, siddha-darśana, jvalana, mahā-videhā (5), bhūta-jaya
- **Abhiññā:** the divine eye, flight (6), touching the sun and moon
- **Six Yogas of Nāropa:** dream yoga (7), illusory body, phowa (4, sends you straight into a world), clear light, bardo
- **Tibetan practice:** lung-gom
- **Kaivalya:** the last shrine, beside the tree. It only appears when every other boon is yours, and with it nothing needs to rest.

The 26 world powers, the 12 villager boons and the 23 shrine boons make 61 siddhis (77 with the four traditions below). The HUD counts them.
Helped villagers and found shrines are saved in the browser (`cod.islandMemory`). They stay with you across runs.

**Choosing powers:** click any power at the top right to use it. You can also scroll, or press `,` and `.`, to
pick one, then left-click anywhere to use it. Boons with keys sit in a row under the power grid.

### Four more traditions: Jain, Taoist, Sufi, Christian

Each tradition has a **temple** on the island. Its keeper tells the stories the way they are told, and four
shrines in that tradition's colour each give a siddhi:

| Tradition | Temple · keeper | Siddhis (shrine colour) |
|---|---|---|
| Jain | derāsar · a sādhvī | red: Sarvauṣadhi (heal over time), Cāraṇa (faster on paths), Akṣīṇa-mahānasa (caskets refill), Tejoleśyā (8, ray of fire) |
| Taoist | hermitage · an old hermit | jade: Zhenren (pass hedges and ice), Riding the Wind (longer hops), Neidan (petals heal twice as fast), Wu wei (doubts barely notice you) |
| Sufi | khānqāh · a dervish | turquoise: Ṭayy al-arḍ (9, the earth folds you to your goal), Firāsa (map shows what each villager needs), Rizq (petals when hurt), Baraka (heal beside friends) |
| Christian | chapel · a Franciscan friar | gold: Healing (help someone and your hearts fill), Prophecy (doubts never rise near you), Discernment (befriended doubts stay longer), Odour of sanctity (petals drawn from afar) |

That brings the game to **77 siddhis**: 26 world powers, 12 villager boons and 39 shrine boons.

**The Siddhi Codex** (`src/overworld/Codex.ts`, Patra's menu, G → 3) lists **134 named siddhis** from ten lists:
- **Bhāgavata Purāṇa 11.15:** the eight great, ten lesser and five minor siddhis
- **Patañjali's Yoga Sūtra:** the vibhūtis
- **Buddhist:** the abhiññā and iddhis
- **Tibetan:** the Six Yogas of Nāropa and other practices
- **Jain:** the twenty-eight labdhis
- **Taoist:** the powers of the immortals
- **Sufi:** the karāmāt
- **Christian:** the charisms of 1 Corinthians 12 and the mystics

Each name points to the power in the game that embodies it. Many old names describe the same gift (for
example, five Jain healing labdhis all point to Sarvauṣadhi). The Codex ticks off every one you hold.

The Jain list follows Nemicandra's *Pravacanasāroddhāra*. Other Jain texts count 24, 64 or 69, and
spellings vary. All of these powers are presented as the traditions tell them, not as proven fact.

## Arcade layer

- **Hearts** (3). Māra's doubts, dark wisps that whisper "you are small", cost a heart if they touch you.
  At zero you sit and breathe back at the tree with full hearts. There's no game over.
- **Lotus petals** drop from melted doubts and lie around the island. Every 12 heal one heart.
- **Lotus caskets**: +5 petals and full hearts.

## Ending

With all eight gates walked, the Nāga tree flowers. Ajita sits beneath it, and Patra tells him
the old promise. Every world he was small in, Someone larger looked after him: a sound, a serpent,
a footstep, a leap. Now it's his turn to be large, and kind to the small. He wakes as Maitreya.

Sources: Metteyya in the Cakkavatti Sīhanāda Sutta (Dīgha Nikāya 26); the Nāga tree in the
Maitreyavyākaraṇa. The Hindu Watchers of each world (Nārada, Ananta, Vāmana, Hanumān, Kṛṣṇa,
Brahmā, Gaṅgā with Śiva, Viṣṇu) stay as they are in `src/core/characters.ts`.

Co-op rooms skip the island and play the stages back to back, as before.
