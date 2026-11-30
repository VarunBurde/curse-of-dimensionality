import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../src/overworld/OverworldRules';
import { BOONS, SHRINES, VILLAGERS, BoonId, boonsFrom, cooldown, isSolved, kaivalyaReady } from '../src/overworld/Villagers';

const at = (x: number, z: number, extra: Partial<Parameters<typeof isSolved>[1]> = {}) => ({
  x,
  z,
  size: 'normal' as const,
  bush: false,
  twin: null,
  used: new Set<(typeof ABILITIES)[number]['id']>(),
  ...extra,
});

describe('villagers and siddhi shrines', () => {
  it('every boon comes from exactly one villager or one shrine', () => {
    for (const b of BOONS) {
      const sources = VILLAGERS.filter((v) => v.boon === b.id).length + SHRINES.filter((s) => s.boon === b.id).length;
      expect(sources, b.id).toBe(1);
    }
  });

  it('every villager needs a real power, and boon keys never clash with power keys', () => {
    for (const v of VILLAGERS) expect(ABILITIES.some((a) => a.id === v.needs)).toBe(true);
    const codes = [...ABILITIES.flatMap((a) => a.codes), ...BOONS.flatMap((b) => b.codes)];
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('a trouble is solved only by the right power in the right place', () => {
    const cowherd = VILLAGERS.find((v) => v.id === 'cowherd')!;
    const [x, z] = (cowherd.solve as { at: [number, number] }).at;
    expect(isSolved(cowherd.solve, at(x, z), 1)).toBe(false); // standing there isn't enough
    expect(isSolved(cowherd.solve, at(x, z, { used: new Set(['pulse']) }), 1)).toBe(true);
    expect(isSolved(cowherd.solve, at(x + 20, z, { used: new Set(['pulse']) }), 1)).toBe(false);
    // scale moves the spot with the map
    expect(isSolved(cowherd.solve, at(x * 2, z * 2, { used: new Set(['pulse']) }), 2)).toBe(true);
  });

  it('the bells need you on one and your second self on the other', () => {
    const twins = VILLAGERS.find((v) => v.id === 'twins')!;
    const s = twins.solve as { a: [number, number]; b: [number, number] };
    expect(isSolved(twins.solve, at(s.a[0], s.a[1]), 1)).toBe(false);
    expect(isSolved(twins.solve, at(s.a[0], s.a[1], { twin: { x: s.b[0], z: s.b[1] } }), 1)).toBe(true);
    expect(isSolved(twins.solve, at(s.b[0], s.b[1], { twin: { x: s.a[0], z: s.a[1] } }), 1)).toBe(true);
  });

  it('boons come from helping and finding; Pratibhā halves rest, Kaivalya ends it', () => {
    const b = boonsFrom(['cowherd'], ['flight']);
    expect(b.has('paracitta')).toBe(true);
    expect(b.has('flight')).toBe(true);
    expect(cooldown(10, new Set())).toBe(10);
    expect(cooldown(10, new Set<BoonId>(['pratibha']))).toBe(5);
    expect(cooldown(10, new Set<BoonId>(['kaivalya']))).toBe(0);
  });

  it('Kaivalya waits for every other siddhi', () => {
    const all = new Set(BOONS.map((x) => x.id).filter((id) => id !== 'kaivalya'));
    expect(kaivalyaReady(all)).toBe(true);
    all.delete('flight');
    expect(kaivalyaReady(all)).toBe(false);
  });
});

import { CODEX, CODEX_SIZE, codexPages } from '../src/overworld/Codex';
import { TEMPLES } from '../src/overworld/Villagers';

describe('the Siddhi Codex', () => {
  const ids = new Set<string>([...ABILITIES.map((a) => a.id), ...BOONS.map((b) => b.id)]);

  it('every named siddhi points at a power that exists in the game', () => {
    for (const list of CODEX) for (const x of list.entries) expect(ids.has(x.power), `${list.title}: ${x.name}`).toBe(true);
  });

  it('covers all the lists, with the full counts they are known by', () => {
    const count = (t: string) => CODEX.find((l) => l.title === t)!.entries.length;
    expect(count('THE TEN LESSER SIDDHIS')).toBe(10);
    expect(count('THE FIVE MINOR SIDDHIS')).toBe(5);
    expect(count('THE TWENTY-EIGHT LABDHIS')).toBe(28);
    expect(count('GIFTS OF THE SPIRIT AND THE MYSTICS')).toBeGreaterThanOrEqual(9);
    expect(CODEX_SIZE).toBe(CODEX.reduce((n, l) => n + l.entries.length, 0));
  });

  it('every boon is named by at least one tradition, and each tradition has a temple and shrines', () => {
    const named = new Set(CODEX.flatMap((l) => l.entries.map((x) => x.power)));
    for (const b of BOONS) expect(named.has(b.id), b.id).toBe(true);
    for (const t of ['jain', 'taoist', 'sufi', 'christian'] as const) {
      expect(TEMPLES.some((x) => x.tradition === t)).toBe(true);
      expect(SHRINES.filter((x) => x.tradition === t).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('the codex pages tick off what you hold', () => {
    const pages = codexPages((p) => p === 'size');
    expect(pages[0]).toContain(`of ${CODEX_SIZE}`);
    expect(pages.some((p) => p.includes('✓ Aṇimā'))).toBe(true);
    expect(pages.some((p) => p.includes('· Laghimā'))).toBe(true);
  });
});
