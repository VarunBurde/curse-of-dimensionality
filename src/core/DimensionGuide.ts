import { formFor, StageForm } from './Form';

/**
 * "What is this dimension?": the explanation behind each world, told simply, with everyday
 * examples and a line of real science (honest about what is proven and what is only an idea).
 * Shown on the stage's opening card and, any time, in the Story Book (B).
 *
 * The ladder: every dimension adds one new direction you can move along.
 *  0D a point · 1D a line · 2D a plane · 3D space (us) · 4D a fourth direction, W ·
 *  5D time as a road · 6D branches of possibility · 7D the fold (every possible world from one
 *  beginning) · 8D different beginnings · 9D different laws · 10D the tiny curled-up dimensions
 *  that decide the laws · 11D the ocean where whole universes float.
 * (From 5D up this follows the popular "branching" picture of higher dimensions; 10D and 11D
 * also match string theory and M-theory.)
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
    science: 'In maths a point has zero size: it is only a position. Scientists think our whole universe began unimaginably small and hot, almost like a point.',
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
    name: 'TIME AS A ROAD',
    adds: 'TIME: yesterday and tomorrow become places you can walk to',
    what: 'You have always moved through time, but only one way, and only at one speed. In 5D, time becomes a direction you can walk along, backwards or forwards, like a road.',
    projection: 'Imagine your whole life drawn as a thread. The Ajita that Tārā sees at any moment is just one point on it.',
    examples: [
      'A film reel holds the whole story at once. You watch it frame by frame, but you could look at any frame you like.',
      'A seed, a sapling and a great tree are the same thing at different times.',
    ],
    science: 'Einstein joined space and time together into “spacetime”. Your whole life is a long shape in it, from birth onward, called a worldline.',
    tryIt: 'Take a photo of a plant or a puddle at the same time every day for a week, then flip through them quickly. You are walking along time, backwards and forwards.',
    asHuman: 'You could rewind a broken pot until it is whole, or fast-forward a seed into a tree. You could even meet yourself from a minute ago.',
  },
  {
    name: 'BRANCHES OF POSSIBILITY',
    adds: 'BRANCHES: the different ways the future could go',
    what: 'Every time you choose, the future could go one way or another. In 6D, all those possible futures lie side by side like the branches of a tree, and you can step sideways from one to another.',
    projection: 'One Ajita stayed home. Another climbed the ladder. Imagine a tree that holds both lives. From inside one branch you see only one life.',
    examples: [
      'A “choose your own adventure” book holds many stories at once. You only read one path, but every page is there.',
      'If you had said “yes” instead of “no” this morning, your day would be a different branch.',
    ],
    science: 'The “many-worlds” idea in physics says every possible outcome really happens, each in its own branch. It is only an idea: nobody knows yet if it is true.',
    tryIt: 'Write a tiny story with a choice in it: “If you open the door, go to page 2; if not, go to page 3.” Every choice makes a new branch.',
    asHuman: 'You could make a choice, then visit the world where you chose the other way, and bring something back.',
  },
  {
    name: 'THE FOLD',
    adds: 'A FOLD: every possible world from the same beginning, touching',
    what: 'Walking branch by branch is slow. In 7D you can fold the whole map of possible worlds so that any two touch, and step straight from one to the other. Every world here began from the same first moment, with the same rules.',
    projection: 'Picture all the paths from your first step drawn on a map. Fold it and two faraway versions of you can meet.',
    examples: [
      'Fold a paper map so two far-apart cities touch: one step takes you from one to the other.',
      'The world where it rained less, the world with an ice age, the world where the forest grew taller: all possible, all from the same beginning.',
    ],
    science: 'Science-fiction “wormholes” use the same trick: fold space so two far places touch. Real wormholes are allowed by Einstein’s maths but have never been found.',
    tryIt: 'Draw two dots at opposite ends of a sheet of paper. Fold the paper so the dots touch. That is a shortcut through a fold.',
    asHuman: 'You could jump to the world where the river dried up, or the lake froze, without waiting a thousand years.',
  },
  {
    name: 'DIFFERENT BEGINNINGS',
    adds: 'BEGINNINGS: universes that started differently',
    what: 'Our universe began one particular way, with a particular amount of matter. In 8D are universes that began differently: with more matter, less matter, or none.',
    projection: 'Every tree you saw grew from the same seed. Here you can see other seeds, each with a whole tree of lives hidden inside.',
    examples: [
      'Bake cakes with different amounts of flour: too little and it won’t rise, too much and it’s a brick.',
      'Plant the same seed in different soil and you get a different tree.',
    ],
    science: 'Matter and energy are two forms of the same thing (Einstein’s E = mc²). Scientists think a little more or less matter at the start would have made a universe with no stars at all.',
    tryIt: 'Make two balls of play-dough, one with a little dough and one with a lot. Which one keeps its shape when you squash it? The amount you start with changes everything.',
    asHuman: 'You could create matter out of energy, destroy it back into energy, and start a whole new universe with the amount you choose.',
  },
  {
    name: 'DIFFERENT LAWS',
    adds: 'LAWS: the rules of nature themselves',
    what: 'Every universe has rules: how strongly things pull on each other (gravity), how space bends, how light travels. In 9D the rules themselves can be different.',
    projection: 'In one world a leap brings you home. In another you float away. Each world shows you what one set of rules allows.',
    examples: [
      'In a board game you could change the rules: let pieces jump twice, or make the board stretch.',
      'On the Moon, gravity is six times weaker, so astronauts bounce high with every step.',
    ],
    science: 'Einstein showed gravity is really space being bent, like a heavy ball on a trampoline. If gravity were much stronger, stars would burn out quickly; much weaker, and they would never light up at all.',
    tryIt: 'Stretch a bedsheet tight with a grown-up, put a heavy fruit in the middle, and roll a small ball across it. The ball curves around the dip: that is how bent space makes gravity.',
    asHuman: 'You could turn gravity down and leap like Hanumān, or bend space so a far cliff comes near.',
  },
  {
    name: 'THE HIDDEN CURLED DIMENSIONS',
    adds: 'TINY CURLED DIRECTIONS hidden inside every point',
    what: 'String theory says there are extra dimensions curled up so small we can never see them. The shape they curl into decides the rules of a universe.',
    projection: 'A thread seen from far away could hide a whole circle around it. What might be hidden inside the line you once swam along?',
    examples: [
      'From far away a garden hose looks like a line. An ant on it can walk “around” it: a hidden, curled-up direction.',
      'A lotus bud holds the whole flower folded up inside it, before it opens.',
    ],
    science: 'In string theory, 6 extra dimensions curl into shapes called Calabi–Yau spaces. Each way of curling gives a different universe. It is a beautiful idea, but not yet proven.',
    tryIt: 'Look at a garden hose or a straw from across the room: it looks like a line. Now look closely: an ant could walk around it. A tiny direction was hiding there.',
    asHuman: 'You could shrink down to see the hidden dimensions, and tune their shape to choose what kind of universe will grow.',
  },
  {
    name: 'THE OCEAN OF UNIVERSES',
    adds: 'THE 11TH DIMENSION: where whole universes float',
    what: 'M-theory adds one more dimension. In it, whole universes float like bubbles or thin sheets. When two of them touch, a new universe might begin.',
    projection: 'Follow Ajita’s light down through the worlds. The human, the flatworm, the worm and the first spark are all you.',
    examples: [
      'Soap bubbles floating in the air: each one could be a whole world.',
      'Two sheets of paper brought together until they touch, and something new begins where they meet.',
    ],
    science: 'Some physicists suggest our Big Bang happened when two “branes” (sheet-shaped universes) collided. It is an unproven idea. India’s old stories tell of universes rising like bubbles from Mahā-Viṣṇu’s breath.',
    tryIt: 'Blow soap bubbles and watch them float. Each one could be a whole universe. Watch what happens when two bubbles touch.',
    asHuman: 'You could walk among whole universes, bring two together to start a new one, and send your light down to the little sparks still climbing.',
  },
];

export function dimensionInfo(stage: number, form: StageForm = formFor(stage)): DimensionInfo {
  const info = DIMENSIONS[Math.max(0, Math.min(DIMENSIONS.length - 1, stage))];
  return form === 'human' && info.visitorProjection ? { ...info, projection: info.visitorProjection } : info;
}
