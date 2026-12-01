/**
 * Co-op "parts": in puzzles built for a team, every player gets their own part (a mirror to
 * turn, a box to push, bells to ring), shown in their colour. Only you can work your part, and
 * the puzzle needs every part at once, so everyone matters equally. Playing alone, every part
 * is yours (still drawn in three colours so the parts are easy to tell apart).
 */

export const PART_COLOURS = ['#f5c451', '#22d3ee', '#f472b6'];
export const PART_NAMES: Record<string, string> = { '#f5c451': 'GOLD', '#22d3ee': 'CYAN', '#f472b6': 'PINK' };

export interface TeamInfo {
  /** Your place in the team (0 = first). */
  rank: number;
  /** How many players are in this stage right now (1 = solo). */
  size: number;
  /** Each player's colour, by rank. */
  colours: string[];
  /** Is this player the host (solo counts as host)? Things the whole team counts, the host keeps. */
  host?: boolean;
}

export const SOLO: TeamInfo = { rank: 0, size: 1, colours: [PART_COLOURS[0]] };

/** Which player (rank) owns part `i`. */
export function partOwner(i: number, team: TeamInfo): number {
  return i % Math.max(1, team.size);
}

export function isMyPart(i: number, team: TeamInfo): boolean {
  return partOwner(i, team) === team.rank;
}

/** The colour to draw part `i` in: its owner's colour, or three colours when alone. */
export function partColour(i: number, team: TeamInfo): string {
  if (team.size <= 1) return PART_COLOURS[i % PART_COLOURS.length];
  return team.colours[partOwner(i, team)] ?? PART_COLOURS[0];
}

export function partColourHex(i: number, team: TeamInfo): number {
  return parseInt(partColour(i, team).slice(1), 16);
}

/** e.g. "CYAN" (for prompts like "turn the CYAN mirror"). */
export function partName(i: number, team: TeamInfo): string {
  return PART_NAMES[partColour(i, team)] ?? 'GOLD';
}

/** "the CYAN mirror" / "the GOLD and PINK mirrors": the parts that are yours. */
export function myPartsLabel(count: number, team: TeamInfo, noun: string): string {
  let mine = 0;
  for (let i = 0; i < count; i++) if (isMyPart(i, team)) mine += 1;
  if (mine === 0) return '';
  if (team.size <= 1) return `all the ${noun}s`;
  // In a team, your parts are all in your own colour
  const name = PART_NAMES[team.colours[team.rank]] ?? 'GOLD';
  return mine === 1 ? `the ${name} ${noun}` : `the ${mine} ${name} ${noun}s`;
}
