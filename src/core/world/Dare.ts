/** What a friend drove, sent as a link: a rally time (?dare=21.34&by=Ann), or a score for drifts and jumps (?trick=2310&by=Ann). One of the two is 0. */
export interface Dare {
  seconds: number;
  score: number;
  /** Who drove it, or nothing. */
  by: string;
}

/** Where a score is to be beaten: open grass by the western road, with nothing to run into (`worldDare.test.ts` holds it to that). */
export const OPEN = { x: -190, z: 100 };

/** Anybody can type a link: a time nobody could drive, or none at all, is no dare. */
export function readDare(search: string): Dare | null {
  const q = new URLSearchParams(search),
    t = q.get('dare') ?? '',
    s = q.get('trick') ?? '',
    seconds = /^\d{1,2}\.\d{2}$/.test(t) && +t >= 10 && +t <= 80 ? +t : 0,
    score = !seconds && /^[1-9]\d{0,5}$/.test(s) ? +s : 0;
  if (!seconds && !score) return null;
  return { seconds, score, by: (q.get('by') ?? '').replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().slice(0, 16) };
}

export function dareLink(page: string, d: Dare): string {
  const url = new URL(page);
  url.search = url.hash = '';
  if (d.score) url.searchParams.set('trick', String(d.score));
  else url.searchParams.set('dare', d.seconds.toFixed(2));
  if (d.by) url.searchParams.set('by', d.by);
  return url.toString();
}

/** How a run compares, in the hundredths both of us are shown: over 0, mine was faster. */
export const ahead = (d: Dare, seconds: number): number => (Math.round(d.seconds * 100) - Math.round(+seconds.toFixed(2) * 100)) / 100;
