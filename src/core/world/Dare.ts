/** A rally time sent to a friend as a link: ?dare=21.34&by=Ann */
export interface Dare {
  seconds: number;
  /** Who drove it, or nothing. */
  by: string;
}

/** Anybody can type a link: a time nobody could drive, or none at all, is no dare. */
export function readDare(search: string): Dare | null {
  const q = new URLSearchParams(search),
    t = q.get('dare') ?? '';
  if (!/^\d{1,2}\.\d{2}$/.test(t) || +t < 10 || +t > 80) return null;
  return { seconds: +t, by: (q.get('by') ?? '').replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().slice(0, 16) };
}

export function dareLink(page: string, seconds: number, by: string): string {
  const url = new URL(page);
  url.search = url.hash = '';
  url.searchParams.set('dare', seconds.toFixed(2));
  if (by) url.searchParams.set('by', by);
  return url.toString();
}

/** How a run compares, in the hundredths both of us are shown: over 0, mine was faster. */
export const ahead = (d: Dare, seconds: number): number => (Math.round(d.seconds * 100) - Math.round(+seconds.toFixed(2) * 100)) / 100;
