import { defaultForm, formFor } from './Form';

/**
 * What is happening in each puzzle of the first five worlds (0D–4D), told by Nārada as the
 * puzzle begins: the idea behind it, with an everyday example. (The human-scale worlds, 5D and
 * up, tell their own story beats as each lock begins.) null: the stage says it itself.
 */
export const LOCK_INTROS: (string | null)[][] = [
  // 0D · the spark
  [
    'Look down. Wherever the worm goes, its shadow lands on the same point. That little light is you, Ajita. Somewhere in the dark hangs a great bell. You are far too small to ring it with one push. So don’t use one.',
    'Listen to this hum. It sounds like one thing. But every sound in the world, a drum, a river, your sister’s voice, is made of plain pure notes added together. Joseph Fourier found that out, and it can be undone.',
    'A point can’t move, but it can remember. Nārada plays a little rhythm on his veena; play it back to him, with the same gaps between the beats. Rhythm is order in time.',
    'Now you sing a note together with Nārada. If your note is a little too high or too low, the two notes wobble: wah-wah-wah. Slide yours until the wobble stops. That is how musicians tune a veena.',
    'Two waves can add up… or cancel out. If your wave pushes exactly when the other pulls, they wipe each other out and everything goes still. Noise-cancelling headphones work this way.',
    'Hold both notes at once and you are pulled two ways, like dough stretched from both ends. That is how a new dimension begins: a new direction to stretch into.',
  ],
  // 1D · the thread
  [
    'Try W and S. The flatworm moves, but your shadow stays put. Watch for a slice of the golden disk to clear, then swim right with D.',
    'Now a ring passes through. To you it is two walls with a little room between them. It’s hollow because it’s round, but you only ever meet its slice.',
    'A row of beads, and no way round: on a line nobody passes anybody. But strike one end, and see what the far end does.',
    'Now the lights go out. This is how a worm on a line really lives: it pings and listens. Three doors open and shut ahead of you. An echo from twice as far comes back twice as late, so listen to how late it is.',
    'A wall blocks the way to the beacon. But who says your line has ends? Swim the other way, far enough, and see where you come out.',
    'Squash a ruler from both ends and it bows out sideways. A short ruler is stubborn and a long one gives. Two props are keeping your line short: pull them out, then push, and it will bow into a brand-new direction: width!',
  ],
  // 2D · the storybook
  [
    'Try Q and E. Ajita floats higher or lower and the flatworm stays put. Now look at the gold shape. It shows just the part of a toy that touches your page.',
    'A donut hangs above your page. Where it cuts the paper you see two circles. Lower it, and they join into one ring you can cross.',
    'Hold a toy in front of a lamp: its shadow is a flat picture of it. Turn the toy, and the shadow changes shape. Make each shadow match its door.',
    'In Flatland everyone is a polygon, and the more sides, the higher the rank. But your eye is a line: every citizen looks like one stroke. Go round them and count the corners in the shading.',
    'A box with no door holds the key. You can’t get in, but a foot from above can: Vāmana’s stride lands inside without crossing any wall.',
    'With Trivikrama’s hop you lift into the third direction for a moment and land past any wall. To other flat creatures, you simply vanish and reappear.',
    'One thread, eight seeds. Lay the thread as a triangle, a square, a hexagon or a circle: it is always the same length, but it does not always hold the same amount of page.',
    'Slide or spin a “b” all you like: it never becomes a “d”. But flip it through the third direction, like turning a page over, and backwards becomes forwards.',
    'This page was glued into a loop with a half twist. The lotuses are printed on its back, where no flat creature can go… on an ordinary page.',
    'A giant ball is rising through your page: its circle grows and grows. Ride it, and you’ll be lifted right out of Flatland into height.',
  ],
  // 3D · the temple
  [
    'Stay on the star. Tilt the light with Q and E. Your flatworm can touch the ring. Your hands can lift it right out of the page.',
    'A 3D object shows a different shadow from each side. One block can be a circle, a square and a triangle, depending on how you turn it.',
    'Throw a lamp round a heavy stone and it falls, and keeps missing. In a world with three directions, and hardly any other, what you throw comes back to your hand.',
    'Scattered pieces line up into one picture from only one spot. Your two eyes find the place where the jumble becomes whole.',
    'Hanumān lends you His sizes: Z for tiny, X for giant. To a 4D being, that is only moving along W. But in 3D, grow twice as tall and you are twice as wide and twice as deep: eight times the weight. But your strength only grows four times. Fetch the flame through the mouse door, and find out what each size can do.',
    'You can’t turn a left glove into a right one by turning it around. But turn it through W, the fourth direction, and it comes back as its mirror image.',
    'A glass box sealed on all six sides is still open along W. Step a little way into W, move, step back: you are inside, and no wall was broken.',
    'On a page, faces meeting at a corner must make exactly a full turn to lie flat. In 3D, if they make less, they fold up into a solid. How many perfect solids can you build that way?',
    'Six walls can hold a human. They cannot hold someone who steps along W. Follow Hanumān’s leap!',
  ],
  // 4D · the tesseract
  [
    'Watch what a step through W does to the human below. Each bridge also has its own place in W. Change bridges where they meet.',
    'Six walls hold a thing in three directions. In four it needs eight: a tesseract has eight cells. The core is alive, and it knows about the two that are open.',
    'Three locked chests. To any 3D eye their insides are hidden. But you can see inside a square drawn on paper, from above; from W, you can see inside a closed box. Slide along W and look.',
    null,
    'In Flatland, a 3D toy cast many different flat shadows as you turned it. A tesseract casts 3D shadows the same way. Turn it through W and watch its shadow change shape.',
    'In our space, two planes always meet in a line. In four directions they can meet in a single point, so a thing can turn in both at once and neither turn disturbs the other.',
  ],
];

export function lockIntro(stage: number, lock: number): string | null {
  // (Played in its other form, a stage tells its own story: these lines are the creature's)
  if (formFor(stage) !== defaultForm(stage)) return null;
  return LOCK_INTROS[stage]?.[lock] ?? null;
}
