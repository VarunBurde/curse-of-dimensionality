import { Heart, Silk, Twins, Lantern, EmberCube, Duet } from './Shapes';
import { Wishes, Origami, Forge, Rain, Spindle, Return } from './Worlds';

export function createTrial(dim: number, level: number) {
  if (!Number.isInteger(level) || level < 0 || level > 2) throw new RangeError('Unknown trial');
  switch (dim) {
    case 0:
      return new Heart(level);
    case 1:
      return new Silk(level);
    case 2:
      return new Twins(level);
    case 3:
      return new Lantern(level);
    case 4:
      return new EmberCube(level);
    case 5:
      return new Duet(level);
    case 6:
      return new Wishes(level);
    case 7:
      return new Origami(level);
    case 8:
      return new Forge(level);
    case 9:
      return new Rain(level);
    case 10:
      return new Spindle(level);
    case 11:
      return new Return(level);
    default:
      throw new RangeError('Unknown dimension');
  }
}
export type Trial = ReturnType<typeof createTrial>;

export const TRIAL_CHAPTERS = [
  {
    name: 'The silent bell',
    stages: ['A single heartbeat', 'Twin echoes', 'A chord of light'],
    lesson: 'A point has no room to move. A whole song can still live inside it.',
    hue: 201,
  },
  {
    name: 'The silk crossing',
    stages: ['Firefly ferry', 'The broken necklace', 'A backward leap'],
    lesson: 'On a thread, every leap has just two directions. Turning changes which places you can reach.',
    hue: 166,
  },
  {
    name: 'The mirror garden',
    stages: ['Lotus twins', 'The upside-down pond', 'Opposite shores'],
    lesson: 'The same step can send two shadows in opposite directions. A wall can bring them back together.',
    hue: 184,
  },
  {
    name: 'The moon lantern',
    stages: ['Two walls, one flame', 'The crooked stair', 'The folded wing'],
    lesson: 'Each wall hides a different direction. Together the two shadows tell you more about the body.',
    hue: 26,
  },
  {
    name: 'The ember vault',
    stages: ['A door called W', 'Ashes in the inner sky', 'The last crossing'],
    lesson: 'Two cubes joined along W make one tesseract. Every vertex has four ways out.',
    hue: 256,
  },
  {
    name: 'Yesterday’s duet',
    stages: ['Three beats apart', 'The second verse', 'Dance of the echoes'],
    lesson: 'Your echo follows the path you wrote a few beats ago. You played both halves of the duet.',
    hue: 217,
  },
  {
    name: 'The wishing tree',
    stages: ['The first fork', 'Four wishes', 'A forest of futures'],
    lesson:
      'A single path hides the branches it passed by. From above, you can see all the lives that might have been.',
    hue: 153,
  },
  {
    name: 'The folded river',
    stages: ['Paper boats', 'Distant banks', 'A river in a letter'],
    lesson: 'Two points a whole page apart can meet in a single fold.',
    hue: 190,
  },
  {
    name: 'A forge for stars',
    stages: ['First light', 'Binary suns', 'A family of stars'],
    lesson: 'One sky, the same amount of matter, many ways for the stars to be born.',
    hue: 16,
  },
  {
    name: 'Upside-down rain',
    stages: ['Rain on the ceiling', 'The wandering sky', 'Waterfall of stars'],
    lesson: 'The walls stayed in place. Changing one law changed every journey between them.',
    hue: 275,
  },
  {
    name: 'The hidden spindle',
    stages: ['The pearl within', 'A spiral of silk', 'Five secret circles'],
    lesson: 'Look closely at an apparent point. In this world, there are whole circles hidden there.',
    hue: 317,
  },
  {
    name: 'The ocean remembers',
    stages: ['A second sky', 'The shadow between', 'Tārā’s last note'],
    lesson: 'Two worlds, one page, a line and a spark. At the end of the journey, every shadow sings with you.',
    hue: 235,
  },
];
export const TRIAL_COUNT = TRIAL_CHAPTERS.reduce((n, c) => n + c.stages.length, 0);
