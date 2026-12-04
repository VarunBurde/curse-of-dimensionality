import type { CreatureProfile } from './characters';
import type { Goal } from './Goals';

/**
 * The BEING form of each stage from 5D to 11D: instead of walking the world as a human, you are a
 * being of that dimension and see the whole of it at once, from outside. Its puzzles keep the
 * original "being" chambers of the game (Brahmā's loom, the law-fold, the breath), split so every
 * dimension has its own, with new puzzles beside them.
 *
 * Each form has 3 puzzles and a breakout (the last lock).
 */
export interface BeingForm {
  title: string;
  axesLabel: string;
  lockTitles: string[];
  controlsHint: string;
  /** "YOU ARE …" on the goal card. */
  youAre: string;
  creature: CreatureProfile;
  /** One per lock. */
  goals: Goal[];
  /** Nārada, as each lock is solved (the last one is the breakout). */
  naradaLocks: string[];
  /** Nārada, as each lock begins: what to do, in a sentence or two. */
  lockIntros: string[];
  /** A sentence for the form button on the opening card. */
  pitch: string;
  /** Nārada's line on the opening card. */
  intro: string;
}

export const BEING_FORMS: Record<number, BeingForm> = {
  5: {
    title: 'THE LOOM OF TIME',
    axesLabel: 'T · YOUR WHOLE LIFE AS ONE THREAD',
    pitch: 'See your whole life as one glowing thread, and slide along it.',
    intro: 'No feet this time! You are a being of 5D, and your whole life is laid out in front of you like a thread. Yesterday is just over there. So is tomorrow.',
    lockTitles: [
      'LOCK I · THE WHOLE VASE',
      'LOCK II · TOMORROW’S MANGO',
      'LOCK III · YOUR ECHO HOLDS THE SWITCH',
      'LOCK IV · THE BELL ACROSS TIME',
      'BREAKOUT · THE ROAD SPLITS (5D → 6D)',
    ],
    controlsHint: '<strong>A / D</strong> Back / forward in time · <strong>SPACE</strong> Take / give · <strong>T</strong> Leave an echo',
    youAre: 'A 5D BEING · you see time as a road, all at once',
    creature: {
      name: 'THE TIME-WEAVER',
      kidLine: 'I can see my whole life at once, like a long glowing thread. I can slide back to yesterday, or on to tomorrow!',
      subtitle: 'a being who sees its whole life as one thread',
      can: [
        'Slide back and forward along time (A / D)',
        'Take things from any moment: a vase before it broke, a mango that hasn’t grown yet (SPACE)',
        'Leave an echo of itself in a moment (T)',
      ],
      cannot: [
        'Choose a different future: there is only one thread, yet',
        'Be in two moments at once without an echo',
        'Change the moment things began',
      ],
      senses: 'Its whole life laid out like a road: yesterday behind, tomorrow ahead.',
      emblem: 'timeweave',
    },
    goals: [
      { goal: 'Bring the old woman’s vase to the festival, whole.', how: 'The vase broke at noon. Slide back in time (A) to before noon, take the vase (SPACE), then slide forward (D) to the festival table and give it (SPACE).' },
      { goal: 'Feed the hungry calf a mango from tomorrow.', how: 'The mango tree only has fruit in the future. Slide forward (D) until it does, take a mango (SPACE), slide back (A) to the hungry calf and give it (SPACE).' },
      { goal: 'Get past the gate in time.', how: 'The gate only opens while someone stands on the gold switch. Go to the switch and press T: your echo stays there. Then slide on past the gate to the green star. (A friend can stand on the switch too.)' },
      { goal: 'Ring Tārā’s bell on the night you left.', how: 'Below your thread runs Tārā’s thread. Slide (A / D) to THE NIGHT YOU LEFT, where she is crying. Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.' },
      { goal: 'Step onto the road where time splits.', how: 'Slide to the end of your thread, where it frays into many, and hold SPACE.' },
    ],
    lockIntros: [
      'Look: this glowing thread is your whole life, from the left (the past) to the right (the future). Above it is the thread of an old woman’s clay vase. It broke at noon. Can you bring it to the festival whole?',
      'The mango tree is a tiny seed now… but further along time it is covered in fruit. And a hungry calf is waiting back here, today.',
      'A gate stands in your way along time, and it only stays open while someone stands on the gold switch. You can’t be in two moments at once… unless you leave an echo.',
      'Look below your thread: that is Tārā’s thread, her whole life. You can’t speak across time… but the bell she gave you can ring across it. Find the night you left.',
      'Look at the end of your thread: it frays into many threads. Time is about to branch. Hold SPACE there.',
    ],
    naradaLocks: [
      'Whole! You didn’t mend the vase: you just carried it from a moment when it was whole. Easy, when time is a road.',
      'The calf is eating a mango that hasn’t grown yet. Don’t tell the mango tree.',
      'Your echo is the you of a few moments ago, still standing there. Two of you, one thread!',
      'On the night you left, a little bell rang in the dark, in your rhythm. Tārā stopped crying, and smiled.',
      'The road splits into many roads: every way your life could go. Welcome to 6D, the dimension of branches.',
    ],
  },
  6: {
    title: 'THE TREE OF WORLDS',
    axesLabel: 'T · B (EVERY BRANCH OF EVERY CHOICE)',
    pitch: 'See every way your life could go as the branches of one tree.',
    intro: 'Every choice makes a branch. From up here, a 6D being sees the whole tree of its life at once, and can step from branch to branch.',
    lockTitles: [
      'LOCK I · THE BRAIDED GATE',
      'LOCK II · THE PHASE SHORTCUT',
      'LOCK III · THE KEY IN ANOTHER BRANCH',
      'BREAKOUT · FOLD THE WHOLE TREE (6D → 7D)',
    ],
    controlsHint: '<strong>A / D</strong> Along time · <strong>Q / E</strong> Step to the next branch · <strong>Z / C</strong> Fold branches together / apart · <strong>T</strong> Echo · <strong>SPACE</strong> Use',
    youAre: 'A 6D BEING · every branch of your life is spread out like a tree',
    creature: {
      name: 'THE BRANCH-WEAVER',
      kidLine: 'I can see all the ways my life could go, like the branches of a tree, and I can step from one branch to another!',
      subtitle: 'a self that branches like a tree',
      can: [
        'Move along time (A / D)',
        'Step into the next branch at a fork, or where two branches touch (Q / E)',
        'Fold the tree so far-apart branches touch (Z / C)',
        'Leave an echo in one branch while it goes on in another (T)',
      ],
      cannot: [
        'Escape its seed: every branch begins at the same moment',
        'Undo the beginning itself',
        'Reach a branch that grew from a different beginning, yet',
      ],
      senses: 'All of its possible lives at once, spread out like the branches of a tree.',
      emblem: 'timeweave',
    },
    goals: [
      { goal: 'Get through the gate on the upper branch.', how: 'The gate opens while something holds the gold switch on the LOWER branch. Go along the lower branch to the switch and press T to leave your echo there. Slide back to the fork (A), step up (E) to the upper branch, and go through the gate to the green star.' },
      { goal: 'Jump across to the lower branch.', how: 'A red wave has cut off the past, so you can’t go back to the fork. Go to the cyan ring, hold C to fold the two branches together until the rings touch, then press Q to step across. Ride on to the green star.' },
      { goal: 'Unlock the last gate with a key from another branch.', how: 'The key only fell in the lower branch. Step down at the fork (Q), take the key (SPACE), fold the branches together (C) where the cyan rings are, step up (E), and open the gate (SPACE).' },
      { goal: 'Fold the whole tree of choices.', how: 'Go to the tips of the branches and hold SPACE: the whole tree folds until every tip touches.' },
    ],
    lockIntros: [
      'Three branches grow from the moment you were born: three ways your life could go. There is a gate on the upper branch, and it opens only while someone holds the gold switch… on the lower branch.',
      'Oh no, a red wave of “too late” is sweeping in from the past: you can’t go back to the fork! But in 6D you can fold the tree, so two branches touch, and step across.',
      'The last gate needs a key, and the key only fell in the lower branch, in the world where the wind blew the other way. Fetch it from there.',
      'You’ve walked the branches one by one. Now hold SPACE at their tips and fold the whole tree at once.',
    ],
    naradaLocks: [
      'You were in two branches at once: your echo held the switch in one while you walked through the gate in the other.',
      'A shortcut through 6D! The two branches touched for a moment, and you stepped across.',
      'A key from the world where the wind blew the other way, opening a gate in yours. Nārada approves of borrowing from other worlds (as long as you give it back).',
      'The whole tree folds, and every tip touches… Every world that could grow from the same beginning, all at once. That’s 7D.',
    ],
  },
  7: {
    title: 'THE FOLDED PLANE',
    axesLabel: 'THE PLANE OF EVERY POSSIBLE WORLD (ONE BEGINNING)',
    pitch: 'Stand above the whole plane of possible worlds, and fold it.',
    intro: 'Every world that could have grown from our beginning, laid out on one silver sheet. Going branch by branch is slow. A 7D being simply folds the sheet.',
    lockTitles: [
      'LOCK I · ORIGIN TOUCHES INFINITY',
      'LOCK II · THREE SEEDS, THREE WORLDS',
      'LOCK III · FOLD IN HALF, THEN HALF AGAIN',
      'BREAKOUT · BEYOND THIS BEGINNING (7D → 8D)',
    ],
    controlsHint: '<strong>WASD</strong> Move · <strong>Q / E</strong> Drier / wetter world · <strong>Z / C</strong> Warmer / colder world · <strong>SPACE</strong> Fold',
    youAre: 'A 7D BEING · every possible world is a place on one plane',
    creature: {
      name: 'THE FOLDER OF WORLDS',
      kidLine: 'Every world that could have grown from the beginning lies on one big sheet, and I can fold it so any two worlds touch!',
      subtitle: 'it folds the plane of possible worlds',
      can: [
        'Move across the plane of worlds (WASD)',
        'Pick any world on the plane (Q / E drier or wetter, Z / C warmer or colder)',
        'Fold the plane so that world touches yours (SPACE)',
      ],
      cannot: [
        'Reach a world that began differently: every world here began the same way',
        'Walk to the far edge: it is endlessly far',
        'Change the rules every world here shares',
      ],
      senses: 'Every possible world as a place on a map, and a map that bends.',
      emblem: 'river',
    },
    goals: [
      { goal: 'Reach the shrine at the far edge of the plane.', how: 'Walking there would take forever. Stand in the glowing ring and hold SPACE: the far half of the plane folds over until the shrine lands right beside you. Then step onto it.' },
      { goal: 'Collect three seeds, each from a different world.', how: 'Each seed grows in one world on the plane (its coloured square). Pick that world with Q / E (drier / wetter) and Z / C (warmer / colder), press SPACE to fold it onto yours, and walk to the seed.' },
      { goal: 'Bring all four corner lamps together.', how: 'Hold Z to fold the plane in half from left to right, then hold C to fold it in half from top to bottom. When all four corners meet, the lamps light.' },
      { goal: 'Step beyond this beginning.', how: 'At the edge of the plane glows a star from a different beginning. Walk to it and hold SPACE.' },
    ],
    lockIntros: [
      'This silver sheet is the plane of every world that could have grown from our beginning. The shrine is at its far edge, endlessly far away. Walking won’t do. Folding will.',
      'Three seeds grow in three different worlds: one where it rains a lot, one where it is icy, one where it is warm and dry. Fold your way to each one.',
      'Four lamps sit at the four far corners. Fold the plane in half, then in half again, and they all meet.',
      'Every world on this plane began the same way. But look past its edge: a star that began differently. Hold SPACE there.',
    ],
    naradaLocks: [
      'The far edge was right beside you all along: you only had to fold the plane.',
      'Three seeds from three worlds that never met, until you folded them together.',
      'Four corners, one point. Nārada once tried folding a map like that and it never fitted back in his bag.',
      'Beyond the plane: worlds with a different beginning. Welcome to 8D.',
    ],
  },
  8: {
    title: 'THE GRAFT OF BEGINNINGS',
    axesLabel: 'EVERY BEGINNING (DIFFERENT BIG BANGS)',
    pitch: 'Ride the threads of universes that began differently.',
    intro: 'Our universe began one way. Out here are universes with other beginnings: more matter, less matter, none at all. An 8D being can reach across to them.',
    lockTitles: [
      'LOCK I · GRAFT ONTO ANOTHER BIG BANG',
      'LOCK II · THE SEED THAT MAKES STARS',
      'LOCK III · MATTER FROM LIGHT',
      'BREAKOUT · WHERE THE LAWS ARE WRITTEN (8D → 9D)',
    ],
    controlsHint: '<strong>A / D</strong> Along time · <strong>W / S</strong> Choose a beginning · <strong>Z / C</strong> Bend toward / away · <strong>Q</strong> Make matter · <strong>E</strong> Unmake · <strong>SPACE</strong> Use',
    youAre: 'A 8D BEING · you can reach universes that began differently',
    creature: {
      name: 'THE SEED-GRAFTER',
      kidLine: 'My own universe began one way. But I can reach across to universes that began with a different Big Bang!',
      subtitle: 'it reaches universes with other beginnings',
      can: [
        'Ride a universe’s thread along time (A / D)',
        'Bend toward another beginning’s thread and jump onto it (Z / C, SPACE)',
        'Turn energy into matter and back (Q / E)',
      ],
      cannot: [
        'Change the laws of nature: every universe here obeys the same ones',
        'Make something from nothing: matter always costs energy',
        'Stay forever on a thread that ends',
      ],
      senses: 'Many universes, each a thread from its own glowing seed.',
      emblem: 'atom',
    },
    goals: [
      { goal: 'Jump onto a universe that began differently.', how: 'Every branch of your home tree ends in collapse. Ride the upper branch (D) to the place under the blue thread, hold Z to bend up until you touch it, then press SPACE.' },
      { goal: 'Choose the beginning that makes stars.', how: 'Three seeds start three universes with a little, a lot, or just enough matter. Pick a thread with W / S and slide along it (D) to see how it grows. Then go back to the start of the one that makes stars and press SPACE.' },
      { goal: 'Cross the gap with matter made from light.', how: 'Your thread has a gap. Face it and press Q to turn energy into a stepping stone. Out of energy? Press E at a boulder to turn it back into energy.' },
      { goal: 'Step into the place where the laws are written.', how: 'Go into the ring of light at the end and hold SPACE.' },
    ],
    lockIntros: [
      'Every branch of your home tree ends in a red collapse. But look up: a blue thread from a DIFFERENT Big Bang passes close by. Bend up to touch it, and jump.',
      'Three glowing seeds, three beginnings: a little matter, a lot of matter, and just enough. Ride each one to see what grows from it.',
      'There’s a gap in your thread. In 8D, energy and matter are the same thing in two costumes (E = mc²). Turn energy into stepping stones.',
      'All these universes follow the same rules. Ahead, in the ring of light, the rules themselves can change. Hold SPACE there.',
    ],
    naradaLocks: [
      'You left your whole universe behind and jumped onto one with another beginning. Brave little spark.',
      'Too little matter: only fog. Too much: one big black hole. Just enough: stars. You chose well.',
      'Stones from light, light from stones. Nothing made from nothing. Even Nārada can’t make a laddu from nothing (he has tried).',
      'Welcome to 9D, where the laws of nature are written, and can be rewritten.',
    ],
  },
  9: {
    title: 'THE LAW-FOLD',
    axesLabel: 'G · κ · THE LAWS OF NATURE AS DIALS',
    pitch: 'Walk a world where gravity and the shape of space are dials.',
    intro: 'In 9D the laws of nature themselves can be different. Gravity, the bending of space: here they are dials, and you hold them.',
    lockTitles: [
      'LOCK I · LIGHTEN THE FALL',
      'LOCK II · BEND AROUND THE DARK',
      'LOCK III · LAWS THAT MAKE A STAR',
      'LOCK IV · THE SLOW STAR',
      'BREAKOUT · SMALLER THAN SMALL (9D → 10D)',
    ],
    controlsHint: '<strong>WASD</strong> Move · <strong>Q / E</strong> Gravity down / up · <strong>Z / C</strong> Bend space less / more · <strong>SPACE</strong> Use',
    youAre: 'A 9D BEING · gravity and the shape of space are dials',
    creature: {
      name: 'THE LAW-WALKER',
      kidLine: 'In my world I can change the rules: make things light or heavy, and bend space like a hammock!',
      subtitle: 'it travels across laws, not places',
      can: [
        'Change the strength of gravity (Q / E)',
        'Bend space itself (Z / C)',
        'Walk the silver plane of laws (WASD)',
      ],
      cannot: [
        'Break a law, only choose a different one',
        'Find laws that make everything at once',
        'See the tiny curled dimensions that set the laws, yet',
      ],
      senses: 'Distance, weight and shape feel like dials, not facts.',
      emblem: 'lawgrid',
    },
    goals: [
      { goal: 'Raise the sunken bridge and cross.', how: 'The bridge stones lie at the bottom of the trench. Hold Q to turn gravity down (past zero, so they float UP) until they are level with you, press SPACE to lock them, then walk east.' },
      { goal: 'Glide around the black hole.', how: 'Hold Q / E to bring gravity close to zero (the needle in the middle), and hold C to bend space a lot, until the blue path curves cleanly around the black hole. Then stand in the blue ring and press SPACE.' },
      { goal: 'Set the laws so a star can shine.', how: 'Stand by the cloud of gas. Set gravity (Q / E) and bending (Z / C) so BOTH needles are in the green, then hold SPACE. Too strong makes a black hole; too weak leaves only fog.' },
      { goal: 'Catch the comet that comes once in 40 years.', how: 'Two ways. QUICK: glide into the ring by the heavy star and hold SPACE: your time runs slow, so 40 years outside pass in moments… but Tārā grows old. LONG: glide along the dotted path all the way round to meet the comet. Your choice.' },
      { goal: 'Shrink smaller than small.', how: 'Go to the tiny bright point and hold SPACE.' },
    ],
    lockIntros: [
      'This silver plane is a little universe with dials for its laws. The bridge stones have sunk to the bottom of the trench. What if gravity pulled UP instead of down?',
      'A black hole sits in the middle of the path. Light can’t get past in a straight line… but if space itself bends, the path can curve around it.',
      'A cloud of gas floats here. With the right laws, it squeezes into a star. With the wrong ones, nothing, or a black hole.',
      'A comet comes by only once every forty years, and you need it. Near the heavy star your clock runs slow: you could wait there a moment while forty years pass outside. But down on Earth, Tārā’s forty years pass too…',
      'Why are the laws what they are? The answer is hiding somewhere very, very small. Hold SPACE at the bright point.',
    ],
    naradaLocks: [
      'Gravity turned upside down, and the bridge floated up. Don’t try this at home. (You can’t, anyway.)',
      'The straight path was blocked, so you bent space itself. That is what Einstein said gravity really is: bent space.',
      'Just right! Not too strong, not too weak: the cloud became a star.',
      'The comet is yours. Near a heavy star, time really does run slow: satellite clocks are corrected for it every day. Every choice up here has a price somewhere else.',
      'Down, down, smaller than an atom… where the hidden dimensions curl. Welcome to 10D.',
    ],
  },
  10: {
    title: 'THE LOTUS OF HIDDEN DIMENSIONS',
    axesLabel: 'SIX TINY CURLED DIMENSIONS IN EVERY POINT',
    pitch: 'Tune the tiny curled-up dimensions that decide a universe’s laws.',
    intro: 'So small that nobody can ever see them: six dimensions curled up in every point, like a lotus bud. Their shape decides the laws. A 10D being can tune them.',
    lockTitles: [
      'LOCK I · TOO SMALL TO SEE (PROBE THE CURLS)',
      'LOCK II · WALK AROUND THE HOSE',
      'LOCK III · THE SHAPE DECIDES THE LAWS',
      'BREAKOUT · THE OCEAN BEYOND (10D → 11D)',
    ],
    controlsHint: '<strong>A / D</strong> Choose / walk around · <strong>Q / E</strong> Less / more probe energy · <strong>Z</strong> Shrink / grow · <strong>W / S</strong> Along · <strong>SPACE</strong> Use',
    youAre: 'A 10D BEING · six tiny dimensions are curled up inside every point',
    creature: {
      name: 'THE LOTUS-TUNER',
      kidLine: 'Inside every point there are tiny curled-up dimensions, like the folded petals of a lotus bud, and I can tune them!',
      subtitle: 'it tunes the curled-up dimensions',
      can: [
        'Probe the curled dimensions with short waves of energy (A / D choose, Q / E energy)',
        'Shrink until a thin line becomes a wide tube (Z)',
        'Choose the shape that decides a universe’s laws (SPACE)',
      ],
      cannot: [
        'See the curled dimensions at normal size: they are far too small',
        'Find an “outside” of the universe, yet',
        'Choose laws that make everything at once',
      ],
      senses: 'Every point hums with tiny, folded directions.',
      emblem: 'lotus',
    },
    goals: [
      { goal: 'See all three pairs of curled petals, on one energy budget.', how: 'Each pair is too small to see until its probe has enough energy. Choose a pair with A / D, hold E for more energy, Q for less. Smaller curls need more, and the budget is only just enough: find the least each one needs.' },
      { goal: 'Get past the knot on the thin line.', how: 'From far away the line is thin and the knot blocks it. Press Z to shrink: the line becomes a wide tube. Walk AROUND it (A / D) to get past the knot, then along it (W) to the end. Press Z to grow back.' },
      { goal: 'Choose the curled shape that lets atoms form.', how: 'Each of the three shapes makes a different universe. Look into each one (choose with A / D, SPACE to look). Then choose the one where atoms and stars can form (hold SPACE).' },
      { goal: 'Step out into the ocean beyond.', how: 'Go to the open lotus and hold SPACE.' },
    ],
    lockIntros: [
      'String theory says six tiny dimensions are curled up inside every point, like the folded petals of a lotus bud. To see something that small you need a very short wave, and short waves cost energy. Probe each pair, and spend wisely.',
      'That thin line ahead is really a tube, too thin to see. Shrink down and an ant-sized you can walk around it.',
      'The way those tiny dimensions are curled decides the laws of the universe. Three shapes, three universes. Look into each.',
      'The lotus opens wide… and beyond it, an ocean. Hold SPACE to step out.',
    ],
    naradaLocks: [
      'All three seen, and the smallest cost the most! That is why no one has seen a curled dimension yet: we would need far more energy than any collider has.',
      'A whole direction was hiding in a thin line, and you walked around it.',
      'That shape gives atoms, stars and planets. A universe someone could live in!',
      'Out of the lotus, into the ocean where whole universes float. Welcome to 11D.',
    ],
  },
  11: {
    title: 'THE BREATH',
    axesLabel: 'THE 11TH DIMENSION · UNIVERSES AS BUBBLES AND SHEETS',
    pitch: 'Float in the ocean where whole universes rise and sink like bubbles.',
    intro: 'The top of the ladder. Whole universes drift around you like bubbles, rising and sinking with a great slow breath. This is where you send your light back down.',
    lockTitles: [
      'LOCK I · TWO SHEETS TOUCH',
      'LOCK II · SEND YOUR LIGHT DOWN',
      'LOCK III · THE ELEVENTH DIMENSION GROWS',
      'FINALE · SMALLER THAN THE SMALLEST (11D → 0D)',
    ],
    controlsHint: '<strong>A / D</strong> Choose / move · <strong>Q / E</strong> Pull apart / push together · weaker / stronger coupling · <strong>SPACE</strong> Use · <strong>HOLD SPACE</strong> Go home',
    youAre: 'AN 11D BEING · whole universes float around you like bubbles',
    creature: {
      name: 'THE VISITOR',
      kidLine: 'I’ve seen every world from above. Now I send my light down to help the little sparks still climbing!',
      subtitle: 'a spark that has seen every world from above',
      can: [
        'Move whole sheet-shaped universes along the 11th dimension (Q / E)',
        'Reach down into every lower world at once (A / D, SPACE)',
        'Turn the string coupling, and watch a hidden 11th dimension grow (Q / E)',
      ],
      cannot: [
        'Find an “outside”: there is no further up',
        'Hold on forever: universes breathe in and out',
        'Stay away from home: the ladder ends where it began',
      ],
      senses: 'Whole universes, floating like bubbles.',
      emblem: 'bubbles',
    },
    goals: [
      { goal: 'Make two sheet-worlds touch.', how: 'Hold E to push the two glowing sheets together along the 11th dimension until they touch.' },
      { goal: 'Send your light down to all four worlds below.', how: 'Choose a window with A / D (0D, 1D, 2D, 3D) and press SPACE to send your light to the spark still climbing there. Do all four. Look closely at the 3D window, and at the 0D one…' },
      { goal: 'Cross to the far shore on the string.', how: 'The thin string is a membrane wrapped round a hidden 11th dimension. Hold E to turn the string coupling up: the 11th dimension grows and the string swells into a tube. When it is green (not red: too wide), hold D to glide across.' },
      { goal: 'Go home to where you began.', how: 'Hold SPACE: everything folds back into one point.' },
    ],
    lockIntros: [
      'Two universes float here like thin glowing sheets, apart along the 11th dimension. Some scientists think a Big Bang happens when two sheets touch (it’s only an idea).',
      'Below you, four windows look into 0D, 1D, 2D and 3D, where little sparks are still climbing, just as you once did. Send each one your light.',
      'A thin string runs to the far shore, far too thin to cross. But in M-theory a string is really a membrane wrapped round an eleventh dimension, curled too small to see. Make the coupling stronger, and watch.',
      'You have climbed every dimension. Now hold SPACE, and go home.',
    ],
    naradaLocks: [
      'Flash! Two sheets touched, and a whole new universe began. You just made a Big Bang. Nārada is clapping.',
      'Wait… that rhythm. The song that woke the little spark at the very beginning… was YOU, all along, sending your light back down. And who taught it to you? Tārā.',
      'The string was a membrane all along, wrapped round an eleventh dimension! Witten found it in 1995: make string theory strong enough and an eleventh dimension grows out of it. That is M-theory.',
      'Smaller than the smallest, greater than the greatest. You are home.',
    ],
  },
};

export function beingForm(stage: number): BeingForm | null {
  return BEING_FORMS[stage] ?? null;
}
