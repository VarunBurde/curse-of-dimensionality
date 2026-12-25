import { afterEach, describe, expect, it, vi } from 'vitest';
import { crankHz } from '../src/audio/RallyAudio';
import { WorldSamples } from '../src/audio/WorldSamples';
import { rallyGear } from '../src/core/world/Rally';

describe('Kite drivetrain sound', () => {
  const revs = (speed: number, reverse = false) => crankHz(speed, rallyGear(speed, reverse), 1);

  it('rises with speed in gear, drops on each upshift and stays bounded in reverse or a boost', () => {
    for (let shift = 7; shift <= 35; shift += 7) {
      expect(revs(shift - .01)).toBeGreaterThan(revs(shift - 2));
      expect(revs(shift + .01)).toBeLessThan(revs(shift - .01));
    }
    expect(revs(10, true)).toBeGreaterThan(revs(5, true));
    expect(revs(90)).toBeLessThanOrEqual(112);
    expect(crankHz(0, 0, 0)).toBeGreaterThan(0);
    expect(crankHz(0, 0, 0)).toBeLessThan(crankHz(0, 0, 1));
  });
});

describe('Open-world sample bank', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('caches decoded clips, adjusts a single source per loop and releases it on exit', async () => {
    const fetchClip = vi.fn(async (url: string) => ({ ok: !url.endsWith('/rain.mp3'), arrayBuffer: async () => new ArrayBuffer(1) }));
    vi.stubGlobal('fetch', fetchClip);
    const start = vi.fn(), stop = vi.fn(), pitch = vi.fn(),
      ctx = {
        decodeAudioData: async () => ({}),
        createBufferSource: () => ({ start, stop, playbackRate: { setTargetAtTime: pitch }, connect: (node: unknown) => node }),
        createGain: () => ({ gain: { setTargetAtTime: vi.fn() }, connect: vi.fn() }),
      } as unknown as BaseAudioContext;
    const bank = new WorldSamples(ctx, {} as AudioNode);
    expect(bank.hit('crash', 0, 1)).toBe(false);
    expect(bank.loop('rev', 0, 1)).toBe(false);
    await vi.waitFor(() => expect(bank.loop('rev', .1, .3, .8)).toBe(true));
    expect(start).toHaveBeenCalledTimes(1);
    bank.loop('rev', .5, .4, 1.1);
    expect(start).toHaveBeenCalledTimes(1);
    expect(pitch).toHaveBeenLastCalledWith(1.1, .5, expect.any(Number));
    bank.loop('rev', .6, 0);
    bank.loop('rev', .7, 0);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop.mock.calls[0][0]).toBeGreaterThan(.6);
    expect(bank.hit('crash', .8, 1)).toBe(true);
    expect(start).toHaveBeenCalledTimes(2);
    expect(bank.loop('rain', .9, 1)).toBe(false);
    expect(fetchClip.mock.calls.filter(([url]) => url.endsWith('/rev.mp3'))).toHaveLength(1);
  });
});
