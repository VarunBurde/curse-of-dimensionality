import { gap } from './Globe';
import { WAYMARKS } from './Waymarks';

/** What the townsfolk have heard of each place of the outland, in the order of `WAYMARKS`; {way} is where it lies from here. */
export const RUMOURS: string[] = [
  'There is a bridge to the {way} with no river under it. My uncle fished from it anyway.',
  'Out to the {way} is a hill somebody rounded off by hand. You could ride right over it, they say.',
  'To the {way} there are stairs that only go down. Nobody has told me what is at the bottom.',
  'A trader slept in a hall to the {way}, and woke with snow on his face. All pillars, he said, and no roof.',
  'When the wind is right you can hear them quarrel, to the {way}. Mills. Nine of them.',
  'My cousin tried to milk a rock, to the {way}. It was dark. They all looked like cows.',
  'There is a lake to the {way} that a heron crosses in two beats. A rider tried it. He is a good swimmer now.',
  'The road to the {way} jumps over itself. I do not know how else to say it.',
  'Somebody built gates to the {way}, one after another, and forgot the wall.',
  'Three elephants stand to the {way}, taller than any house. They have been about to leave for a thousand years.',
  'To the {way} lie two wheels as high as a hill. I would like to have seen the cart.',
  'On a clear night there is a light low to the {way}, and it is no star. It is too many for a star.',
  'There is a stair to the {way} that ends in the air. Go at noon and look at its shadow.',
  'I sheltered from the rain to the {way}, under an umbrella with room for my whole village.',
  'Something long lies to the {way}, half of it under the ground. It did not move while I looked. I did not look long.',
];

/** The nearest place that nobody here has found and nobody has yet talked of, or −1. Both are bits, as in `Found`. */
export function rumourAt(x: number, z: number, found: number, told: number): number {
  let best = -1,
    near = Infinity;
  WAYMARKS.forEach((w, i) => {
    const d = Math.hypot(gap(x, w.x), gap(z, w.z));
    if (!((found | told) & (1 << i)) && d < near) (best = i), (near = d);
  });
  return best;
}
