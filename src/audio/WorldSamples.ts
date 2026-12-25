/** Open-world effects. Local files only, decoded once per audio context.
 * An effect that arrives late is available on its next trigger. */
type Loop = 'idle' | 'rev' | 'skid' | 'rain';
export type Foley = 'parry' | 'blade' | 'land' | 'druk' | 'crash' | 'ignition';
type Hit = Foley | 'boost' | 'thunder';
const CLIPS: (Loop | Hit)[] = ['ignition', 'idle', 'rev', 'skid', 'crash', 'boost', 'rain', 'thunder', 'blade', 'parry', 'land', 'druk'];

export class WorldSamples {
  private clips = new Map<Loop | Hit, AudioBuffer>();
  private loops = new Map<Loop, { source: AudioBufferSourceNode; gain: GainNode }>();

  constructor(private ctx: BaseAudioContext, private bus: AudioNode) {
    for (const name of CLIPS) void this.load(name);
  }

  private async load(name: Loop | Hit): Promise<void> {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}assets/audio/kite/${name}.mp3`);
      if (!response.ok) return;
      const clip = await this.ctx.decodeAudioData(await response.arrayBuffer());
      this.clips.set(name, clip);
    } catch {
      // Offline or an unsupported codec. The synth stays in the mix.
    }
  }

  hit(name: Hit, t: number, level: number): boolean {
    const buffer = this.clips.get(name);
    if (!buffer || level <= 0) return false;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = level;
    source.connect(gain).connect(this.bus);
    source.start(t);
    source.onended = () => gain.disconnect();
    return true;
  }

  /** Crossfade as clips arrive, and release inactive sources after the tail.
   * Use one source for each loop, including while its pitch is changing. */
  loop(name: Loop, t: number, level: number, rate = 1, out: AudioNode = this.bus): boolean {
    const buffer = this.clips.get(name);
    if (!buffer) return false;
    let loop = this.loops.get(name);
    if (!loop) {
      if (level <= 0) return true;
      const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = rate;
      gain.gain.value = 0;
      source.connect(gain).connect(out);
      source.start(t);
      loop = { source, gain };
      this.loops.set(name, loop);
    }
    const { source, gain } = loop;
    gain.gain.setTargetAtTime(level, t, name === 'rain' ? .18 : .045);
    if (level <= 0) {
      source.stop(t + (name === 'rain' ? 1 : .28));
      source.onended = () => gain.disconnect();
      this.loops.delete(name);
    } else if (name !== 'rain') source.playbackRate.setTargetAtTime(rate, t, .05);
    return true;
  }
}
