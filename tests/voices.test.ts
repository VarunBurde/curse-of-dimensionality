import { afterEach, describe, expect, it, vi } from 'vitest';
import { Voices } from '../src/audio/Voices';

function setup() {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: () => void }[] = [];
  const samples = new Float32Array(8000);
  samples.fill(.1, 0, 3000);
  const buffer = { duration: 9, sampleRate: 8000, getChannelData: () => samples };
  const ctx = {
    currentTime: 1,
    decodeAudioData: vi.fn(async () => buffer),
    createGain: () => ({ gain: { setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() }),
    createBufferSource() {
      const source = { context: ctx, connect: (n: unknown) => n, start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    },
  };
  const voice = new Voices(() => ({ context: ctx }) as unknown as AudioNode);
  const get = vi.fn(async () => new Response('test'));
  vi.stubGlobal('fetch', get);
  return { voice, sources, get, ctx, buffer };
}

afterEach(() => vi.unstubAllGlobals());

describe('recorded dialogue', () => {
  it('requests only the current local clip, waits through the voice, then releases the caption', async () => {
    const { voice, sources, get, ctx } = setup();
    expect(get).not.toHaveBeenCalled();
    await voice.say('Tārā', 'I am making a map of everything. See? Our village. The lake. And past the last field, the crayon slides off.');
    expect(get).toHaveBeenCalledWith('/assets/audio/dialogue/1d627v8.mp3', expect.anything());
    expect(sources[0].start).toHaveBeenCalledOnce();
    voice.update(.1);
    expect(voice.articulation).toBeGreaterThan(.4);
    ctx.currentTime += .5;
    voice.update(.5);
    expect(voice.articulation).toBeLessThan(.01);
    voice.update(5.4);
    expect(voice.left).toBeGreaterThan(2);
    sources[0].onended!();
    expect(voice.left).toBe(0);
  });

  it('a skip during decoding cannot start a late line over its replacement', async () => {
    const { voice, sources, ctx, buffer } = setup();
    let resolve!: (value: typeof buffer) => void;
    ctx.decodeAudioData.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    const first = voice.say('Nārada', 'First.');
    await vi.waitFor(() => expect(ctx.decodeAudioData).toHaveBeenCalled());
    await voice.say('Tārā', 'Second.');
    resolve({ ...buffer, duration: 3 });
    await first;
    expect(sources).toHaveLength(1);
    await voice.say('Nārada', 'Third.');
    expect(sources[0].stop).toHaveBeenCalledOnce();
    sources[0].onended!();
    expect(voice.left).toBeGreaterThan(8);
    voice.hush();
    expect(sources[1].stop).toHaveBeenCalledOnce();
    expect(voice.left).toBe(0);
  });

  it('a missing clip or slow connection never blocks the next line', async () => {
    const { voice, get, sources } = setup();
    get.mockRejectedValueOnce(Error('offline'));
    await voice.say('Nārada', 'First.');
    expect(voice.left).toBe(0);
    const slow = voice.say('Nārada', 'Second.');
    voice.update(6);
    await slow;
    expect(sources).toHaveLength(0);
    expect(voice.left).toBe(0);
  });
});
