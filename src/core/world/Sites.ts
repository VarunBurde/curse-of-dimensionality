/** 0 a sword, 3 a spear, 2 a captain, 4 a champion. */
export type Rank = 0 | 2 | 3 | 4;
/** Where Saṃśaya's doubts have set up camp, and who stands there: 0 a sword, 3 a spear, 2 a captain. */
export const CAMPS: { name: string; x: number; z: number; who: Rank[] }[] = [
  { name: 'The camp by the east road', x: 95, z: 22, who: [0, 0, 3] },
  { name: 'The camp under the west hill', x: -98, z: -46, who: [0, 3, 2] },
  { name: 'The camp on the snow road', x: -130, z: -95, who: [0, 0, 3, 2] },
  { name: 'The camp of the north shore', x: 175, z: -175, who: [0, 3, 3, 2] },
  { name: 'The camp past the oasis', x: 190, z: 165, who: [0, 0, 3, 3, 2] },
  { name: 'The camp at the south end', x: -80, z: 245, who: [0, 0, 3, 2, 2] },
  { name: 'The camp on the lagoon road', x: -60, z: 350, who: [0, 3, 0, 2] },
  { name: 'The camp in the deep wood', x: -330, z: 285, who: [0, 0, 3, 3, 2] },
  { name: 'The camp below the star hill', x: 300, z: -330, who: [0, 3, 2, 2] },
  { name: 'The camp under the mills', x: -455, z: -215, who: [0, 0, 3, 2, 2] },
];
export const CAMP_R = 24;
