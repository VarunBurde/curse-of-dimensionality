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
    title: 'THE WHOLE OF IT',
    axesLabel: 'X · Y · Z · W · V · ALL FIVE AT ONCE',
    pitch: 'See five directions at once, from outside: whole shapes, not slices.',
    intro: 'No feet this time! A human sees one thin slice of five directions. You see all of it, all at once.',
    lockTitles: [
      'LOCK I · THIRTY-TWO CORNERS',
      'LOCK II · THE STRAIGHT PATH (AN IDEA, NOT PROVEN)',
      'LOCK III · ONLY THREE PERFECT SHAPES',
      'LOCK IV · THE BELL ACROSS TIME',
      'BREAKOUT · A SIXTH DIRECTION (5D → 6D)',
    ],
    controlsHint: '<strong>A / D</strong> Choose / slide · <strong>Q / E</strong> Direction / corner · <strong>Z / C</strong> Turns · <strong>W / S</strong> Name · <strong>SPACE</strong> Do it',
    youAre: 'A 5D BEING · you see all five directions at once',
    creature: {
      name: 'THE WHOLE-SEER',
      kidLine: 'You see one slice of a thing at a time. I see the whole of it: every side, every corner, all together!',
      subtitle: 'a being of five directions',
      can: [
        'Step along any of five directions, each at right angles to the others',
        'See a path whole, where a human sees only its shadow',
        'Count every corner of a five-dimensional shape',
      ],
      cannot: [
        'Find a fourth perfect shape: in 5D there are only three',
        'Step along a sixth direction, yet',
        'Move through time, without Brahmā’s gift',
      ],
      senses: 'Whole five-dimensional shapes, drawn here as their turning shadows.',
      emblem: 'hyperbeing',
    },
    goals: [
      { goal: 'Walk to the opposite corner of a five-dimensional cube.', how: 'Q / E chooses one of five directions, SPACE steps along it. Red edges are shut, so the straight way of five steps is blocked. Seven is the fewest.' },
      { goal: 'Ring the three bells with straight paths.', how: 'Z / C chooses how many times the lantern goes round the hidden circle, SPACE sends it. Above, on the circle cut open, its pace never changes. Below is the bent shadow a human sees.' },
      { goal: 'Name the three perfect shapes.', how: 'A / D chooses a shape. E goes round its corners one at a time, and its neighbours light up. Count them, choose a name with W / S, and press SPACE.' },
      { goal: 'Ring Tārā’s bell on the night you left.', how: 'Below your thread runs Tārā’s thread. Slide (A / D) to THE NIGHT YOU LEFT, where she is crying. Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.' },
      { goal: 'Open a sixth direction.', how: 'Hold SPACE, and watch every corner become two.' },
    ],
    lockIntros: [
      'A line has 2 corners, a square 4, a cube 8, a tesseract 16. This one has 32, and from each you can go five ways. Some of the edges are shut. Can you reach the star?',
      'An idea, not proven: Kaluza and Klein wondered if a direction could be curled into a tiny circle. The lantern goes round it steadily. Only its shadow, in the court below, bends.',
      'In 3D there are five perfect solids, in 4D six. From 5D up, for ever, there are only three: the simplex, the cube and the cross. Tell them apart by counting.',
      'Five directions are what this world is. Time is something else: a gift Brahmā lends you now. Your life is a thread, and below it runs Tārā’s. Find the night you left.',
      'Thirty-two corners. One more direction, and each becomes two. Hold SPACE.',
    ],
    naradaLocks: [
      'Five numbers, changed one at a time, and here you are at the far corner. You had to go the wrong way once. That is not a mistake. That is a path.',
      'The path was steady all along. Only the shadow bent. But remember: nobody has ever found that little circle.',
      'Six corners, ten corners, thirty-two. The number of perfect shapes never changes again, however high you climb.',
      'On the night you left, a little bell rang in the dark, in your rhythm. Tārā stopped crying, and smiled.',
      'Every corner became two: sixty-four. Look at your shadow. One of them stayed home.',
    ],
  },
  6: {
    title: 'THE PAIR OF PATHS',
    axesLabel: 'THREE NUMBERS FOR ONE · THREE FOR THE OTHER',
    pitch: 'You are not one Ajita or the other. You are the one point that is both.',
    intro: 'Down there they see two people. You see one point, moving through six numbers. Come, I will show you what that point can do that they cannot.',
    lockTitles: [
      'LOCK I · ONE LINE, TWO LIVES',
      'LOCK II · THREE SPINS AT ONCE',
      'LOCK III · CAN THEY CHANGE PLACES?',
      'BREAKOUT · SIXTY-FOUR CORNERS (6D → 7D)',
    ],
    controlsHint: '<strong>WASD</strong> Draw / choose / move · <strong>Q / E</strong> Speed / another space · <strong>Z / C</strong> Depth · <strong>SPACE</strong> Light the lamp',
    youAre: 'A 6D BEING · one point that is two people',
    creature: {
      name: 'THE ONE WHO IS BOTH',
      kidLine: 'You say two people. I say one point! Three numbers for you, three for your friend, and there I am.',
      subtitle: 'a point in the space of pairs',
      can: ['Be two places as one point', 'Turn in three planes at once without mixing them', 'See at a glance whether two people can ever pass'],
      cannot: ['Let two people pass on a line', 'Undo a knot of paths on a flat page', 'Multiply arrows as seven directions can, yet'],
      senses: 'The map of pairs: every place two people could be, all at once.',
      emblem: 'timeweave',
    },
    goals: [
      { goal: 'Draw one line from corner to star.', how: 'WASD draws. Right is the one who left walking on, up is the one who stayed. Below, both walk as you draw. A gate on one road opens only while the other stands on the glowing stretch.' },
      { goal: 'Make all three faces reach the top on the same beat.', how: 'A / D chooses a wheel, W / S sets its speed. Count how many ticks each still has to go.' },
      { goal: 'Swap the two wherever it can be done, and find where it cannot.', how: 'Q / E changes the space. WASD (and Z / C in SPACE) moves one round the other. On the page, do it both ways round. Where it can never be done, press SPACE to light the lamp.' },
      { goal: 'Open a seventh direction.', how: 'Hold SPACE, and watch every corner become two.' },
    ],
    lockIntros: [
      'One line, and two whole walks inside it. Draw.',
      'Six directions, taken in pairs: three planes that share nothing but a point. Three turns, and not one of them disturbs another.',
      'Two people want to change places. On a line? On a page? In a room? One of these is impossible, and you can prove it by looking.',
      'Sixty-four corners. One more direction, and each becomes two.',
    ],
    naradaLocks: [
      'Two people walked for a whole day, and all you did was draw a line.',
      'In our three directions two turns always tangle. In six you may have three, and they never meet.',
      'On a line they never pass, on a page it matters which way round, and in a room it does not matter at all. All the matter in the world is built on that last one, they say.',
      'A hundred and twenty-eight corners. And now the arrows themselves begin to multiply.',
    ],
  },
  7: {
    title: 'SEVEN POINTS',
    axesLabel: 'SEVEN DIRECTIONS · SEVEN LINES · TWENTY-EIGHT SPHERES',
    pitch: 'Seven directions, seven lines, and a doubt who wants three in a row.',
    intro: 'Seven points on seven lines hold every rule of the seventh dimension. Your doubt knows them too. You move first.',
    lockTitles: [
      'LOCK I · SEVEN POINTS, NO DRAW',
      'LOCK II · THREE SEEDS, THREE WORLDS',
      'LOCK III · TWENTY-EIGHT SKIES',
      'BREAKOUT · BEYOND THIS BEGINNING (7D → 8D)',
    ],
    controlsHint: '<strong>WASD</strong> Glide · <strong>SPACE</strong> Take / fold / glue · <strong>Q / E</strong> Drier / wetter world · <strong>Z / C</strong> Warmer / colder world',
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
        'Find an eighth line: seven points have exactly seven',
        'Change the rules every world here shares',
      ],
      senses: 'Every possible world as a place on a map, and a map that bends.',
      emblem: 'river',
    },
    goals: [
      { goal: 'Hold three points on one line, twice.', how: 'Glide to a free point (WASD) and press SPACE to take it. Then Saṃśaya takes one. The ring counts as a line too. Whoever holds a whole line first wins, and on these seven points nobody can ever draw.' },
      { goal: 'Collect three seeds, each from a different world.', how: 'Each seed grows in one world on the plane (its coloured square). Pick that world with Q / E (drier / wetter) and Z / C (warmer / colder), press SPACE to fold it onto yours, and walk to the seed.' },
      { goal: 'Come home to the ordinary sky, three times.', how: 'Every twist you glue in moves you that many skies round the ring, and after 28 you are back where you were. Glide to a twist and press SPACE to glue it in or take it out, until the marker rests on the green one.' },
      { goal: 'Step beyond this beginning.', how: 'At the edge of the plane glows a star from a different beginning. Walk to it and hold SPACE.' },
    ],
    lockIntros: [
      'Seven points, seven lines, three points on each. You begin. Saṃśaya says you will lose. He cannot say you will draw: nobody can.',
      'Three seeds grow in three different worlds: one where it rains a lot, one where it is icy, one where it is warm and dry. Fold your way to each one.',
      'A sphere in seven dimensions can be smooth in twenty-eight ways (counting mirror images separately). They add up like hours. Glue in the right twists, and the sky is ordinary again.',
      'Every world on this plane began the same way. But look past its edge: a star that began differently. Hold SPACE there.',
    ],
    naradaLocks: [
      'He could not even draw! Whoever goes first can always win. So: go first, more often.',
      'Three seeds from three worlds that never met, until you folded them together.',
      'Twenty-eight skies, all of them round, and only one of them ordinary. You found your way back by arithmetic.',
      'Beyond the plane: worlds with a different beginning. Welcome to 8D.',
    ],
  },
  8: {
    title: 'THE GRAFT OF BEGINNINGS',
    axesLabel: 'EVERY BEGINNING (DIFFERENT BIG BANGS)',
    pitch: 'Bounce an arrow through eight mirrors, and choose how a universe begins.',
    intro: 'Our universe began one way. Out here are universes with other beginnings: more matter, less matter, none at all. And holding it all together, a flower of 240 arrows that only eight directions have room for.',
    lockTitles: [
      'LOCK I · EIGHT MIRRORS',
      'LOCK II · THE SEED THAT MAKES STARS',
      'LOCK III · MATTER FROM LIGHT',
      'BREAKOUT · WHERE THE LAWS ARE WRITTEN (8D → 9D)',
    ],
    controlsHint: '<strong>WASD</strong> Choose / move · <strong>Q / E</strong> Make a pair · <strong>SPACE</strong> Use',
    youAre: 'A 8D BEING · you can reach universes that began differently',
    creature: {
      name: 'THE SEED-GRAFTER',
      kidLine: 'My own universe began one way. But I can see universes that began with a different Big Bang, and 240 arrows pointing every way there is!',
      subtitle: 'it reaches universes with other beginnings',
      can: [
        'Ride a universe’s thread along time (A / D)',
        'Flip an arrow in any of eight mirrors (A / D, SPACE)',
        'Turn light into matter and its twin (Q / E)',
      ],
      cannot: [
        'Change the laws of nature: every universe here obeys the same ones',
        'Make a stone without its anti-stone',
        'Stay forever on a thread that ends',
      ],
      senses: 'Many universes, each a thread from its own glowing seed.',
      emblem: 'atom',
    },
    goals: [
      { goal: 'Bring the lit arrow to the green ring, three times.', how: 'Each of the eight mirrors would flip the lit arrow to a different place: the numbers show where. Choose a mirror with A / D, and SPACE lets it flip the arrow. You have only so many. Playing together: the mirrors are shared out.' },
      { goal: 'Choose the beginning that makes stars.', how: 'Three seeds start three universes with a little, a lot, or just enough matter. Pick a thread with W / S and slide along it (D) to see how it grows. Then go back to the start of the one that makes stars and press SPACE.' },
      { goal: 'Cross the gap with stones made from light.', how: 'Light makes matter only in pairs. Face an empty square: Q makes a stone there and sends its anti-stone two lanes up, E two lanes down. They may never touch, or both flash back into light. SPACE takes a pair back. Playing together: one sends twins up, the other down.' },
      { goal: 'Step into the place where the laws are written.', how: 'Go into the ring of light at the end and hold SPACE.' },
    ],
    lockIntros: [
      'In eight directions there is a most perfect arrangement of arrows: 240 of them, all the same length. Here they lie flat, like a flower pressed in a book. Eight mirrors are enough to turn any one of them into any other.',
      'Three glowing seeds, three beginnings: a little matter, a lot of matter, and just enough. Ride each one to see what grows from it.',
      'There’s a gap in your thread. Turn light into stepping stones. But light never makes one of anything: with each stone comes an anti-stone, and the two must not touch.',
      'All these universes follow the same rules. Ahead, in the ring of light, the rules themselves can change. Hold SPACE there.',
    ],
    naradaLocks: [
      'Eight mirrors, 240 arrows, and you never got lost. Eighteen people once spent four years on a sum about its symmetries. Printed small, the answer would cover Manhattan.',
      'Too little matter: only fog. Too much: one big black hole. Just enough: stars. You chose well.',
      'Stones from light, two by two. Even Nārada can’t make a laddu without an anti-laddu. (Don’t eat both.)',
      'Welcome to 9D, where the laws of nature are written, and can be rewritten.',
    ],
  },
  9: {
    title: 'THE LAW-FOLD',
    axesLabel: 'G · κ · THE LAWS OF NATURE AS DIALS',
    pitch: 'Peel a ball with nine directions, and outgrow a box from the inside.',
    intro: 'With nine directions, nearly everything is at the edge, and a ball between other balls can outgrow the box they are in. It is all true, and none of it feels true.',
    lockTitles: [
      'LOCK I · ALL PEEL',
      'LOCK II · BEND AROUND THE DARK',
      'LOCK III · THE BALL THAT TOUCHES THE WALLS',
      'LOCK IV · THE SLOW STAR',
      'BREAKOUT · SMALLER THAN SMALL (9D → 10D)',
    ],
    controlsHint: '<strong>WASD</strong> Move · <strong>Q / E</strong> Less / more · <strong>Z / C</strong> Bend space less / more · <strong>SPACE</strong> Use',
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
        'Find the middle of anything: nearly all of it is edge',
        'Find laws that make everything at once',
        'See the tiny curled dimensions that set the laws, yet',
      ],
      senses: 'Distance, weight and shape feel like dials, not facts.',
      emblem: 'lawgrid',
    },
    goals: [
      { goal: 'Catch the seeds, in three balls.', how: 'Seeds come up evenly all through a ball, and your net is a ring at your own distance from the middle. Glide (WASD) to the depth where most of them are. The balls have two directions, then four, then nine.' },
      { goal: 'Glide around the black hole.', how: 'Hold Q / E to bring gravity close to zero (the needle in the middle), and hold C to bend space a lot, until the blue path curves cleanly around the black hole. Then stand in the blue ring and press SPACE.' },
      { goal: 'Grow the middle ball exactly to the lamps, three times.', how: 'Balls of radius 1 fill the corners of a box. The one squeezed in between grows a little with every new direction. Choose how many directions (Q / E) and press SPACE to let it grow.' },
      { goal: 'Catch the comet that comes once in 40 years.', how: 'Two ways. QUICK: glide into the ring by the heavy star and hold SPACE: your time runs slow, so 40 years outside pass in moments… but Tārā grows old. LONG: glide along the dotted path all the way round to meet the comet. Your choice.' },
      { goal: 'Shrink smaller than small.', how: 'Go to the tiny bright point and hold SPACE.' },
    ],
    lockIntros: [
      'Seeds are coming up inside this ball, as evenly as rain. So why wait in the middle? Try it, and count.',
      'A black hole sits in the middle of the path. Light can’t get past in a straight line… but if space itself bends, the path can curve around it.',
      'Balls in every corner of a box, and one small ball squeezed in the middle. Surely it can never be bigger than the others. Surely it can never touch the walls.',
      'A comet comes by only once every forty years, and you need it. Near the heavy star your clock runs slow: you could wait there a moment while forty years pass outside. But down on Earth, Tārā’s forty years pass too…',
      'Why are the laws what they are? The answer is hiding somewhere very, very small. Hold SPACE at the bright point.',
    ],
    naradaLocks: [
      'Ninety-two seeds in a hundred, all in the peel! Never buy an orange in nine dimensions.',
      'The straight path was blocked, so you bent space itself. That is what Einstein said gravity really is: bent space.',
      'It touched the walls, with every other ball still sitting in its corner. One direction more and it would stick OUT of its own box. I have checked. Twice.',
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
    controlsHint: '<strong>A / D</strong> Choose / walk around · <strong>Q / E</strong> Less / more, unfold / fold · <strong>Z</strong> Shrink / grow · <strong>W / S</strong> Along · <strong>SPACE</strong> Use',
    youAre: 'A 10D BEING · six tiny dimensions are curled up inside every point',
    creature: {
      name: 'THE LOTUS-TUNER',
      kidLine: 'Inside every point there are tiny curled-up dimensions, like the folded petals of a lotus bud, and I can tune them!',
      subtitle: 'it tunes the curled-up dimensions',
      can: [
        'Probe the curled dimensions with short waves of energy (A / D choose, Q / E energy)',
        'Shrink until a thin line becomes a wide tube (Z)',
        'Fold a shape until it gives three families of particles (Q / E, SPACE)',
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
      { goal: 'Make a universe with three families of particles, like ours.', how: 'Every curled shape has an Euler number, and half of it is how many families of particles the shape would give. Folding a shape so that several points become one divides it. Choose a shape with A / D, fold it with Q / E, and hold SPACE when it gives three.' },
      { goal: 'Step out into the ocean beyond.', how: 'Go to the open lotus and hold SPACE.' },
    ],
    lockIntros: [
      'String theory says six tiny dimensions are curled up inside every point, like the folded petals of a lotus bud. To see something that small you need a very short wave, and short waves cost energy. Probe each pair, and spend wisely.',
      'That thin line ahead is really a tube, too thin to see. Shrink down and an ant-sized you can walk around it.',
      'Nature makes every particle of matter three times over: three families, and nobody knows why. In string theory the shape of the curled dimensions decides the number. Here are three real shapes. Which can give three?',
      'The lotus opens wide… and beyond it, an ocean. Hold SPACE to step out.',
    ],
    naradaLocks: [
      'All three seen, and the smallest cost the most! That is why no one has seen a curled dimension yet: we would need far more energy than any collider has.',
      'A whole direction was hiding in a thin line, and you walked around it.',
      'Eighteen, folded in three: three families, like ours! Tian and Yau found that shape in 1985. Whether it is OUR shape, nobody knows. (I asked. They only smiled.)',
      'Out of the lotus, into the ocean where whole universes float. Welcome to 11D.',
    ],
  },
  11: {
    title: 'THE BREATH',
    axesLabel: 'THE 11TH DIMENSION · UNIVERSES AS BUBBLES AND SHEETS',
    pitch: 'Float in the ocean where whole universes rise and sink like bubbles.',
    intro: 'The top of the ladder. Whole universes drift around you like bubbles, rising and sinking with a great slow breath. This is where you send your light back down.',
    lockTitles: [
      'LOCK I · WHAT CAN HOLD WHAT',
      'LOCK II · SEND YOUR LIGHT DOWN',
      'LOCK III · THE ELEVENTH DIMENSION GROWS',
      'FINALE · SMALLER THAN THE SMALLEST (11D → 0D)',
    ],
    controlsHint: '<strong>A / D</strong> Choose / move · <strong>Q / E</strong> Weaker / stronger coupling · <strong>SPACE</strong> Use · <strong>HOLD SPACE</strong> Go home',
    youAre: 'AN 11D BEING · whole universes float around you like bubbles',
    creature: {
      name: 'THE VISITOR',
      kidLine: 'I’ve seen every world from above. Now I send my light down to help the little sparks still climbing!',
      subtitle: 'a spark that has seen every world from above',
      can: [
        'Close a shell round a sheet-universe (A / D, SPACE)',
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
      { goal: 'Hold each guest inside a shell.', how: 'A guest fills some directions of its space. Choose a shell with A / D that fills all the others, and none of the same. A gap lets the guest slip out; an overlap makes them crash. SPACE closes it. Playing together: one chooses the shell, another closes it.' },
      { goal: 'Send your light down to all four worlds below.', how: 'Choose a window with A / D (0D, 1D, 2D, 3D) and press SPACE to send your light to the spark still climbing there. Do all four. Look closely at the 3D window, and at the 0D one…' },
      { goal: 'Cross to the far shore on the string.', how: 'The thin string is a membrane wrapped round a hidden 11th dimension. Hold E to turn the string coupling up: the 11th dimension grows and the string swells into a tube. When it is green (not red: too wide), hold D to glide across.' },
      { goal: 'Go home to where you began.', how: 'Hold SPACE: everything folds back into one point.' },
    ],
    lockIntros: [
      'A loop drawn round a dot keeps it in, on a page. In a room the dot just hops over, and you need a ball’s whole skin. What would you need round a sheet, when there are ten directions to slip away in?',
      'Below you, four windows look into 0D, 1D, 2D and 3D, where little sparks are still climbing, just as you once did. Send each one your light.',
      'A thin string runs to the far shore, far too thin to cross. But in M-theory a string is really a membrane wrapped round an eleventh dimension, curled too small to see. Make the coupling stronger, and watch.',
      'You have climbed every dimension. Now hold SPACE, and go home.',
    ],
    naradaLocks: [
      'Two with seven, five with four: always nine! Those are the two sheets that live in M-theory. Nobody has seen one yet, but the adding up is certain.',
      'Wait… that rhythm. The song that woke the little spark at the very beginning… was YOU, all along, sending your light back down. And who taught it to you? Tārā.',
      'The string was a membrane all along, wrapped round an eleventh dimension! Witten found it in 1995: make string theory strong enough and an eleventh dimension grows out of it. That is M-theory.',
      'Smaller than the smallest, greater than the greatest. You are home.',
    ],
  },
};

export function beingForm(stage: number): BeingForm | null {
  return BEING_FORMS[stage] ?? null;
}
