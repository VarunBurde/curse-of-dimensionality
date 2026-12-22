import type { StorageLike } from './ProgressStore';
import { BREATH, MAX_HP } from './expedition/Expedition';
import { AMRTA_MAX } from './story/Climb';

/**
 * Sādhana: practice that lasts. Puṇya (merit) is earned by finishing the parts of each chapter and
 * spent on what the teachers practised: more hearts, more breath, more amṛta. Earned puṇya is
 * worked out from the saves every time (never stored), so it can't be counted twice; only what
 * was bought is saved. Solo only: co-op plays the base values, so a team is always even.
 */
export type UpgradeId = 'hearts' | 'breath' | 'amrta';

export interface Upgrade {
  id: UpgradeId;
  name: string;
  teacher: string;
  what: string;
  /** Puṇya for each level, in order. */
  costs: number[];
}

export const UPGRADES: Upgrade[] = [
  { id: 'hearts', name: 'Tummo', teacher: 'Milarepa’s inner fire', what: 'One more heart in every expedition.', costs: [4, 8, 14] },
  { id: 'breath', name: 'No hunger', teacher: 'Giri Bala, who never ate', what: 'A quarter more prāṇa (breath) in every expedition.', costs: [5, 10] },
  { id: 'amrta', name: 'The churning', teacher: 'the devas and asuras at the ocean of milk', what: 'Carry one more drop of amṛta on every climb.', costs: [6, 12] },
];

/** What the journey has earned: chambers broken out of, road legs walked, climbs and expeditions won. */
export interface Earned {
  chambers: number;
  legs: number;
  climbs: number;
  expeditions: number;
}

export function punyaEarned(e: Earned): number {
  return e.chambers * 2 + e.legs + e.climbs * 2 + e.expeditions * 3;
}

const KEY = 'cod.sadhana.v1';

export class Sadhana {
  levels: Record<UpgradeId, number> = { hearts: 0, breath: 0, amrta: 0 };

  constructor(private store: StorageLike | null) {
    try {
      const v = JSON.parse(store?.getItem(KEY) ?? '{}') as Record<string, unknown>;
      for (const u of UPGRADES) {
        const n = v[u.id];
        if (Number.isInteger(n)) this.levels[u.id] = Math.max(0, Math.min(u.costs.length, n as number));
      }
    } catch {
      /* a bad save starts over */
    }
  }

  spent(): number {
    return UPGRADES.reduce((sum, u) => sum + u.costs.slice(0, this.levels[u.id]).reduce((a, b) => a + b, 0), 0);
  }

  /** The cost of the next level, or null at the top. */
  next(id: UpgradeId): number | null {
    return UPGRADES.find((u) => u.id === id)!.costs[this.levels[id]] ?? null;
  }

  buy(id: UpgradeId, earned: number): boolean {
    const cost = this.next(id);
    if (cost === null || earned - this.spent() < cost) return false;
    this.levels[id]++;
    try {
      this.store?.setItem(KEY, JSON.stringify(this.levels));
    } catch {
      /* private mode: lasts the session */
    }
    return true;
  }

  /** The caps each mode plays with. */
  get edge(): { hp: number; breath: number; amrta: number } {
    return { hp: MAX_HP + 2 * this.levels.hearts, breath: BREATH * (1 + 0.25 * this.levels.breath), amrta: AMRTA_MAX + this.levels.amrta };
  }
}
