import type { PuzzleFactory } from './kit';
import { D0 } from './d0';
import { D1 } from './d1';
import { D2 } from './d2';
import { D3, D4 } from './d3d4';
import { D5, D6 } from './d5d6';
import { D7, D8 } from './d7d8';
import { D9 } from './d9';
import { D10, D11 } from './d10d11';

/** Every team-trial puzzle by id (see src/core/TrialCatalog.ts for their names and words). */
export const PUZZLES: Record<string, PuzzleFactory> = { ...D0, ...D1, ...D2, ...D3, ...D4, ...D5, ...D6, ...D7, ...D8, ...D9, ...D10, ...D11 };
