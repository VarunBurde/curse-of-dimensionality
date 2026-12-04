# Ajita: The Spark that Forgot

The story outline for *Curse of Dimensionality*. Everything the characters say is in
`src/core/characters.ts`. The explanations of each dimension are in `src/core/DimensionGuide.ts`
and `src/core/LockStory.ts`. The goal shown on each puzzle is in `src/core/Goals.ts`.

## Premise

A spark smaller than a point hears a song. It has forgotten who is hidden inside it, and to
remember it must climb every dimension:

- It borrows the smallest bodies: a point (0D), a worm on a line (1D), a flatworm on a page (2D).
- It comes home to a human body (3D), and becomes a 4D being.
- From 5D up it **stays human**. Each higher dimension gives it a new power over the world:
  time, choice, possibility, matter, law, the hidden curled dimensions, and whole universes.

In every world a divine **Watcher** from one dimension higher looks down and gives a gift. In the
sky it stands in its **cosmic form** (Viśvarūpa, Bhagavad Gītā 11): a temple sculpture whose body
is stars and nebulae. From 4D up it is colossal, with Earth (home, where Tārā is) in front of it.

**Two ways to play each stage** (chosen on its card; 3D has one, since there the human IS the
being): 0D, 1D, 2D and 4D as their creature or as a human visiting (the Temple of Bells, the
Tightrope of Ananta, the Shadow Theatre, the Temple of W); 5D–11D as a human with that dimension's
power or as a being who sees the whole of it at once.
**Nārada Muni** narrates as you play (the panel under your goal), answers questions (**G**), and
tells the short story moments and choices in his dialogue box. The **Story Book** (**B**) holds
everything at any time:

- what this dimension means, with everyday examples and the real science
- the whole ladder of twelve dimensions
- who you are and every power you hold
- the Watcher's story with its sourced verse
- everything Nārada has said so far

## The ladder: one stage per dimension

| Stage | Dimension adds… | You are… | Watcher | Power / main idea |
|---|---|---|---|---|
| 0D | nothing: a point | a spark | Nārada | feel the vibration |
| 1D | length | a worm on a line (sonar) | Ananta | slices of round things |
| 2D | width | a flatworm with one eye | Vāmana / Trivikrama | Trivikrama's Hop (F) |
| 3D | height | yourself, a human with two eyes | Hanumān | Tiny / Giant (Z / X), W-Blink (F) |
| 4D | W, a fourth direction | a 4D being | Kṛṣṇa (Time itself) | see inside, untie any knot, many moments at once |
| 5D | time as a road | a human who holds time | Brahmā (Kakudmi) | rewind / fast-forward (Q / E), Time Echo (T) |
| 6D | branches of possibility | a human who sees every branch | Brahmā (the hidden calves) | step into the world where you chose differently (Q / E) |
| 7D | the fold of all possible worlds | a human who folds possibility | Gaṅgā (Tripathagā) | fold to any world from the same beginning |
| 8D | different beginnings | a human who makes matter | Śiva Naṭarāja | create / destroy matter (Q / E), seed a universe |
| 9D | different laws | a human who turns the laws | Gaṅgā with Śiva | gravity and the bend of space as dials |
| 10D | the hidden curled dimensions | a human who can shrink to them | Garbhodakaśāyī Viṣṇu | walk around a curled dimension, tune the lotus |
| 11D | the ocean of universes | a human beyond all universes | Mahā-Viṣṇu | move whole universes, start a big bang, go home |

From 5D up, the ladder follows the popular "branching" picture of higher dimensions, shifted by
one because 4D here is a fourth space direction. 10D and 11D also match string theory (six tiny
curled dimensions) and M-theory (universes as sheets, or "branes", in an 11th dimension).
Speculative ideas are always called ideas in the game.

## The island (Nāga Isle): the hub between worlds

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

## Tārā's Bell: the thread through the whole climb

In 3D, Ajita (in his own human body at last) meets his little sister **Tārā** ("star"). She
teaches him a clapping game, *clap · clap-clap · (pause) · clap*, ties a brass bell on his wrist
with a red thread, and makes him promise to be back "before the mango tree has fruit".

But time runs differently up the ladder. Nārada tells the story of **King Kakudmi**, who waited
in Brahmā's world for just one song while ages passed on Earth (Śrīmad Bhāgavatam 9.3).

- **Tārā's Window** (on each stage's card, in the Story Book's TĀRĀ tab, and as a line from
  Nārada) shows her growing up without him: 8 at the gate, 15 at school, 22 with a telescope on
  the roof, 30 an astronomer, 38 a teacher of the stars…
- **Earth from space** hangs behind every dark world from 4D up: home, smaller and spinning faster
  the higher he climbs, labelled "HOME · TĀRĀ IS 15".
- **5D, the bell across time:** he can't speak across time, but he can ring the bell on the
  night he left, in their rhythm. She stops crying and smiles.
- **9D, the slow star:** a choice. Waiting by a very heavy star makes his clock run slow
  (gravitational time dilation, which is real: GPS satellites correct for it every day). It is
  quick for him, while 40 of Tārā's years go by. Or he takes the long way round.
- **11D, the loop:** sending his light down, he rings old Tārā's bell, and sends the same rhythm
  to the little spark at 0D. The rhythm that woke him at the very start (the last one he answered
  in 0D) was his own light, all along.
- **Coming home:** under an enormous mango tree, Tārā, old now, claps the rhythm and he rings the
  bell. "I heard you every night. You were a little late for the mangoes."

The film *Interstellar* explores the same ideas (time dilation, help sent across time). This
story uses the ideas and the real physics, with its own characters and its roots in the
Bhāgavatam.

## Puzzles per world (81 in all)

- **0D:** feel the beat, the cold and warm tides, answer Nārada's rhythm, tune to his note (beats), make the shaking stop (opposite waves), tear into a line
- **1D:** the passing disk, the hollow ring, name flat shapes from their slices, swim in the dark by echoes, the line that curls back, buckle into 2D
- **2D:** a ten-page storybook (visitors, donut bridge, shadow doors, sun mirrors, the sealed vault, Gaṅgā's drops, paper boxes, the backwards key, three strides, lifted out)
- **3D:** Hanumān's temple, nine trials
- **4D:** W-slice bridges, the 8-cell cage, reach into a sealed chest, untie a knot without cutting it, the shadow of a tesseract, many moments at once
- **5D:** the broken pot, the fallen bridge, the mango seed, two of you at once (Time Echo), footprints of yesterday, the bell across time, the sundial
- **6D:** the calf and the gate, three keys in three branches, the rain festival, the bridge of three branches, the butterfly's wing, fold the tree
- **7D:** the dry riverbed, the frozen lake, three seeds from three worlds, a dune from one world and ice from another, the rainbow bridge, Gaṅgā's ghat
- **8D:** stones from light, the golden seed (just right), light a star, make a planet in the Goldilocks zone, matter meets antimatter, Śiva's ring
- **9D:** low gravity, bend the space, soften Gaṅgā's fall, the magnet law, bend the light, the slow star, her spray
- **10D:** the rope is a tube, tune the lotus, choose a universe, the donut world, the cosmic veena, up the lotus stem
- **11D:** ride the breath, two sheets touch, send your light down, Ananta's coil (remember the climb), clocks of other universes, home to 0D

## Ten stages in every dimension (alone or in co-op)

Every dimension has exactly **ten stages**, whether you play alone or together (`src/core/CoopTrials.ts`). A world's own puzzles come
first. Then, just before its breakout, you (and your team) are lifted into an **arena between worlds** for trials until
the world has ten. After the trials the world comes back for its own breakout. (2D's ten-page storybook already
has ten.)

**Every trial is a different puzzle: 65 of them, and none is used twice** (`src/core/TrialCatalog.ts` has their
names and words; `src/chambers/coop/puzzles/` has their mechanics, one file per dimension). Each dimension has up
to six, enough for whichever of its two forms has the fewest puzzles of its own.

**The worlds' own puzzles explore their dimension too.** Every world puzzle is about what its
dimension is like, not a mini-game dressed in its colours. The ones that weren't were rebuilt:
0D begins with *Nowhere to Go* (try every direction; a point has none, and the only thing it can
change is its own note); Flatland's pages 4, 7 and 9 are *The Flatlander's Eye* (count a citizen's
sides from how light falls along your one-line eye, as in Abbott's *Flatland*), *The Longest Thread*
(the same thread holds the most as a circle: Dido's problem) and *The Page with One Side* (a Möbius
strip: walk off one edge and you are on the back); the temple's courts are *The Square–Cube Law*
(Galileo 1638: weight grows as size³, strength as size²; the tiny, normal and giant sizes each pass
one test) and *Only Five Perfect Solids* (faces whose corner angles add to less than 360° fold into a
solid; Euclid, *Elements* XIII); 10D's lotus is *Too Small to See* (each curl shows only to a probe
with enough energy, smaller curls need more, and the probes share one budget); and 11D opens with
*The Eleventh Dimension Grows* (raise the string coupling and a hidden 11th dimension widens until
the string is a membrane-tube you can walk on: Witten 1995). Both forms of 10D and 11D changed.

**One rule per dimension, real science in every trial.** All the trials of a dimension are played by the same
rule, the thing that dimension lets you do (`src/core/DimensionGrammar.ts`, with the papers it comes from), and
each trial explores a different consequence of it. Nārada says the rule before a world's first trial, and every
trial ends its introduction with "Real science: …", a sentence on the physics it plays with and where it comes
from. No world, in either of its forms, plays a trial that repeats one of its own puzzles (by name or by idea:
the test keeps a list of trials that share an idea with a world puzzle), and no two trials anywhere are the
same kind of puzzle (each has a `pattern`; `tests/dimensionGrammar.test.ts` checks all of this). A world
plays the first trials of its dimension's list, so trials that echo the main world's puzzles go last.

- **0D · a point cannot move, it can only vibrate** (you stay on your spot): push at the right moment (resonance), the atom's ladder (Bohr's quantum jumps), spin without size (Stern–Gerlach), how still can a point be? (Heisenberg's uncertainty), the shape-shifting particle (neutrino oscillation), crowders and loners (bosons and fermions)
- **1D · only forward and back, nothing passes anything** (you live on a thread): beads on your thread, the knotted line (order never changes), the worm's relay, where the waves meet (superposition), the line that closes (a circle is still one-dimensional), keep the singer's note (the Doppler effect)
- **2D · flat: things slide and turn, nothing goes over anything:** slide the torn page, ink that never crosses (planar routing, Kuratowski), tile the corner (360° round a point, 3.4.6.4), light on a page (1/r in 2D, 1/r² in 3D), bank the ball (reflection), is your page flat? (curvature measured from inside, Gauss)
- **3D · up and down:** Hanumān's tower (stacking)
- **4D · a fourth direction, W:** shards at their own W, folded doors, the knot in W (knots come undone in 4D), turn the hypercube (rotation in a plane), hide along W (a 3D searchlight only sees W = 0), room for one more (4 points all equally far apart need a 4th direction)
- **5D · time is a road:** stop the clocks at noon, footprints of yesterday (your worldline), inside the light cone (Minkowski), the falling bridge (slowed time), against the current (time's arrow)
- **6D · every choice splits the world:** twenty questions (a bit halves the branches, Shannon), the forking gates (logic), the butterfly's dominoes (chaos), turn the signposts (a tree of choices), the pegs of chance (the Galton board), both ways at once (the double slit, Young, Feynman)
- **7D · same laws, different beginnings** (choose the start, then let the world run): the first throw (Laplace's determinism), the double pendulum (chaos, Lorenz), Newton's cannon (orbital speed), seeds of life (Conway's Game of Life), ripples become galaxies (the early universe), which way time runs (entropy)
- **8D · matter from smaller pieces:** three forges (the first three minutes), three quarks make a proton (colour and charge), matter meets antimatter, the big crunch, fuse the stars (Bethe), build the atom (shells, Pauli)
- **9D · the laws are dials** (live, while the world runs): the magnet law, how fast is light? (Rømer), the strength of light (the fine-structure constant), a world without grip (friction), how many dimensions? (Ehrenfest: no stable orbits above three)
- **10D · tiny curled-up dimensions:** smaller is heavier (Kaluza–Klein masses), the veena's harmonics, wound round the curl (winding number), the donut world (a torus), big is small (T-duality), two shapes, one world (mirror symmetry)
- **11D · universes are sheets in a bigger space:** stuck to the sheet (D-branes: open strings end on branes, gravity leaks), the warped gap (Randall–Sundrum, Hořava–Witten), sort the universes, remember the climb, five theories, one (Witten's M-theory), bubble universes (Coleman–De Luccia, the landscape)

Every puzzle gives each player a part in their colour, and only they can work it. Alone, every part is yours.
Each puzzle carries a small autoplayer, and `tests/coopPuzzles.test.ts` uses it to finish every puzzle with
one, two and three players sharing the world the way co-op does.

**The Tesseract (4D's tenth stage).** 4D ends in a glowing blue cube that is really a four-dimensional cube
turning through W (its 16 corners are rotated in 4D every frame and projected, so the inner and outer cubes keep
swapping places). Each player holds SPACE at their pylon to charge it. When it is full, the cube unfolds and a
portal opens at its heart, and walking into it takes you to 5D. It takes the place of 4D's own breakout.

**Stage siddhis.** Each dimension has ten siddhis, one for each stage, and each is named only once in the game:
120 in all (`src/core/StageSiddhis.ts`). Each set fits its world: sound and stillness at 0D, speed along the line
at 1D, form at 2D, the body at 3D, many selves at 4D (with *Bhuvana-jñāna*, knowing all the worlds, as the
Tesseract's gift), time at 5D, minds and choices at 6D, dreams and wishes at 7D, the elements at 8D, flight and
the stars at 9D, the subtle at 10D, and freedom itself (*Kaivalya*) at 11D. Each stage gives its siddhi,
alone or in co-op. The Story Book's YOU tab lists the dimension's ten and ticks the ones you hold. They are saved in the
browser (`cod.stageSiddhis.v1`).

## Choices

Several worlds ask you to choose:

- **5D:** whether to rewind the old woman's years. Rewinding a life also rewinds its memories.
- **6D:** the calf or the gate, and the lamps or the garlands. Both choices happen, each in its
  own branch, and you need both.
- **9D:** the slow star or the long way: your time, or Tārā's.
- **10D:** which universe Brahmā will shape.

## Ground rules

- The deities are only Watchers and helpers. They are shown as symbols, never faces. The player
  never plays as, traps, defeats or controls a deity.
- Humour comes only from Nārada. Every quote carries its source.

## Ending

After 11D Ajita comes home to Tārā (see above), and the spark goes home to 0D. "He was within you": the One who rests beneath all the
universes is the same One who was inside the smallest spark (Kaṭha Upaniṣad 1.2.20: *aṇor
aṇīyān mahato mahīyān*).

## Co-op

Up to 3 players share one world. Puzzles give each player a part (plates, dials, branches,
mirrors). The team rises to the next dimension only when everyone has broken out.
