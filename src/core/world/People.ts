/** How somebody looks and sounds, so that no two people you meet are the same person in other clothes. */
export type Hair = 'knot' | 'short' | 'braid' | 'bald' | 'turban' | 'shawl' | 'cap' | 'straw' | 'bun' | 'curls';
export type Beard = '' | 'moustache' | 'short' | 'long';
export type Wear = 'sari' | 'kurta' | 'dhoti' | 'robe' | 'chuba';
export type Print = 'plain' | 'stripes' | 'dots' | 'checks' | 'zigzag';
/** A thing in the hand (or on the head), or empty hands on the hips, folded before them or behind them. */
export type Has = '' | 'staff' | 'pot' | 'basket' | 'book' | 'load' | 'hips' | 'clasp' | 'behind';
export interface Look {
  skin: number;
  hair: number;
  style: Hair;
  /** The colour of a turban, shawl, cap or tie. */
  cloth: number;
  beard: Beard;
  /** Width of the face, length of the jaw, size of nose and eyes: 1 is Ajita's. */
  wide: number;
  long: number;
  nose: number;
  eyes: number;
  /** Lines round the eyes and mouth. */
  old: boolean;
  glasses?: boolean;
  /** Girth: 1 is slim. */
  girth: number;
  /** The colours of their clothes: the main cloth, the second one and the border. */
  coat: [number, number, number];
  wear: Wear;
  print: Print;
  /** What they have with them, or how they stand. */
  has: Has;
}
export interface Voice {
  sex: 'f' | 'm';
  /** 1 is ordinary. */
  pitch: number;
  rate: number;
}
const SKINS = [0xc98a5e, 0xa8683e, 0x8a5230, 0xd8a070, 0x6e4128, 0xb87848, 0xe0b088],
  BLACK = 0x1c161c,
  GREY = 0xa8a4a0,
  WHITE = 0xe8e4dc;
const who = (skin: number, style: Hair, cloth: number, hair: number, beard: Beard, face: [number, number, number, number], girth: number, coat: [number, number, number], [wear, print, has]: [Wear, Print, Has], sex: 'f' | 'm', pitch: number, rate: number, more: Partial<Look> = {}): Look & { voice: Voice } => ({
  skin: SKINS[skin], hair, style, cloth, beard, wide: face[0], long: face[1], nose: face[2], eyes: face[3], old: hair !== BLACK, girth, coat, wear, print, has, voice: { sex, pitch, rate }, ...more,
});
/** By place in FOLK. */
export const PEOPLE = [
  who(1, 'braid', 0xff5a7a, BLACK, '', [1.06, 0.88, 0.7, 1.32], 0.92, [0xf2a02a, 0xd8486a, 0xfff0c8], ['kurta', 'dots', ''], 'f', 1.55, 1.06), // Tārā
  who(2, 'turban', 0xd8a040, BLACK, 'moustache', [0.98, 1.06, 1.15, 0.92], 1.05, [0x7a5a34, 0xe8d8b0, 0xa8682e], ['dhoti', 'plain', 'staff'], 'm', 0.95, 0.95), // Mohan
  who(5, 'short', 0, BLACK, 'short', [1.12, 0.96, 1.2, 0.95], 1.34, [0xb05030, 0xe8c8a0, 0x6a2c1c], ['dhoti', 'checks', 'pot'], 'm', 0.8, 0.98), // Kumbha
  who(2, 'straw', 0xd8bc70, GREY, 'long', [0.93, 1.1, 1.25, 0.85], 0.92, [0x3f6a7a, 0xd8d0b8, 0x24424e], ['dhoti', 'stripes', 'staff'], 'm', 0.72, 0.82), // Old Setu
  who(3, 'shawl', 0x7a2a8a, BLACK, '', [0.95, 1.04, 1.05, 1.1], 1, [0x9a3a9a, 0xf2c14e, 0x4a1a5a], ['robe', 'zigzag', 'hips'], 'f', 0.88, 0.96), // Zahra
  who(6, 'bald', 0, GREY, '', [1.08, 0.98, 1.05, 0.8], 1.16, [0x8a1f24, 0xe8a030, 0xe8a030], ['robe', 'plain', 'clasp'], 'm', 0.68, 0.8), // Lama Tenzin
  who(0, 'bun', 0x3fa07a, BLACK, '', [1, 0.95, 0.9, 1.15], 1.02, [0x3fa07a, 0xffe2a0, 0x1f5a48], ['sari', 'dots', 'basket'], 'f', 1.12, 1.04), // Meera
  who(5, 'short', 0, BLACK, 'short', [0.94, 1.08, 1.2, 0.95], 0.98, [0x2f5a9a, 0xf4efe0, 0xc89a3a], ['kurta', 'stripes', 'hips'], 'm', 1.04, 1.04), // Iqbal
  who(6, 'cap', 0xd94f3a, BLACK, '', [1.1, 0.92, 0.8, 0.92], 1.08, [0x3a6fb5, 0xf2f6ff, 0xd94f3a], ['chuba', 'plain', 'clasp'], 'f', 1, 0.98), // Pema
  who(1, 'braid', 0x4ac0c8, BLACK, '', [0.97, 1, 1, 1.05], 1.04, [0x1f7a8a, 0xf2e0b8, 0xe07a4a], ['sari', 'stripes', 'staff'], 'f', 0.95, 0.97), // Nāvika
  who(3, 'cap', 0x24304a, BLACK, 'moustache', [1.04, 1, 1.3, 0.95], 1.2, [0xe8e4d8, 0x2a3a6a, 0xc03a2a], ['kurta', 'plain', 'behind'], 'm', 0.86, 1), // Rustam
  who(4, 'curls', 0, BLACK, '', [1, 1.02, 1.05, 1.12], 0.96, [0x4a6a2a, 0xe8c878, 0x2a3a18], ['sari', 'zigzag', 'clasp'], 'f', 0.82, 0.85), // Āraṇyā
  who(4, 'curls', 0, BLACK, 'short', [0.96, 0.98, 1.1, 1.02], 0.94, [0xe0a030, 0x5a3a1a, 0x5a3a1a], ['dhoti', 'plain', 'pot'], 'm', 1.2, 1.12), // Kanu
  who(0, 'bun', 0x2a2a6a, GREY, '', [0.92, 1.05, 1, 1], 0.95, [0x2a2f6a, 0xe8e2ff, 0xc8a84a], ['sari', 'dots', 'book'], 'f', 0.92, 0.94, { glasses: true }), // Vidyā
  who(3, 'cap', 0xf4efe0, WHITE, 'long', [0.94, 1.02, 1.2, 0.95], 0.95, [0x7a7266, 0xf4efe0, 0x3a4a5a], ['robe', 'checks', 'book'], 'm', 0.84, 0.88, { glasses: true }), // Mirza
  who(6, 'cap', 0xf2c14e, BLACK, 'moustache', [1.14, 0.94, 0.95, 0.82], 1.28, [0x9a4a2a, 0xf2d8a0, 0x3a5a7a], ['chuba', 'zigzag', 'hips'], 'm', 0.76, 0.96), // Dorje
  who(6, 'bald', 0, WHITE, 'long', [1.02, 1.08, 1.15, 0.78], 0.94, [0xb8a078, 0x7a3a2a, 0x7a3a2a], ['chuba', 'plain', 'staff'], 'm', 0.62, 0.76), // Grandfather Sonam
  who(5, 'shawl', 0xe8e4da, WHITE, '', [0.98, 1.04, 1.1, 0.92], 1, [0x5a6a8a, 0xf4f0e4, 0xc8b060], ['sari', 'checks', 'book'], 'f', 0.76, 0.84), // Smṛti
  who(1, 'short', 0, BLACK, '', [1.08, 0.88, 0.7, 1.3], 0.92, [0x4aa0e0, 0xfff0d0, 0xe85a4a], ['kurta', 'stripes', 'behind'], 'm', 1.6, 1.08), // the boy
];
/** Anyone else who passes by: the same person for the same number. `cold`: dressed for snow and wind. */
export function passerby(i: number, cold = false): Look {
  const n = (k: number, of: number) => Math.floor(Math.abs(Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % of),
    woman = n(1, 2) === 1,
    old = n(2, 4) === 0,
    dyes: [number, number, number][] = [[0xc0502a, 0xf4e0b0, 0x5a1a10], [0x2f6a5a, 0xf2e0a0, 0x173a30], [0xa03a6a, 0xf8d8b0, 0x4a1a3a], [0x3a5aa0, 0xe8d070, 0x1d2a4a], [0xe8e2d0, 0xc0402a, 0xc0402a], [0xd89a2a, 0x6a2a1a, 0x6a2a1a], [0x6a4a8a, 0xf0d8f0, 0x2a1a4a], [0x7a8a3a, 0xf0dca0, 0x3a4a1a]];
  const look: Look = {
    skin: SKINS[n(3, SKINS.length)], hair: old ? [GREY, WHITE][n(4, 2)] : [BLACK, 0x33211a][n(4, 2)], style: (woman ? ['braid', 'bun', 'shawl', 'curls', 'knot'] : ['short', 'turban', 'cap', 'bald', 'curls', 'straw'])[n(5, woman ? 5 : 6)] as Hair,
    cloth: [0xd94f3a, 0xf2c14e, 0x3a4fa0, 0xf4efe0, 0x2f8a6a, 0xb04a8a][n(6, 6)], beard: woman ? '' : (['', 'moustache', 'short', old ? 'long' : ''] as Beard[])[n(7, 4)],
    wide: 0.92 + n(8, 10) * 0.024, long: 0.92 + n(9, 10) * 0.02, nose: 0.8 + n(10, 10) * 0.055, eyes: 0.88 + n(11, 10) * 0.03, old, glasses: n(12, 9) === 0, girth: 0.92 + n(13, 10) * 0.045, coat: dyes[n(14, dyes.length)], ...(woman
      ? { wear: (['sari', 'kurta', 'sari', 'robe'] as const)[i % 4], has: (['load', '', 'basket', 'load', ''] as const)[n(16, 5)] }
      : { wear: (['kurta', 'dhoti', 'robe'] as const)[i % 3], has: (['', 'staff', 'behind', 'load', 'basket'] as const)[n(16, 5)] }),
    print: (['plain', 'stripes', 'dots', 'checks', 'zigzag'] as const)[(i * 2 + 1) % 5],
  };
  return cold ? { ...look, wear: i % 3 === 2 ? 'robe' : 'chuba', style: woman ? 'shawl' : 'cap' } : look;
}
/** Nārada has the oldest voice in the world, and is in no hurry; everyone unknown is somebody ordinary. */
const NARADA: Voice = { sex: 'm', pitch: 0.92, rate: 0.93 };
export function voiceOf(name: string, folk: { name: string }[]): Voice {
  if (!name || name === 'Nārada') return NARADA;
  // (lines sometimes give only the first word of a name)
  const i = folk.findIndex((f) => f.name === name || f.name.split(/[ ,]/)[0] === name);
  return i < 0 ? { sex: 'm', pitch: 1, rate: 0.98 } : PEOPLE[i].voice;
}
