import { describe, expect, it } from 'vitest';
import { LORE, WITH } from '../src/core/world/Ascents';
import { QUESTS } from '../src/core/world/Towns';
import { BEATS } from '../src/core/world/Journey';
import { DEEDS, DO, howTo } from '../src/core/world/Deeds';
import { Explorer } from '../src/core/world/Explorer';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { forTouch } from '../src/core/world/Words';
import run from '../src/world/WorldRun.ts?raw';

describe('words on a phone', () => {
  it('never name a key that is not there', () => {
    const lines = [...DEEDS.map((d) => howTo(d.kind)), ...Object.values(DO), ...LORE.flatMap((l) => [l.how, l.goal]), ...QUESTS.map((q) => q.goal), ...Object.values(WITH).map((w) => w!.goal), ...BEATS.map((b) => b.goal), 'Dodge (C) through it.', 'Get down first (F).', 'Your hands are free: strike or shoot. Jump or F to get off.', 'Resting place. Q brings you back here if you fall.'];
    for (const l of lines) expect(forTouch(l)).not.toMatch(/(?<!\p{L})([BCEFGHQTXZ]|Space)(?!\p{L})/u);
    for (const l of [
      'In the air, Space again and it flies.',
      'Nowhere to ride to. Click the map (Tab) to set a marker.',
      'The motorbike knows the way. Shift hurries it. Steer, and it is yours again.',
      'Press V, and the motorbike takes you there.',
      'Marker set. Close the map and press V: the motorbike takes you there. Click the marker, or press E there again, to take it away.',
      'Stop playing first, from the quick messages (Y).',
    ]) {
      expect(run).toContain(l);
      expect(forTouch(l)).not.toMatch(/(?<!\p{L})([BCEFGHQTVXYZ]|Space|Shift|Tab|Click)(?!\p{L})/u);
    }
    expect(forTouch('Close the map and press V: it goes.')).toBe('Close the map and tap Ride there: it goes.');
    expect(forTouch('E strikes a drum.')).toBe('The power button strikes a drum.');
  });
});

describe('a hill’s power is offered only where it works', () => {
  it('0D: on a drum, not anywhere on the hill', () => {
    const r = new Realm(),
      me = new Explorer(r, 0),
      a = r.ascents[0],
      drum = a.rests[0],
      aim = { x: 0, y: 0, z: -1 };
    me.put(a.gate.x, ground(a.gate.x, a.gate.z), a.gate.z);
    expect(me.lent(aim)).toBe(false);
    me.put(drum.x, drum.y, drum.z);
    expect(me.lent(aim)).toBe(true);
  });
});
