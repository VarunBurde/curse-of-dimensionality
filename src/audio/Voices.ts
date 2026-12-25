import { recordingId } from './Dialogue';

/**
 * One line at a time, through the same volume control and limiter as the game.
 * Fetch on demand. A skipped line may still finish decoding after its replacement
 * has started, so the request owns both playback and the end notification.
 */
export class Voices {
  private request?: AbortController;
  private playing?: { source: AudioBufferSourceNode; gain: GainNode };
  private remaining = 0;
  private started = 0;
  /** The active speaker's mouth follows syllables and closes on breaths. */
  articulation?: number;

  constructor(private output: () => AudioNode | null) {}

  /** Give a line time to load. Never block a scene indefinitely on a lost request. */
  get left(): number {
    return this.remaining;
  }

  async say(who: string, words: string): Promise<void> {
    this.hush();
    const out = this.output();
    if (!out || !words.trim()) return;
    const request = this.request = new AbortController();
    const ctx = out.context;
    this.remaining = 5;
    this.articulation = 0;
    try {
      const id = recordingId(who, words);
      const response = await fetch(`${import.meta.env.BASE_URL}assets/audio/dialogue/${id}.mp3`, { signal: request.signal });
      if (!response.ok) throw Error('Dialogue unavailable');
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (this.request !== request) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = 2.7;
      source.connect(gain).connect(out);
      this.playing = { source, gain };
      this.remaining = buffer.duration + .35;
      source.onended = () => {
        gain.disconnect();
        if (this.request !== request) return;
        this.playing = this.request = undefined;
        this.remaining = 0;
        this.articulation = 0;
      };
      this.started = ctx.currentTime;
      source.start();
    } catch {
      // The subtitle and skip controls still work offline and without audio.
      if (this.request === request) this.hush();
    }
  }

  update(dt: number): void {
    if (this.remaining > 0 && (this.remaining -= dt) <= 0) this.hush();
    const source = this.playing?.source, buffer = source?.buffer;
    if (!source || !buffer) return;
    const start = Math.max(0, Math.floor((source.context.currentTime - this.started) * buffer.sampleRate));
    const samples = buffer.getChannelData(0);
    const end = Math.min(samples.length, start + Math.floor(buffer.sampleRate * .04));
    let power = 0;
    for (let i = start; i < end; i += 8) power += samples[i] * samples[i];
    const rms = Math.sqrt(power * 8 / Math.max(1, end - start));
    const open = Math.min(1, Math.max(0, (rms - .012) * 6));
    const previous = this.articulation ?? 0;
    this.articulation = previous + (open - previous) * (1 - Math.exp(-dt * (open > previous ? 36 : 19)));
  }

  hush(): void {
    this.articulation = undefined;
    this.request?.abort();
    this.request = undefined;
    this.remaining = 0;
    if (!this.playing) return;
    const { source, gain } = this.playing;
    this.playing = undefined;
    const t = source.context.currentTime;
    gain.gain.setTargetAtTime(0, t, .005);
    source.stop(t + .025);
  }
}
