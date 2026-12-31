import { afterEach, describe, expect, it, vi } from 'vitest';
import { crankHz } from '../src/audio/RallyAudio';
import { Ambience } from '../src/audio/Ambience';
import { WorldSamples } from '../src/audio/WorldSamples';
import { rallyGear } from '../src/core/world/Rally';
import { scapeAt } from '../src/core/world/Soundscape';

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

describe('The motorbike sliding', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('is heard at once, leaves the tyres to a car, ends on release, and fades by itself if nobody calls', () => {
    vi.stubGlobal('fetch', async () => ({ ok: false }));
    const param = () => ({ value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() }),
      gains: { gain: ReturnType<typeof param> }[] = [],
      node = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), connect: (to: unknown) => to, start: vi.fn(), setPeriodicWave: vi.fn() }),
      ctx = {
        sampleRate: 100,
        createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
        createGain: () => (gains.push(node()), gains[gains.length - 1]),
        createBufferSource: node, createBiquadFilter: node, createOscillator: node, createStereoPanner: node, createPeriodicWave: vi.fn(),
      } as unknown as BaseAudioContext,
      loop = vi.spyOn(WorldSamples.prototype, 'loop').mockReturnValue(true),
      skids = () => loop.mock.calls.filter(([name]) => name === 'skid'),
      sound = new Ambience(ctx, {} as AudioNode),
      s = scapeAt(0, 0, 0, 0.2, 0, false);
    sound.set(s, 1);
    expect(skids().pop()?.[2]).toBe(0);
    s.slide = 1;
    sound.set(s, 1.01); // (inside the tenth of a second in which nothing else moves)
    expect(skids().pop()?.[2]).toBeCloseTo(0.3);
    // the bus is always on its way to nothing, from 0.4 s after the last call
    expect(gains[0].gain.setTargetAtTime.mock.calls.pop()).toEqual([0, expect.closeTo(1.41), 0.12]);
    s.slide = 0;
    sound.set(s, 1.02);
    expect(skids().pop()?.[2]).toBe(0);
    s.slide = 1;
    sound.set(s, 1.03);
    sound.set(null, 1.04);
    expect(skids().pop()?.[2]).toBe(0);
    // in a car, only the car's own tyres speak
    s.car = { speed: 0, grounded: true, pull: 0, rush: 0, rally: { steer: 0, reverse: false, brake: false, slip: 0, grip: 1 } };
    const before = skids().length;
    sound.set(s, 1.2);
    expect(skids().slice(before).map((c) => c[2])).toEqual([0]);
  });
});
