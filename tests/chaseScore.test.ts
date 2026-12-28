import { describe, expect, it } from 'vitest';
import { ROOT_HZ, heartGap, tuneTo528 } from '../src/audio/AudioEngine';
import { Composer, VOICES, drawn, share, type Beat } from '../src/audio/ChaseScore';
import { heard } from '../src/audio/Riders';
import { CUES, type TagCue } from '../src/audio/TagCues';
import { scapeAt } from '../src/core/world/Soundscape';
import { HALF, SPAN } from '../src/core/world/Globe';
import { OUTLANDS } from '../src/core/world/Outland';
import { MOST } from '../src/core/world/Ramps';

const inTune = (hz: number): boolean => Math.abs(Math.log2(tuneTo528(hz) / hz)) < 1e-6;
const play = (heat: number, beats: number, seed = 7): Beat[] => {
  const c = new Composer(seed);
  return Array.from({ length: beats }, () => c.next(heat));
};
const power = (b: Beat[]): number => b.reduce((s, x) => s + x.notes.reduce((n, y) => n + y.loud ** 2, 0), 0) / b.length;
const voices = (b: Beat[]): Set<string> => new Set(b.flatMap((x) => x.notes.map((n) => n.voice)));

describe('The music of a chase', () => {
  it('gains parts and force as the heat rises', () => {
    const levels = [0.1, 0.35, 0.6, 0.8, 1].map((h) => play(h, 96).slice(16));
    for (let i = 1; i < levels.length; i++) expect(power(levels[i])).toBeGreaterThan(power(levels[i - 1]) * 1.15);
    expect(voices(levels[0])).toEqual(new Set(['ge', 'na', 'tin']));
    expect(voices(levels[1]).has('pluck')).toBe(true);
    expect(voices(levels[1]).has('bow')).toBe(false);
    expect([...voices(levels[4])].sort()).toEqual([...VOICES].sort());
    expect(share('drive', 0.5)).toBe(0);
  });
  it('climbs within two beats and cools over several, to nothing', () => {
    const c = new Composer(3);
    c.next(0.35), c.next(0.35), c.next(0.9), c.next(0.9);
    expect(c.heat).toBeCloseTo(0.9);
    c.next(0.35);
    expect(c.heat).toBeGreaterThan(0.8);
    let n = 0;
    while (c.heat && n < 40) c.next(0), n++;
    expect(n).toBeGreaterThan(4);
    expect(n).toBeLessThan(12);
    expect(c.next(0).notes).toHaveLength(0);
  });
  it('is not the same twice in five minutes, and keeps its notes inside their beat and in the scale', () => {
    const all = play(0.7, 640),
      phrases = new Set<string>();
    for (let i = 0; i + 16 <= all.length; i += 16) phrases.add(all.slice(i, i + 16).map((b) => b.notes.map((n) => `${n.voice}${Math.round(n.hz)}@${n.at.toFixed(1)}`).join()).join('|'));
    expect(phrases.size).toBe(40);
    for (const b of all) {
      expect(b.notes.length).toBeLessThan(24);
      for (const n of b.notes) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(b.long);
        if (n.hz) expect(inTune(n.hz)).toBe(true);
      }
    }
  });
  it('comes in again on a first beat', () => {
    const c = new Composer(5);
    for (let i = 0; i < 6; i++) c.next(0.5);
    c.sam();
    expect(c.next(0.5)).toMatchObject({ beat: 0, bar: 0 });
  });
  it('draws each instrument whole: at rest at both ends or round without a seam, never past 1', () => {
    for (const v of VOICES) {
      const d = drawn(v);
      // (the bow goes round: its end runs on into its start)
      if (v === 'bow') expect(Math.abs(d[0] - d[d.length - 1])).toBeLessThan(0.4);
      else (expect(Math.abs(d[0])).toBeLessThan(0.001), expect(Math.abs(d[d.length - 1])).toBeLessThan(0.001));
      let most = 0;
      for (const x of d) most = Math.max(most, Math.abs(x));
      expect(most).toBeGreaterThan(0.6);
      expect(most).toBeLessThanOrEqual(1);
    }
  });
});

describe('The short sounds of tag', () => {
  const kinds = Object.keys(CUES) as TagCue[];
  it('land in the scale of the score, on 528 Hz', () => {
    expect(ROOT_HZ).toBe(528);
    // (overtones of a string and the ring of a bell are over the note, not notes)
    for (const k of kinds) {
      const lead = CUES[k].tones.reduce((a, b) => (b[3] > a[3] ? b : a));
      expect(inTune(lead[2])).toBe(true);
    }
  });
  it('each have a shape of their own', () => {
    const top = (k: TagCue) => Math.max(...CUES[k].tones.map((t) => t[2])),
      ends = (k: TagCue) => Math.max(...CUES[k].tones.map((t) => t[0] + t[5]));
    expect(top('caught')).toBeLessThan(200);
    expect(top('got')).toBeGreaterThan(1000);
    expect(ends('close')).toBeLessThan(0.5);
    expect(ends('win')).toBeGreaterThan(ends('got'));
    expect(CUES.close.tones.every((t) => t[2] > t[1])).toBe(true);
    expect(CUES.caught.tones.every((t) => t[2] < t[1])).toBe(true);
  });
});

describe('Without music', () => {
  it('a heart is heard only when the chase is close, and quickens', () => {
    for (const calm of [0, 0.25, 0.35, 0.6]) expect(heartGap(calm)).toBe(0);
    expect(heartGap(0.7)).toBeGreaterThan(heartGap(0.9));
    expect(heartGap(1)).toBeCloseTo(0.42);
  });
});

describe('Others going by', () => {
  const out = { far: 0, near: 0, side: 0, bend: 1, going: 0 },
    me = { x: 0, y: 0, z: 0, face: Math.PI, speed: 0 },
    look = { x: 0, z: -1 },
    who = (x: number, z: number, speed = 0, face = 0) => ({ x, y: 0, z, face, speed, mode: 5, steed: 0 });
  it('are on the side where they are, and louder nearer', () => {
    expect(heard(me, look, who(20, 0), out).side).toBeGreaterThan(0.8);
    expect(heard(me, look, who(-20, 0), out).side).toBeLessThan(-0.8);
    expect(Math.abs(heard(me, look, who(0, -20), out).side)).toBeLessThan(0.01);
    const near = heard(me, look, who(10, 0), out).near;
    expect(near).toBeGreaterThan(heard(me, look, who(60, 0), out).near * 2);
    expect(heard(me, look, who(400, 0), out).near).toBe(0);
  });
  it('are higher as they come and lower as they go, by half an octave at most', () => {
    // riding to +z from behind it, then past it
    expect(heard(me, look, who(3, -40, MOST), out).bend).toBeGreaterThan(1.2);
    expect(heard(me, look, who(3, 40, MOST), out).bend).toBeLessThan(0.85);
    expect(heard({ ...me, face: 0, speed: MOST }, look, who(3, 40, MOST), out).bend).toBeCloseTo(1);
    expect(heard({ ...me, speed: MOST }, look, who(0, -40, MOST), out).bend).toBeLessThan(2 ** 0.51);
  });
  it('are heard over the seam of the world', () => {
    const h = heard({ ...me, x: HALF - 5 }, look, who(5 - HALF, 0), out);
    expect(h.far).toBeCloseTo(10);
    expect(h.side).toBeGreaterThan(0.8);
    expect(heard({ ...me, x: 3 }, look, who(3 + SPAN, 10), out).far).toBeCloseTo(10);
  });
});

describe('The outland by ear', () => {
  const at = (name: string, rush = 0) => {
    const c = OUTLANDS.find((o) => o.name === name)!;
    return scapeAt(c.x, 4, c.z, 0.2, rush, false);
  };
  it('has sand, pines, salt and long grass each in its own country', () => {
    expect(at('The red dunes')).toMatchObject({ sand: 1, pines: 0, salt: 0, moor: 0 });
    expect(at('The deep pines').pines).toBe(1);
    expect(at('The salt mirror').salt).toBe(1);
    expect(at('The long downs').moor).toBe(1);
  });
  it('leaves the homeland as it was, and never steps', () => {
    expect(scapeAt(0, 4, 0, 0.2, 0, false)).toMatchObject({ sand: 0, pines: 0, salt: 0, moor: 0 });
    let was = scapeAt(0, 4, 0, 0.2, 0, false);
    for (let x = 0; x < SPAN; x += 5) {
      const s = scapeAt(x, 4, -420, 0.2, 0, false);
      for (const k of ['sand', 'pines', 'salt', 'moor'] as const) {
        expect(Math.abs(s[k]! - was[k]!)).toBeLessThan(0.1);
        expect(s[k]).toBeGreaterThanOrEqual(0);
        expect(s[k]).toBeLessThanOrEqual(1);
      }
      was = s;
    }
  });
  it('knows 400 from 799 km/h', () => {
    expect(at('The red dunes', 30).fast).toBe(0);
    expect(at('The red dunes', 111).fast).toBeCloseTo(0.41, 1);
    expect(at('The red dunes', MOST).fast).toBe(1);
  });
});
