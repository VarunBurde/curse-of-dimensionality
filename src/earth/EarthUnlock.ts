import type { StorageLike } from '../core/ProgressStore';

/** Kept apart from ProgressStore's keys so finishing the loop (progress.clear()) never relocks Earth. */
export const EARTH_KEY = 'cod.earthUnlocked';

export function isEarthUnlocked(storage: StorageLike | null): boolean {
  try {
    return storage?.getItem(EARTH_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockEarth(storage: StorageLike | null): void {
  try {
    storage?.setItem(EARTH_KEY, '1');
  } catch {
    // ignore
  }
}
