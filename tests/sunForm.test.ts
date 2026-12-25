import { expect, it } from 'vitest';
import { mane } from '../src/entities/SunForm';

// One value that is not a number reaches the bloom as a black block over the whole picture.
it('hair of fire has a number for every place, normal and colour', () => {
  const g = mane();
  for (const name of ['position', 'normal', 'color']) expect(Array.from(g.attributes[name].array).every(Number.isFinite), name).toBe(true);
});
