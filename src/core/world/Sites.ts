/** 0 a sword, 1 a bow, 2 a captain, 3 a spear, 4 a champion, 5 a great mace, 6 a shade that leaps, 7 a murmurer whose bell guards the rest, 8 a wyrm. */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** The shapes a blow can have: before you; wide, from one side to the other; all round at once; a ring running outward; a leap along a line; an arrow. */
export type Shape = 'cut' | 'sweep' | 'slam' | 'wave' | 'leap' | 'arrow';
/** Where Saṃśaya's doubts have set up camp, and who stands there. Each camp asks something
 * else of you. (Old saves remember blows by place: never put someone stronger where a weaker one stood.) */
export const CAMPS: { name: string; x: number; z: number; who: Rank[] }[] = [
  { name: 'The camp by the east road', x: 95, z: 22, who: [0, 0, 3] },
  { name: 'The camp under the west hill', x: -98, z: -46, who: [0, 1, 2] },
  { name: 'The camp on the snow road', x: -130, z: -95, who: [6, 6, 3, 2] },
  { name: 'The camp of the north shore', x: 175, z: -175, who: [0, 1, 1, 5] },
  { name: 'The camp past the oasis', x: 190, z: 165, who: [0, 0, 3, 7, 2] },
  { name: 'The camp at the south end', x: -80, z: 245, who: [6, 6, 1, 5, 2] },
  { name: 'The camp on the lagoon road', x: -60, z: 350, who: [1, 7, 1, 2] },
  { name: 'The camp in the deep wood', x: -330, z: 285, who: [6, 6, 6, 7, 5] },
  { name: 'The camp below the star hill', x: 300, z: -330, who: [1, 3, 2, 5] },
  { name: 'The camp under the mills', x: -455, z: -215, who: [0, 1, 7, 2, 5] },
];
export const CAMP_R = 24;
