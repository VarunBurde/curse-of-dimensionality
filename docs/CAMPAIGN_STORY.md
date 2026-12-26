# Campaign story spine (draft for review)

Builds on `docs/STORY.md`. Keeps everything that works there:
- the spark that forgot;
- Tārā growing old at home;
- Kakudmi's time dilation;
- Saṃśaya as Ajita's own forgetting;
- the loop at 11D.

It adds three things the campaign needs:
- an origin story from a different culture in every world;
- a hook at the end of every chapter;
- one mystery that runs from the first minute to the last.

## The heart of it: every story points to this point

**Every people's creation story points at the same place: the point everything came from.** Ajita
is that point, the spark that forgot. In each world the origin story ends the same way, with a
line pointing down to the beginning:
- the gap where life first stirred (Norse);
- the egg Pangu woke inside (Chinese);
- the mound rising from still water (Egyptian).

By 11D the player sees that every telling was describing the spark from a different side.

**Every power comes from a human who transcended.** The gods lend, but people teach. Each power
Ajita gains is a skill that someone once mastered, someone a tradition remembers as having gone
beyond:
- Patañjali's vibhūtis;
- Milarepa's inner fire;
- Liezi riding the wind;
- Ramaṇa's silence;
- Giri Bala, who never ate;
- the Jain labdhis;
- the Sufi karamat;
- the Christian charisms;
- the Buddha's abhiññā.

The game already names most of these in `src/overworld/OverworldRules.ts` and
`src/overworld/Villagers.ts`. In the campaign, each world's power is taught by one of them, in a
short scene: they appear as a figure in light, and their words come from their own tradition.

**To save everything, Ajita must embody all of them.** Saṃśaya (forgetting) is unmaking the
worlds, one remembered story at a time. Only someone who holds every teaching at once can
remember them all back. In 11D, every teacher's skill comes together in one body: the hero they
all pointed to was what each of them had become. The player sees every power they have learned
light up together for the final act.

## The mystery (the question the player carries)

**Who rang the bell first?** In 0D a rhythm wakes the spark. Nobody can say where it came from.
At the end of 11D the answer arrives: Ajita sends it himself, back down to the spark he was.
Every chapter hands the player one clue and one wrong answer:
- Nārada thinks it was Śiva's drum.
- Tārā, studying the stars, wonders if it was a star's pulse.
- Saṃśaya says nobody rang it at all.

## Tārā's side (light touch; decided: keep the story mostly myth)

Tārā stays in the background, as STORY.md already has her: growing up, studying the stars, keeping
the bell rhythm. Her letters (`Keepsakes.ts`) each carry one small clue to the mystery. For
example, at 15 she writes that she still claps the rhythm every night "in case he can hear".
There is no signal plot and no observatory drama. The one science beat is the real time dilation
at the slow star (9D).

## Origins: one creation story per world

Each world's guardian guards an **echo** (STORY.md, expeditions). Each echo now carries a creation
story from a different people, chosen because it matches that dimension's idea. The companion
tells it in the act-one scene. In the guardian's scene, Saṃśaya twists it into doubt, and Ajita
answers with the original telling.

| World | Idea | Origin story | Why it fits |
|---|---|---|---|
| 0D | a point | Bindu (Indic), and the Big Bang singularity | everything from a point too small to have size |
| 1D | a line | Ginnungagap (Norse): the gap between fire and ice | the first "between", one direction only |
| 2D | a plane | Rangi and Papa (Māori): sky and earth pushed apart | making the first space to live in |
| 3D | height | Pangu (Chinese): holding the sky up as he grew | height as something won |
| 4D | beyond | the Dreaming (Aboriginal Australian): a time under time | a direction you can't point to |
| 5D | time | Nun and Atum (Egyptian): the first mound rising from still water, Ma'at | time and order begin together |
| 6D | branches | Yggdrasil (Norse): the tree of nine worlds | every branch a world |
| 7D | folds | Popol Vuh (K'iche' Maya): the makers try again and again | worlds folded from first attempts |
| 8D | matter | Obatala (Yoruba): shaping people from clay | light becoming body |
| 9D | laws | Chaos into Kosmos (Greek); Genesis 1, "let there be light" | law and order from the deep |
| 10D | curled | Izanagi and Izanami (Japanese): islands from a stirred sea | a world curled out of one drop |
| 11D | all | Ouroboros (Egyptian and Greek), the Kaṭha Upaniṣad's aṇor aṇīyān | the end is the beginning |

Same ground rules as STORY.md:
- deities are shown only as symbols;
- nobody plays as, traps or defeats a god;
- every quote carries its source.

Every people's story is told on its own terms. None is ranked above another.

## Hooks: how every chapter ends

Each world ends on a **cliffhanger** and opens with a **cold open**. A cold open is a short scene
that starts in the middle of the action, before the title. Examples:

- **0D end:** the rhythm answers back, from *above*. Something is up there listening.
- **1D end:** the worm's sonar returns an echo shaped like a human hand.
- **2D end:** the page tears. The flatworm sees a red thread passing through it.
- **3D end:** Tārā ties the bell on. "Before the mangoes." Then a petal falls, and it's already autumn.
- **4D end:** from outside the temple he sees Earth, and it is spinning too fast.
- **5D end:** he rings the bell on the night he left. Tārā stops crying. But someone else heard it too.
- **6D end:** he meets the branch of himself that stayed. That one is happy. Should he go back?
- **7D end:** the river folds, and the other bank is Saṃśaya's.
- **8D end:** the brass bell is cracking. One more world and it breaks.
- **9D end:** your choice at the slow star. A clock on the screen shows Tārā's age jump.
- **10D end:** the lotus opens on an empty seat. Mahā-Viṣṇu is waiting for *you*.
- **11D end:** the reveal, the loop, and home under the mango tree.

## AAA beats (written in)

- **Midpoint, 6D:** Saṃśaya steps out in person and offers Ajita the branch where he never left.
  He refuses. Nārada warns that it won't offer twice.
- **Set piece, every climb:** from the second-last tīrtha, Saṃśaya's tide drowns the way behind you.
  It's a race to the summit (`Climb.chase`).
- **Loss, 10D:** the cracked bell takes the guardian's last blow and shatters. Only the red thread is left.
- **Payoff, 11D:** with no bell, Ajita answers Saṃśaya by clapping Tārā's rhythm. Every teacher's power lights up at once.
- **Home:** Tārā claps, and he claps back. She laughs that he was always slow on the second clap.

## Relatable core

Under the cosmology, the story is about a sibling who promised to be home in time and isn't.
Every hook comes back to the promise: the bell, the mango tree, her age on the screen.

## One playthrough: levels and saves

- **47 levels**, numbered across the 12 chapters. Each chapter runs chamber, bell road, climb, then
  guardian (0D has no guardian). The list is `LEVELS` in `src/core/Campaign.ts`.
- **The thread:** `src/core/Thread.ts` has one line per level saying why Ajita goes on into it. It
  picks up the last level's cliffhanger, opens the level's card, and is the recap on Continue.
- **Checkpoints** (`src/core/ProgressStore.ts`): Continue returns to the chamber's puzzle, the road's
  stage, the climb's last tīrtha or the guardian's room. Replaying an old level never moves it back.
- **Three save slots** (`src/core/SaveSlots.ts`). A new key that belongs to one campaign must be
  added to `CAMPAIGN_KEYS`, or it will be shared between slots.

## Where it goes in the code

- Chapter hooks and previews: `src/core/Chapters.ts`.
- Climb openings and endings: `src/core/story/Tale.ts`. Add cold opens, cliffhangers and clues.
- Tārā's clues: one line in each letter in `src/core/Keepsakes.ts`.
- Origin stories: `src/core/expedition/Saga.ts`, in the companion's act-one lines and the guardian scenes.
- Sources: every new quote is cited in the text and listed in `docs/STORY.md`.

## Science rules

Set while rebuilding 5D (2026-12-22); the other chapters follow as they are rebuilt.

1. Proven mathematics drives the puzzles.
2. Known laws stretched to more dimensions are told as "if our laws held here".
3. Unproven physics carries a visible "AN IDEA, NOT PROVEN" for as long as its puzzle is up.
4. Siddhis (time, branches, folds, matter, laws) are gifts in the story, never what a dimension is.
5. Simplifications are written down. In 5D: the stones are flat-topped, so their slice is a ball in X, Z, W and V;
   the moon keeps to one plane; the lantern's court has a uniform magnetic field.

## Played in 2.5D

The world is modelled in depth; the play is flat.

- **The open world** (`src/core/world/`, drawn by `src/world/`) is where the campaign's climbs now happen: one
  island, three towns, twelve ascents that share no pieces. 0D needs a drum's sound, 1D is a serpent's back, 2D
  makes you a painting, 3D is a mountain with no path, 4D has three sheets, 5D floors that swell, 6D buds that
  choose branches, 7D folds the land, 8D takes stones you set, 9D turns gravity over, 10D makes you small, 11D
  breathes. 0D is open first, then 1-3, then 4-6 at three lights, 7-10 at six, 11D last. The camera is free here.
  Everything friends share is one list that only grows (`Realm.marks`), so two people acting at once cannot
  undo each other. A light waits for every friend who is on that ascent.
  With a friend on the same ascent, each one has a rule that needs both of you (`WITH` in `Ascents.ts`, checked in
  `Explorer.ts`): a hum that calms the serpent only for the others (1D), shelves that hold while someone is in the
  picture (2D), a rope from above (3D), flights that cannot carry two on one sheet (4D), someone to hold the paper
  (7D), someone to stay down (9D), someone great beside the breath (10D), pillars that wait until all have rested
  (11D). Drums, the wheel, buds and stones (0D, 5D, 6D, 8D) are shared by nature. Alone, none of this applies.
  Between the ascents stand six camps of Saṃśaya's doubts (`Camps.ts`; your side of it is `Fight.ts`). Strike in
  threes, dodge with C; a dodge at the last moment leaves the attacker open. Captains guard their front: outplay
  them, or have a friend go round. A camp sent home is one more heart. Someone who falls beside friends is lifted
  up by them; alone they wake at the foot of the nearest ascent out of sight of the fight, or in the village. The host moves the doubts; the harm done to them is in the marks;
  whether you were hit is decided on your own screen, so a slow line never costs you a dodge.
  Each dimension gives two powers and three arms. The first power comes with its light; the other four things are won
  at quest stones (`Deeds.ts`, run by `DeedRun.ts`): songs, relics, targets, rings, riddles, a golden deer, and eight
  champions of Saṃśaya. No dimension asks for the same kind twice, and a quest is shared: what one friend finds counts
  for all. The arms (`Arms.ts`) are of six families, each with its own hold and blows (`Armoury.ts`, `Grip.ts`), and
  every dimension has its own effect. Powers (`Gifts.ts`) work outside the ascents only. Four instruments come with
  favours done for the townsfolk; friends who play together play the same tune, from the shared clock (`Band.ts`).
  B calls a motorbike anywhere: it rides ground, water and walls, and flies, but not on to an ascent whose light is out.
  T opens the satchel; a thing not yet won shows the way to its quest.
- **The older climbs** (menu: The climbs) run on a rail (`Course.legs`, `Climb.rail`). → is on along the way, ← is back, Space leaps. Speed
  across the rail is always zero, and at a corner the rail, and the picture with it, turns. Everything on a climb
  must work on that line: walls to run on stand just behind it (`LANE_WALL`), ferries row along it, a court's
  plates sit on blocks you climb over. The one exception is 6D, whose power swaps two lanes (`LANE`).
- **Sparks** (`Course.sparks`) mark the line a good climb takes. Forty make a drop of amṛta.
- **Behind and in front of the rail** nothing can be touched, so it is all scenery (`ClimbScenery`), and each world
  has its own sky (`MOODS` in `ArenaWorld`), trees, rock and buildings.
- **Chambers, roads, arenas and duels** are played on a floor seen from a fixed, raised angle. Keys move you up,
  down, left and right in the picture; dragging only glances aside. Walls and trees in front of you are cut away
  (`HumanStage.cutaway`). In 3D, C still gives you your own eyes, and the golden feet need them.

When a light is lit, its three weapons are offered and the player picks which quest to go after; an arrow over their
head points to whatever the top line says (never at a hidden thing or a riddle's answer). Four weapons are carried at a
time, drawn with 1–4, the D-pad or a tap; the rest wait in the satchel.

4D's first power is the astral body (it replaces "Another sheet"): the body sits, the spirit flies through walls on a cord
of light, sees hidden quest pieces from afar, and leaves doubts it passes through off guard for a friend to strike. A blow
to the body calls it back.

The motorbike (B) is modelled on a TVS Apache RTR 160 of 2013, black and orange, without maker's marks. It hops, flies,
skims water and rides walls; C held in a bend slides it, and letting go gives a rush on the back wheel (longer slide,
longer rush, twice the blow when it hits). Strike spins it round and knocks back all who stand near. H is the horn:
goats and passers-by get out of the way. By night it has a lamp. A friend can get on behind (F) and has both hands free
to strike and shoot.

With Shift held the motorbike gains up to 799 km/h, and **light is slow in this land** (`Eras.ts`): 800 km/h, after George Gamow's
*Mr Tompkins*. The engine cannot reach it, so a ramp stands outside each town (`Ramps.ts`): it takes the machine at
its foot and throws it off at 850. There is no other way into another time. Past light, time all but stands: go a hundred years back, a hundred on, or stay. The way home is the same. The past is amber, and Smṛtipura is not yet forgotten there; in the future moss has the towns. Nobody
you know lives in either, so the story, the people and the stalls wait in your own time; climbs, quests, doubts and creatures are in all three.
Outside each town is a bare plot: a sapling planted there in the past is a tree in the present and a giant in the future, whose fruit is
tasted once, for everyone. Each player has their own time and still sees friends in another (their name says which); whoever sits behind
goes along. The trees are shared and kept (`cod.eras`); the time you are in is not: a world always opens in the present.

**Tag** (`Tag.ts`; Y, then 7, with a friend within 30 m): whoever asks is it first, then they take turns to begin. A circle of 3 m goes with
whoever is it; who comes inside it is caught and is it, after standing still for a moment so that the other gets away. Five minutes, over
the whole world and with everything anyone has, other times included; only map travel straight to a player is barred, and doubts leave the
players be. Whoever is it at the end loses. The host judges.

The scarf is a flying carpet (K, from the start): its own cloth opens under whoever sits on it (`WindSash.spread`), in their
colour. It goes where you look, hangs still when left alone and never lands by itself; C at the bottom, F or K folds it. It is
slower than the motorbike, both hands are busy holding on (no striking), a blow folds it, and like the motorbike it is turned
back from an ascent whose light is out.

**Sūrya form** (O, `Surya.ts`) wakes when all twelve lights burn: hair of fire, the sculptors' disc behind the head, faster feet,
higher leaps, no breath to run out of. A second jump flies without the scarf; strike throws light, and held until it rings lets go
a beam that goes through guards. It lasts 45 seconds and rises again by itself; two friends burning side by side last twice as
long. A climb is still made as yourself: on a hill it only shows. (`SunForm.ts` draws it. Its shader must never give a pixel that
is not a number: the bloom spreads one over the whole screen.)

**Anumāna, the island that guesses** (`Islet.ts`, `Learner.ts`, `IsletArt.ts`) hangs in the sky east of the village; the scarf, the
sun or, once found, the map takes you there. *Anumāna* is inference, one of the Nyāya school's ways of knowing. Nothing on it is
acted. The floor is painted, live, by a neural network of two inputs, up to five neurons and one answer, trained by gradient
descent on the lamps you set; each pillar shows the one line its neuron draws, each wire is a weight (gold adds, blue takes away),
and the gate holds what it makes of where you stand. Three lessons: one neuron draws one line; lamps set crosswise need more than
one; and a guesser after Claude Shannon's mind-reading machine (1953) that sees only your last choices. All three learnt, Sūrya
form lasts 15 seconds longer. Friends share the floor (its marks only ever grow, so nothing done at once is lost), and each plays
the guesser with their own habits. Anumā, who lives there, is the story's: palm-leaf pages going round a light, with nobody in the middle.

**Creatures of the old tales** (`Fabled.ts`, `FabledModels.ts`, `FabledView.ts`): eighteen, each where it would like to live.
Jackalope (American tall tales), griffin (Scythia and Greece), sphinx (Egypt), phoenix (Greek tales of Egypt and Arabia), Pegasus
(Greece), qilin (China), nine-tailed fox (Japan), haetae (Korea), Sleipnir (the Norse), cù-sìth (Scottish Highlands), Sīmurgh
(Persia), yāḷi (South India), lamassu (Assyria), Anansi (the Akan of Ghana), ahuizotl (the Aztecs), sarimanok (the Maranao),
firebird (Russia), boitatá (the Tupi of Brazil). E greets one: it tells what is told of it, gives back your hearts and 90
seconds without tiring, to a friend at your side as well, and from then on the map can take you to it. Greeted a second time it tells its other
tale, and is a friend: L calls every friend among them to your side anywhere, all at
once, and sends them home (`Companion.ts`); the satchel's last row calls or dismisses them one by one. In company they go in two files,
the small nearest, with the way ahead left clear. Each helps as its tale would have it. Guardians (griffin, sphinx, haetae, yāḷi, lamassu, cù-sìth) strike at what is after
you; Anansi, the fox, the ahuizotl and the boitatá hold it open to your blows; the phoenix, Sīmurgh, qilin and sarimanok give back
a heart every twelve seconds; Pegasus, Sleipnir, the firebird and the jackalope keep you from tiring. They begin no fight, and wait
below while you climb an ascent. In co-op only who called whom is sent (one number, a bit for each). At home they walk by the world's own
clock (`stance`), so friends see them in the same place and nothing is sent. Gods, and beings that living peoples hold sacred
(the Rainbow Serpent, the Thunderbird, taniwha), are left out on purpose: they are not ours to put in a game.

**They are giants** (`Giants.ts`: size, seat, pace, wings and power of each). A friend among them comes to be ridden with J, which goes on to
the next with each press; F gets off. Those with wings fly. Strike uses the one power that beast has and no other: the griffin's talons take
one doubt, the sphinx's riddle holds all of them, the kitsune's nine flames each find their own, the cù-sìth's third bark is the one to fear,
the qilin harms nothing and blesses (`Fight.power`). Six do good to friends within 18 m as well (`Fight.favour`): each player's own game sees
the friend's giant use its power and takes its share, so nothing more is sent. A beast that carries somebody is not at their side or at home.
A pull or a throw by a guest lasts until the host's next word, as with the motorbike's shove; harm and openings are shared.

**Conversations** (`Talks.ts`, the panel `#world-reply`): the townspeople and Anumā are written, not generated, and need no server. Each has
a greeting for coming back, for being a friend, and for what they notice: Sūrya form, a creature at your side, rain, night. You answer with
one of two or three replies (1–3, W/S and Space, a pad, or a tap), and sometimes they ask you something and remember the answer. Walking off
or C ends it. Kept under `cod.talks`. Lines without a recording are shown and not fetched (`unvoiced`).

Hold right click to aim: a blade, spear, mace or axe keeps to one enemy, a bow or chakra shoots where the crosshair points.
The wheel changes weapon (− and = zoom). E uses the selected power, after people and quests; Z and X step through the powers held.

Strike held until it rings lets go a great blow, one for each family (`GREAT` in `Arms.ts`): a cut all round, a lunge
through a line, a quake that opens guards, an arrow through everything, three wheels. The axe's is a throw (`Axe.ts`): it
stays in whatever it hits, you fight with your fists meanwhile, and Q or right click calls it back through whoever is in between.
The bike pulls, brakes, leans, squats and lands with weight; all of that is sums in `Explorer.ts`, the same at any frame rate.

**Game, food and coins.** Deer, boar, hares and junglefowl graze in herds (`Quarry.ts`): they hear a run from far off, lift their
heads, and are gone. Hold aim to go softly and stand still while a head is up; what never saw you takes a blow three times over. A boar
warns (white marks: its line is fixed), then charges. Each traveller takes a share of whatever falls (E). Goats, steeds, Gaurī and the golden deer are friends and
cannot be hunted. H opens the larder (`Larder.ts`, `Pantry.ts`) to eat, drink, or light a fire and cook: each thing goes in at its mark, which
widens the gold band, and off the heat inside that, a dish feeds two. Every town but the lost one has a stall that buys and sells. Coins come from doubts sent home, favours, quests and wyrms.
Larder and purse are each player's own; the host moves the game, and each player's hurt to it is their own word.

**Three wyrms** (`Wyrms.ts`, drawn by `WyrmBody.ts`) trouble three towns until they are beaten: Kāliya of the seven hoods by Tārā's lake,
Azhdahā the ember dragon on the caravan road, Druk the thunder dragon over the snow roofs. They strike in rounds of five and rest after
each, and the body shows which blow is coming as plainly as the ground does. Kāliya spits three ways while half his strength is left, and
a hood brought down breaks off whatever he was winding up. Azhdahā's fire spreads as it goes. Druk's lightning is quicker than any other
shot, and his thunder comes twice. At half strength each stops, roars, says so, and is quicker from there. With friends, the hardest
hitter's harm counts in full and the others' by a fifth (`WITH_FRIENDS`), so company shortens a fight only a little. None is killed: it
bows (Kāliya one hood at a time), goes home to the lake or the sky, and the town dances. From then on it comes when called (J, and J
again for the next: wyrms and giants in one round), to be ridden like the bike. Kāliya crosses water, the dragons fly, and strike makes them bite or breathe. Each player has their own of each.
With friends there, a wyrm looks at one of them for a round of five and then at the next: each has turns to dodge and turns to strike.

## The forgotten city (the open world's own story)

`src/core/world/Missions.ts` holds the words, `Journey.ts` the rules: eight chapters, one to a town, forty-eight missions.
Tārā draws a map of everything, and past the last field the crayon slides off. The mist has eaten every town but hers. **A
place comes back when somebody outside it says its name**, and each town's last mission is where the next name is found:

1. **The hole in the map** (Tārā's village): coats stand in the east field at night. In each is a log, and nobody.
2. **The wells that hold their breath** (Marupur): Azhdahā lies across the caravan road; a loaf has a lama's name on it.
3. **Shoes facing the other way** (Himgiri): tracks that walk out and never in; bells under the snow; Druk on the roofs.
4. **The boat that comes back empty** (Setupura): eight cups for seven people, and the eighth is warm.
5. **What the birds repeat** (Vanapuri): "Do not tell him who locked the gate."
6. **The night that was torn out** (Jyotirnagar): the rider in the grey coat is only a coat.
7. **A town forgetting its name** (Vāyugaḍh): Grandfather Sonam knew you. You asked them to forget, crying.
8. **Smṛtipura**: Tārā's village, stone for stone, a hundred years older. You choose whether to own up. The guest book
   has you coming in and never going out. Then the hole in the map is over Tārā's house.

**Six missions to a town**, in order: main, side, main, side, main, side. The sixth opens the next town.

- **The mist** closes a town's whole country (`countryOf`: the nearest town's, with a climb wholly in one). Whoever walks,
  rides, flies or folds into it is turned back. Climbs, wonders, camps, errands and quests in it are hidden; a quest with
  even one piece in it stays asleep (`Realm.begins`). The journey may still send you to a climb there: that country is
  lent for the visit (`lent`). At least five climbs are open from the first day, and the story waits for only one light.
- **A power from each town** comes with its third main mission, and each side mission makes it stronger (`strength`, 0–3):
  Kawarimi the empty coat, Āndhī the sandstorm, Tummo the inner fire, Jwār the tide, Vana the grove, Ulkā the falling
  star, Marut steps of wind, Smṛti remembrance. A finished town is also one more heart.
- **Kawarimi** is the substitution of the ninja tales, and the key to the mystery. Dodge at the last moment and the blow
  hits a log in your coat, while you stand behind whoever struck, their guard down. The coats in the east field were yours.
- **New things to do**: races against a clock, fetching what melts or goes out on the way, and four riddles with exactly one
  answer each (`worldMissions.test.ts` works them out from the signs).
- **Twins and triplets**: friends are the traveller's own brothers or sisters. One face, one skin, one colour of hair, told apart by
  hair, hat and dye. People say so (`kin` lines), and powers come back sooner side by side. With friends a race is run by
  turns, each may carry only a share, and each can read only some of a riddle's signs.
- **Old saves** land on the same scene (`was`, `fromOld`). Whoever had not begun in Setupura gets the two new towns first.
  Towns already walked into stay open.

The rider in the grey coat must be caught three times: each time a piece of the coat comes away and it leaps ahead. It is
faster than an idle motorbike and slower than one that sprints. Where it is comes from shared marks (`quarry`), so
friends chase the same rider and can cut it off.

Six parts that were once only talks are things to do. The feather blows up the winding stair to Vanapuri’s decks and is
followed (friends take turns to catch it), and the book of nights stands at the top of Jyotirnagar’s great stair. In Vanapuri a hidden bird is found by ear (friends each hear a
different one). In Vāyugaḍh the town's words blow about and must be run down (friends share them out), and Grandfather
Sonam is walked home (with a friend, one stays beside him and one waits ahead with the lamp). In Smṛtipura four doors
must be knocked at before the first sleeper nods off (friends split up, with half the time).

Every town has something in the middle of it (`SQUARES` in `Cities.ts`): a banyan, a fountain, a stupa, a wind-cock, and in
Smṛtipura the village's own banyan, a hundred years dead.

Every place has its own sound (`core/world/Soundscape.ts`, played by `audio/Ambience.ts`): wind that grows with height and
speed, waves near water, birds by day, crickets by night, voices in towns (none in Smṛtipura until it is remembered), drums
while anyone is after you, and now and then a few notes of flute or strings. A hard landing at a run becomes a roll.

Conversations are filmed (`core/world/Film.ts`): both of you, then the speaker's face and over your shoulder by turns;
yours while Nārada speaks. Space or E brings the next line, a step away ends it. Four moments have a view of their own
(`film` on a part). Only players standing by are filmed; a friend elsewhere hears the words and plays on.

It leans on the mystery above and does not answer it: that Saṃśaya is Ajita's own forgetting is still told only in 11D.
No two missions running ask for the same kind of thing: talk, find, follow, two wheels at once, birds in order, turn the
rings, chase, fight, gather, choose. With friends: one at each wheel, birds woken in turns, and only whoever stands on
the sighting stone sees the picture and must say it aloud.

## The land, its people and its enemies

- **Eight countries** lie between the towns (`core/world/Countries.ts`), each with its own ground, grass, flowers and
  trees, and **twelve wonders** stand in them. Climb one and stand by its lamp: it lights, Nārada says one thing about
  it, and the map can take you back there.
- **Everyone is somebody** (`core/world/People.ts`): each of the nineteen named people has a face, hair, clothes, build
  and voice of their own, and passers-by differ too. Voices are the device's own (`audio/Voices.ts`), so nothing is
  downloaded; Settings → Voices turns them off. A new line is written as `Name: words`, and the name picks the voice.
- **Each kind of enemy asks for something else** (`Camps.ts`): bows shoot along a line (step aside, or hit the arrow
  back), captains guard their front, hammers send out a ring to jump, shades leap (step aside and strike their backs),
  and murmurers ring a bell that guards the others (go for them first). Champions finish on one of three great blows.

## How the campaign is staged

- **Scenes, not pages.** On climbs and expeditions a story of more than one line plays as a cutscene
  (`ui/Cutscene.ts`): black bars, one spoken line at a time over the living world, then the card with its button.
  Space goes on, Enter skips, and it moves on by itself, so guests in a room are never stuck. Write lines to be
  read in one breath, as `Name: words`.
- **Every climb and guardian ends on its figures** (`results`), and every chapter, solo, on a full-screen ending
  (`ui/ChapterEnd.ts`): the power kept, who taught it, and puṇya to spend.
- **Levels are in Chapter select**; Saves holds only the three slots.
- **A quiet frame.** While playing, only the goal, the hint, the view and the menu show. The rest of the toolbar
  appears when the pointer goes to it, and how to solve a puzzle folds away after 20 s (H brings it back; it stays
  with large text on).
