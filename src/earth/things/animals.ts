import { EarthThing, type ThingKind } from '../EarthThing';
import type { P, Reaction, SiddhiEvent } from '../SiddhiEvent';

const FOLLOW_SECONDS = 20;

/** Shared mechanic: vasita (mastery over creatures) makes the animal trail you for a while. */
abstract class Beast extends EarthThing {
  private followFor = 0;
  constructor(kind: ThingKind, pos: P, protected sound: Reaction['sound'], radius = 0.7) { super(kind, pos, radius); }
  protected charm(line: string): Reaction {
    this.following = true;
    this.followFor = FOLLOW_SECONDS;
    return { anim: 'follow', line, sound: this.sound };
  }
  update(dt: number): void {
    super.update(dt);
    if (!this.following) return;
    this.followFor -= dt;
    if (this.followFor <= 0) this.following = false;
  }
}

export class Cow extends Beast {
  constructor(pos: P) { super('cow', pos, 'moo', 1); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'mauna': return { anim: 'sit', line: 'Mm. Lying down. Chewing slowly.', sound: 'moo' };
      case 'kurma': return { anim: 'sit', line: 'Still as a stone. Cows invented that.' };
      case 'hastibala': return { anim: 'look', line: 'Stronger than the old bull? Hm.', sound: 'moo' };
      case 'vasita': return this.charm('Moo. I suppose I could walk with you.');
      default: return null;
    }
  }
}

export class Goat extends Beast {
  constructor(pos: P) { super('goat', pos, 'chirp'); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'pulse': return { anim: 'hop', line: 'Meh! That rang right through my horns!' };
      case 'flight': return { anim: 'hop', line: 'I climb, you fly. Fair enough.' };
      case 'tayy': return { anim: 'run', line: 'Meh! You beat me up the hill!' };
      case 'fold': return { anim: 'look', line: 'Meh? The hill came to you?' };
      case 'yufeng': return { anim: 'spin', line: 'Riding the wind? Bet I could too.' };
      case 'vasita': return this.charm('Meh. Where we going? Somewhere steep?');
      default: return null;
    }
  }
}

export class Dog extends Beast {
  constructor(pos: P) { super('dog', pos, 'bark'); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'echo': return { anim: 'look', line: 'Woof? Who is out there?', sound: 'bark' };
      case 'parakaya': return { anim: 'spin', line: 'Woof! Why do I smell like you now?' };
      case 'zhenren': return { anim: 'follow', line: 'A true person! Wag, wag, wag.' };
      case 'vasita': return this.charm('Woof! Fetch? No? I will just follow.');
      default: return null;
    }
  }
}

export class Bird extends Beast {
  constructor(pos: P) { super('bird', pos, 'chirp', 0.3); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'pulse': return { anim: 'scatter', line: 'Tweet! Everybody up!' };
      case 'echo': return { anim: 'look', line: 'Chirp? Chirp! That was me!' };
      case 'mauna': return { anim: 'look', line: 'Tweet? Oh. The whole sky went still.' };
      case 'flight': return { anim: 'float', line: 'Flying! Finally someone slow to race.' };
      case 'yufeng': return { anim: 'float', line: 'Ride the wind, yes! It is mine too.' };
      case 'vasita': return this.charm('Chirp! I will perch on your shoulder.');
      default: return null;
    }
  }
}
