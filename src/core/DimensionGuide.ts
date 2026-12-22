import { formFor, StageForm } from './Form';

/**
 * "What is this dimension?": the explanation behind each world, told simply, with everyday
 * examples and a line of real science (honest about what is proven and what is only an idea).
 * Shown on the stage's opening card and, any time, in the Story Book (B).
 *
 * The ladder: every dimension adds one new direction you can move along.
 *  0D a point · 1D a line · 2D a plane · 3D space (us) · 4D–9D one more direction at right
 *  angles each time (true n-dimensional space) · 10D string theory's six curled directions ·
 *  11D M-theory's interval between two branes.
 * The Watchers' gifts from 5D up (time, branches, folds, matter, laws) are siddhis from the
 * story. The science lines say so; they never claim those powers are what a dimension is.
 */

export interface DimensionInfo {
  /** e.g. "A POINT". */
  name: string;
  /** The new direction this dimension adds. */
  adds: string;
  /** What it is, in one or two sentences a child can follow. */
  what: string;
  /** Ajita’s story, distinct from the science below. */
  projection: string;
  /** When Ajita visits one of the lower worlds in human form. */
  visitorProjection?: string;
  /** Everyday pictures of the idea. */
  examples: string[];
  /** What scientists and mathematicians say (marked when it's only an idea). */
  science: string;
  /** From 4D up: what it would mean for a human to have this power. */
  asHuman?: string;
  /** Something safe and simple to try at home, to feel the idea for yourself. */
  tryIt: string;
}

export const DIMENSIONS: DimensionInfo[] = [
  {
    name: 'A POINT',
    adds: 'nothing yet: no length, no width, no height',
    what: 'A point is a place with no size at all. It is just “here”. You cannot move, because there is nowhere to go.',
    projection: 'The worm above you can swim the length of its thread. Every place it goes casts the same shadow here. That tiny spark is you.',
    visitorProjection: 'Imagine the shadow of a whole thread squeezed into one point. Nothing can move inside that spark, but you can still hear it sing.',
    examples: [
      'Make a dot with a pencil. Now imagine it shrinking forever, smaller than anything. That is a point.',
      'On a map, “you are here” is a point.',
    ],
    science: 'In maths a point has zero size: it is only a position. Scientists think everything we can see in the sky was once squeezed unimaginably small and hot. The whole universe may be far bigger than the part we can see.',
    tryIt: 'Hum a note with a friend. Slide your note slowly up or down: when the two notes are nearly the same you hear a wobble, and when they match it disappears.',
  },
  {
    name: 'A LINE',
    adds: 'LENGTH: forward and back',
    what: 'Stretch a point and you get a line. On a line you can only go forward or back. One number tells you exactly where you are.',
    projection: 'You were the spark. Now you’re the worm. A flatworm swims across a page above you, and its shadow on this line is your body.',
    visitorProjection: 'Imagine your shadow falling along the tightrope. It can travel from end to end, but a step to the side would be invisible to it.',
    examples: [
      'A bead on a necklace string can only slide along it.',
      'A train on a single track can never overtake the train in front.',
    ],
    science: 'A creature on a line can never get around anything in its way. To it, a disk passing through its line looks like a wall that appears, grows, shrinks and vanishes.',
    tryIt: 'Thread a few beads on a string and hold both ends. Can the middle bead get past the others without lifting it off? On a line, nobody overtakes.',
  },
  {
    name: 'A PLANE',
    adds: 'WIDTH: left and right',
    what: 'Add a second direction and you get a flat world, like a drawing on paper. You need two numbers to say where you are, like the squares on a map.',
    projection: 'You’re the flatworm now. When Ajita walks, you follow every step. When Ajita floats straight up, your page tells you nothing has changed.',
    visitorProjection: 'In the theatre, your shadow is a flat person. What would it see if you could step right out of its screen?',
    examples: [
      'Your shadow on the ground is a flat, 2D picture of you.',
      'A coin seen from straight above looks like a circle. From the side it looks like a line.',
    ],
    science: 'A flat creature can never see “up”. A ball passing through its page looks like a dot that grows into a circle, shrinks and vanishes. (From the book “Flatland”, 1884.)',
    tryIt: 'Shine a torch at a toy in a dark room and look at its shadow on the wall. Turn the toy: the same 3D thing makes many different flat shadows.',
  },
  {
    name: 'SPACE',
    adds: 'HEIGHT: up and down',
    what: 'Add “up” and you get our world: length, width and height. You need three numbers to say where something is.',
    projection: 'Look under the glass. The flatworm you remember being lives in your shadow. Whose shadow could you be?',
    examples: [
      'To meet a friend in a tall building you need three things: the street, the house, and the floor.',
      'You can step over a line on the ground. A flatworm never could.',
    ],
    science: 'Your two eyes see two slightly different pictures, and your brain joins them to feel depth. That is how we sense the third dimension.',
    tryIt: 'Close one eye and try to touch the tips of two pencils together. Now open both eyes and try again. Two eyes give you depth.',
  },
  {
    name: 'A FOURTH DIRECTION, W',
    adds: 'W: a direction at right angles to all three you know',
    what: 'Imagine one more direction, at right angles to length, width AND height. We cannot point to it, but maths can work with it easily. It is called W.',
    projection: 'The human in the room below is your 3D shadow. A step through W can make that human grow without taking a single step across the floor.',
    visitorProjection: 'If you can cast a flat shadow on a screen, could your whole body be the shadow of someone walking through W?',
    examples: [
      'You can see inside a square drawn on paper. A 4D being could see inside a closed box the same way.',
      'You can lift a paper cut-out of a left hand and flip it into a right hand. A 4D being could flip your left shoe into a right shoe.',
      'A tesseract (a 4D cube) is made of 8 cubes, the way a cube is made of 6 squares.',
    ],
    science: 'Mathematicians have proven that in four dimensions every knot in a string can be untied without cutting it: the string just slips past itself along W.',
    tryIt: 'Draw a square, draw another square a little to the side, and join their corners: a cube. Now draw two cubes and join their corners: that is a picture of a tesseract.',
    asHuman: 'With a step along W, no locked room could hold you, and nothing could be hidden from you.',
  },
  {
    name: 'A FIFTH DIRECTION, V',
    adds: 'V: one more direction, at right angles to X, Y, Z and W',
    what: 'Add a fifth direction at right angles to all four before it. Five numbers now say where you are. Here a ball of radius 1 holds more room than in any other dimension.',
    projection: 'A human here sees only a slice: the part of each thing at their own W and V. Slide along either, and round things swell and shrink.',
    examples: [
      'A 5-cube has 32 corners, 80 edges and 10 tesseracts for its cells.',
      'The ball of radius 1 has volume 8π²/15 ≈ 5.26 in 5D, the largest of any dimension. After 5D it shrinks toward zero.',
    ],
    science: 'This is exact mathematics. Physics has tried a fifth dimension too: in 1921 Kaluza found that gravity in five dimensions contains electromagnetism, and in 1926 Klein curled the fifth direction into a tiny circle to hide it. Ajita’s power over time in this world is a siddhi from the story, not what a fifth dimension is.',
    tryIt: 'Count corners: a line segment has 2, a square 4, a cube 8. Every new direction doubles them. How many does a 5-cube have? (32.)',
    asHuman: 'You could step round a wall that never ends along W, by going along V. But no planet could keep a steady orbit: if our laws held here, gravity would fall off as 1/r⁴, and every orbit would fall apart.',
  },
  {
    name: 'SIX DIRECTIONS',
    adds: 'U: a sixth direction, and 15 ways to turn',
    what: 'Six directions, each at right angles to all the others. A body here can turn in 15 separate flat planes, n(n−1)/2 of them, instead of our 3.',
    projection: 'One Ajita stayed home. Another climbed the ladder. Three numbers say where one is, three more say where the other is. Together they are one point in six dimensions, and each life is one shadow of it.',
    examples: [
      'A 6-cube has 64 corners.',
      'At least 72 equal balls can touch one ball in 6D. Nobody has proved whether a few more could fit.',
    ],
    science: 'In string theory six extra directions are curled up small, for example into a Calabi–Yau shape. In this world they are large and open, so you can walk along each one. Six numbers are used every day in real physics: two particles need 3 + 3 to say where they are (configuration space), and one particle needs 3 for its place and 3 for its speed (phase space). The two Ajitas come from the story, not from the physics.',
    tryIt: 'List every pair of letters from A, B, C: AB, AC, BC. Those are the 3 planes you can spin in. Now list the pairs from six letters: there are 15.',
    asHuman: 'A left glove could be turned into a right one, and you could spin three ways at once without one spin touching another. But no ordinary knot would hold: every rope could slip free.',
  },
  {
    name: 'SEVEN DIRECTIONS · THE OCTONIONS',
    adds: 'T: a seventh direction, where the cross product returns',
    what: 'In 3D, two arrows give a third arrow at right angles to both: the cross product. That trick fails in every dimension except 3 and 7. In 7D it comes from a number system called the octonions.',
    projection: 'Picture all the paths from your first step drawn on a map. Fold it and two faraway versions of you can meet.',
    examples: [
      'Point your thumb and first finger: your middle finger can point at right angles to both. That is a 3D cross product.',
      'A sphere in seven dimensions can be smooth in 28 different ways, counting mirror images separately: the “exotic spheres”.',
    ],
    science: 'Proved: a cross product of two arrows exists only in 3 and 7 dimensions. It follows from Hurwitz’s theorem: the only number systems you can divide in have 1, 2, 4 or 8 parts (real numbers, complex numbers, quaternions, octonions). Folding to faraway worlds is a story power, not what 7D means.',
    tryIt: 'Draw the Fano plane: 7 dots on 7 lines of three (one line is a circle). Take dots in turn with a friend: three on a line wins. You will never manage a draw.',
    asHuman: 'You could jump to the world where the river dried up, or the lake froze, without waiting a thousand years.',
  },
  {
    name: 'EIGHT DIRECTIONS · E8',
    adds: 'S: an eighth direction, home of the E8 lattice',
    what: 'In 8D there is one perfect way to stack balls, the E8 lattice. In it every ball touches exactly 240 others, the most that can ever fit.',
    projection: 'Every tree you saw grew from the same seed. Here you can see other seeds, each with a whole tree of lives hidden inside.',
    examples: [
      'Greengrocers stack oranges the best possible way for 3D (Kepler guessed it; Hales proved it in 1998).',
      '240 touching balls in 8D is known exactly. In most dimensions nobody knows the true number.',
    ],
    science: 'Maryna Viazovska proved in 2016 that E8 is the densest way to pack balls in 8D, then with others the Leech lattice in 24D, and won the Fields Medal. Making and unmaking matter is Śiva’s gift in the story. Eight dimensions do not create matter.',
    tryIt: 'Push coins together on a table: six fit around one. That is the 2D kissing number. In 3D it is 12, and in 8D it is 240.',
    asHuman: 'You could turn light into matter and its mirror twin, start a universe with the amount you choose, and drop a second stack of worlds into the gaps of the first.',
  },
  {
    name: 'NINE DIRECTIONS · THE SKIN OF THE BALL',
    adds: 'R: a ninth direction, where nearly everything lies near the edge',
    what: 'In high dimensions almost all of a ball sits near its skin. In 9D over 92% of a ball lies in its outer quarter, and two random directions are almost always nearly at right angles.',
    projection: 'In one world a leap brings you home. In another you float away. Each world shows you what one set of rules allows.',
    examples: [
      'An orange in 9D would be almost all peel.',
      'Pack 512 balls of radius 1 into a box of side 4. The ball that fits in the gap in the middle has radius √9 − 1 = 2: it touches the walls. In 10D it would poke out of the box.',
    ],
    science: 'Mathematicians call this concentration of measure, and it is why searching in many dimensions is hard. Turning the laws of nature is a story power, but the number of dimensions really does change the laws: gravity would fall as 1/r⁸ in 9D, and no planet could keep a stable orbit (Ehrenfest, 1917).',
    tryIt: 'Multiply 3/4 by itself nine times: about 0.075. That is the part of a 9D ball that is NOT in its outer quarter.',
    asHuman: 'You could look for one lamp in 19,683 places, and find it in eighteen tries by changing one direction at a time.',
  },
  {
    name: 'THE TINY CURLED DIRECTIONS',
    adds: 'SIX CURLED DIRECTIONS: string theory’s ten (nine of space and one of time)',
    what: 'Superstring theory works only in 10 dimensions: time, the three directions we know, and six more curled into circles far too small to see. The shape they curl into decides which particles and forces a universe has.',
    projection: 'A thread seen from far away could hide a whole circle around it. What might be hidden inside the line you once swam along?',
    examples: [
      'From far away a garden hose looks like a line. An ant on it can walk “around” it: a hidden, curled-up direction.',
      'Walk far enough along a curled direction and you come back to where you started, like walking around the hose.',
    ],
    science: 'Exact: superstring theory is mathematically consistent only in 10 dimensions, with 6 of them curled up small. A Calabi–Yau shape is one way to curl them. Unproven: whether nature is made of strings at all. Experiments look for curled directions by measuring gravity at tiny distances, where it would fall off faster than 1/r².',
    tryIt: 'Look at a garden hose or a straw from across the room: it looks like a line. Now look closely: an ant could walk around it. A tiny direction was hiding there.',
    asHuman: 'You could shrink down to see the hidden dimensions, and tune their shape to choose what kind of universe will grow.',
  },
  {
    name: 'THE ELEVENTH DIMENSION · BRANES',
    adds: 'M: one short extra interval with a brane at each end',
    what: 'M-theory adds an eleventh dimension to string theory’s ten. In one version (Hořava and Witten, 1996) it is a short interval, and each end is a wall-like “brane”. A whole universe could live on a brane.',
    projection: 'Follow Ajita’s light down through the worlds. The human, the flatworm, the worm and the first spark are all you.',
    examples: [
      'Soap bubbles floating in the air: each one could be a whole world.',
      'Two sheets of paper held close together, with a thin gap between them: that gap is the eleventh direction.',
    ],
    science: 'Eleven is also the most dimensions supergravity allows (Nahm, 1978). M-theory itself is unproven, and the idea that a Big Bang began when two branes collided is speculation. India’s old stories tell of universes rising like bubbles from Mahā-Viṣṇu’s breath.',
    tryIt: 'Blow soap bubbles and watch them float. Each one could be a whole universe. Watch what happens when two bubbles touch.',
    asHuman: 'You could walk among whole universes, bring two together to start a new one, and send your light down to the little sparks still climbing.',
  },
];

export function dimensionInfo(stage: number, form: StageForm = formFor(stage)): DimensionInfo {
  const info = DIMENSIONS[Math.max(0, Math.min(DIMENSIONS.length - 1, stage))];
  return form === 'human' && info.visitorProjection ? { ...info, projection: info.visitorProjection } : info;
}
