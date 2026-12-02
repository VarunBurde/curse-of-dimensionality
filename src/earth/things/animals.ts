import { EarthThing, type ThingKind } from '../EarthThing';
import type { Anim, P, Reaction, SiddhiEvent, SiddhiId } from '../SiddhiEvent';

const FOLLOW_SECONDS = 20;

type Row = [Anim, string, Reaction['sound']];

const BEASTS: Partial<Record<SiddhiId, Row>> = {
  pulse: ['look', 'Ears up!', undefined],
  echo: ['look', 'Who called me?', undefined],
  mauna: ['sit', 'Not a sound. Not even a chew.', undefined],
  parakaya: ['hop', 'Wait. I feel like you, for a moment.', undefined],
  hastibala: ['spin', 'You have the strength of an elephant!', undefined],
  kurma: ['sit', 'Calm as a tortoise. I like it.', undefined],
  flight: ['float', 'Up you go! Take me, take me!', undefined],
  zhenren: ['glow', 'A true person. We can tell.', undefined],
  yufeng: ['float', 'Riding the wind? Save a seat for me.', undefined],
};

abstract class Beast extends EarthThing {
  private followFor = 0;
  constructor(kind: ThingKind, pos: P, protected sound: Reaction['sound'], radius = 0.7) { super(kind, pos, radius); }
  react(e: SiddhiEvent): Reaction | null {
    if (e.siddhi === 'vasita') {
      this.following = true;
      this.followFor = FOLLOW_SECONDS;
      return { anim: 'follow', line: 'It follows you gladly.', sound: this.sound };
    }
    const r = BEASTS[e.siddhi];
    return r ? { anim: r[0], line: r[1], sound: r[2] ?? this.sound } : null;
  }
  update(dt: number): void {
    super.update(dt);
    if (!this.following) return;
    this.followFor -= dt;
    if (this.followFor <= 0) this.following = false;
  }
}

export class Cow extends Beast { constructor(pos: P) { super('cow', pos, 'moo', 1); } }
export class Goat extends Beast { constructor(pos: P) { super('goat', pos, 'chirp'); } }
export class Dog extends Beast { constructor(pos: P) { super('dog', pos, 'bark'); } }
export class Bird extends Beast { constructor(pos: P) { super('bird', pos, 'chirp', 0.3); } }
