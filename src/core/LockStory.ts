import { defaultForm, formFor } from './Form';
import { activeSlot, activeTrial } from './CoopTrials';

/**
 * What is happening in each puzzle of the first five worlds (0D–4D), told by Nārada as the
 * puzzle begins: the idea behind it, with an everyday example. (The human-scale worlds, 5D and
 * up, tell their own story beats as each lock begins.) null: the stage says it itself.
 */
export const LOCK_INTROS: (string | null)[][] = [
  // 0D · the spark
  [
    'You are a point: a place with no size at all. Is there anywhere to go? Try every way you can think of.',
    'Even a point can feel two different sides: a cold tide from one way, a warm tide from the other. Two sides are the first hint of a direction.',
    'A point can’t move, but it can remember. Nārada plays a little rhythm on his veena; play it back to him, with the same gaps between the beats. Rhythm is order in time.',
    'Now you sing a note together with Nārada. If your note is a little too high or too low, the two notes wobble: wah-wah-wah. Slide yours until the wobble stops. That is how musicians tune a veena.',
    'Two waves can add up… or cancel out. If your wave pushes exactly when the other pulls, they wipe each other out and everything goes still. Noise-cancelling headphones work this way.',
    'Hold both notes at once and you are pulled two ways, like dough stretched from both ends. That is how a new dimension begins: a new direction to stretch into.',
  ],
  // 1D · the thread
  [
    'On a line you can never see around anything. A round disk sliding across your line looks like a wall that grows, shrinks and vanishes. Wait until it’s gone.',
    'Now a ring passes through. To you it is two walls with a little room between them. It’s hollow because it’s round, but you only ever meet its slice.',
    'Flat shapes are drifting through your line. You can only feel the slice where each one crosses. Watch how that slice grows and shrinks: that tells you its shape.',
    'Now the lights go out. This is how a worm on a line really lives: it pings and listens. Three doors open and shut ahead of you; only their echoes on the sonar strip tell you when.',
    'A wall blocks the way to the beacon. But who says your line has ends? Swim the other way, far enough, and see where you come out.',
    'Squash a ruler from both ends and it bows out sideways. Push the golden block hard enough and your line will bow out into a brand-new direction: width!',
  ],
  // 2D · the storybook
  [
    'A 3D toy passing through your page only shows you its slice: a ball is a circle that grows and then shrinks; a block is a square that stays the same size.',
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
    'Now YOU are the one above the page. Look down at the flatworm’s world under the glass: you can lift things out of it, the way the foot lifted you.',
    'A 3D object shows a different shadow from each side. One block can be a circle, a square and a triangle, depending on how you turn it.',
    'Hanumān can become tiny or huge. To us that looks like magic; to a 4D being it’s just moving along W, like a ball passing through Flatland that grows and shrinks.',
    'Scattered pieces line up into one picture from only one spot. Your two eyes find the place where the jumble becomes whole.',
    'In 3D, grow twice as tall and you are twice as wide and twice as deep: eight times the weight. But your strength only grows four times. Hanumān lent you his sizes: find out what each one can do.',
    'You can’t turn a left glove into a right one by turning it around. But turn it through W, the fourth direction, and it comes back as its mirror image.',
    'A glass box sealed on all six sides is still open along W. Step a little way into W, move, step back: you are inside, and no wall was broken.',
    'On a page, faces meeting at a corner must make exactly a full turn to lie flat. In 3D, if they make less, they fold up into a solid. How many perfect solids can you build that way?',
    'Six walls can hold a human. They cannot hold someone who steps along W. Follow Hanumān’s leap!',
  ],
  // 4D · the tesseract
  [
    'You live in four dimensions now. Each bridge here exists only at certain values of W, the way each floor of a building exists at a certain height. Slide along W as you cross.',
    'A 3D box has 6 walls, but here the core can escape along W, the way a flatworm’s square can’t stop a ball from above. A tesseract has 8 cells: cap both W-ends.',
    'Three locked chests. To any 3D eye their insides are hidden. But you can see inside a square drawn on paper, from above; from W, you can see inside a closed box. Slide along W and look.',
    null,
    'In Flatland, a 3D toy cast many different flat shadows as you turned it. A tesseract casts 3D shadows the same way. Turn it through W and watch its shadow change shape.',
    'Kṛṣṇa is Time itself. Leave a copy of yourself on each plate at its own W: you from three different moments, all holding at once.',
  ],
];

export function lockIntro(stage: number, combinedLock: number): string | null {
  // Co-op team trials introduce themselves, whatever form the world is played in
  const trial = activeTrial(stage, combinedLock);
  if (trial) return trial.intro;
  const slot = activeSlot(stage, combinedLock);
  const lock = slot.kind === 'inner' ? slot.lock : combinedLock;
  // (Played in its other form, a stage tells its own story: these lines are the creature's)
  if (formFor(stage) !== defaultForm(stage)) return null;
  return LOCK_INTROS[stage]?.[lock] ?? null;
}
