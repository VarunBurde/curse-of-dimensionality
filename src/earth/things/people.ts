import { EarthThing, type ThingKind } from '../EarthThing';
import { SOLIDS, inBounds, isWater } from '../EarthMap';
import type { Anim, P, Reaction, SiddhiEvent, SiddhiId } from '../SiddhiEvent';

type Row = [Anim, string];

/** What anyone in the village says and does. Kinds below override the ones they care about. */
const FOLK: Partial<Record<SiddhiId, Row>> = {
  ward: ['glow', 'A hum like a warm blanket. Om.'],
  mauna: ['sit', 'Even the crickets stopped to listen.'],
  dash: ['look', 'Whoosh! Was that the wind, or you?'],
  kamarupa: ['hop', 'Since when is there a bush that smiles?'],
  size: ['look', 'You are... a different size today.'],
  blink: ['look', 'Now I see you, now I do not!'],
  twin: ['spin', 'Two of you? One is plenty, thank you.'],
  bilocate: ['spin', 'Here, there... keep still, I am dizzy.'],
  recall: ['look', 'I remember that too. Was it a past life?'],
  samadhi: ['sit', 'Shh. Let us sit with you a while.'],
  rainbow: ['look', 'Colours on the tree! Come and see!'],
  farsight: ['look', 'Is someone looking at us from above?'],
  hop: ['hop', 'Up and over, light as a sparrow.'],
  leap: ['hop', 'You leap like a goat on the hill!'],
  anurmi: ['follow', 'You never get tired. Tell me your secret.'],
  fold: ['look', 'The road got shorter. I felt it.'],
  tayy: ['look', 'You crossed the village in one breath!'],
  seeall: ['look', 'You see all. Even my sweets in the cupboard.'],
  paracitta: ['look', 'You knew what I was thinking!'],
  ruta: ['hop', 'You speak the sparrow\u2019s tongue. Listen!'],
  garima: ['sit', 'Hush, the ground got heavy and calm.'],
  dhruva: ['look', 'The pole star is steady tonight.'],
  kayasampat: ['glow', 'You shine like new brass.'],
  pratibha: ['look', 'A bright thought just landed in my head.'],
  advandva: ['sit', 'Hot, cold, it is all one to you.'],
  ksut: ['hop', 'You flew past like a runaway cart! Hungry?'],
  maitri: ['glow', 'Everyone feels kind near you today.'],
  svacchanda: ['hop', 'You are free as a kite!'],
  devakrida: ['look', 'Did you hear singing from above?'],
  pratistambha: ['sit', 'It all stopped. The fire, the wind, me.'],
  aparanta: ['look', 'You saw that coming. How do you always know?'],
  tara: ['glow', 'A star! A little star above the roof.'],
  siddhadarsana: ['look', 'A wise one walked past. I felt it.'],
  jvalana: ['glow', 'Warm light from your hands. Lovely.'],
  videha: ['look', 'Are you even here? I see right through you!'],
  dibbacakkhu: ['look', 'Divine eyes. I feel seen, kindly.'],
  sunmoon: ['look', 'Sun and moon at once. Marvellous.'],
  dream: ['sit', 'I dreamed this exact moment last night.'],
  illusory: ['spin', 'All of it a dream? Then a good dream.'],
  phowa: ['float', 'A feeling of leaving, and coming home.'],
  clearlight: ['glow', 'So bright, and so peaceful.'],
  bardo: ['sit', 'Between, between... it is all right.'],
  lunggom: ['run', 'Run, run! Walking is for the tired.'],
  kaivalya: ['sit', 'You are alone, and not lonely at all.'],
  ausadhi: ['bloom', 'The herbs by my door smell stronger.'],
  carana: ['float', 'You walk on air. Mind my head!'],
  wuwei: ['sit', 'Doing nothing, and all done. Wise.'],
  firasa: ['look', 'Something tells me you are kind.'],
  baraka: ['glow', 'A blessing sits on this place today.'],
  healing: ['glow', 'My old knee feels twenty years younger!'],
  prophecy: ['look', 'You said it would rain. It will, won’t it?'],
  discernment: ['look', 'Clear as a bell. What is true, what is not.'],
};

/** How far from home a person strolls, and how fast (children hurry). */
export const WANDER_R = 3;
const WANDER_SPEED = 1.1;

export abstract class Person extends EarthThing {
  constructor(kind: ThingKind, pos: P, radius = 0.6) { super(kind, pos, radius); }
  /** Where the stroll is heading, or null while standing. */
  goal: P | null = null;
  private goalP: P = { x: 0, z: 0 };
  private restT = 1 + Math.random() * 4;

  update(dt: number): void {
    super.update(dt);
    if (!this.wanders || this.anim || this.following) {
      this.goal = null;
      return;
    }
    if (!this.goal) {
      if ((this.restT -= dt) > 0) return;
      const a = Math.random() * Math.PI * 2;
      const r = 0.8 + Math.random() * (WANDER_R - 0.8);
      const x = this.home.x + Math.cos(a) * r;
      const z = this.home.z + Math.sin(a) * r;
      this.restT = 2.5 + Math.random() * 4;
      // The whole straight walk must keep clear, not just where it ends; a walk that only ever
      // moves away from a solid is fine even if home already stands within the margin.
      const px = this.pos.x,
        pz = this.pos.z,
        ex = x - px,
        ez = z - pz,
        len2 = ex * ex + ez * ez || 1;
      const blocked = SOLIDS.some((o) => {
        const t = Math.max(0, Math.min(1, ((o.x - px) * ex + (o.z - pz) * ez) / len2)),
          near = Math.hypot(px + ex * t - o.x, pz + ez * t - o.z);
        return near < o.r + this.radius + 0.3 && near < Math.hypot(px - o.x, pz - o.z) - 1e-6;
      });
      if (!inBounds(x, z) || isWater(x, z) || blocked) return; // try again later
      this.goalP.x = x;
      this.goalP.z = z;
      this.goal = this.goalP;
      return;
    }
    const dx = this.goal.x - this.pos.x;
    const dz = this.goal.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const step = WANDER_SPEED * (this.kind === 'child' ? 1.5 : 1) * dt;
    if (d <= step) {
      this.pos.x = this.goal.x;
      this.pos.z = this.goal.z;
      this.goal = null;
    } else {
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
    }
  }

  /** Own reactions first; anything unhandled falls back to the village table. */
  react(e: SiddhiEvent): Reaction | null {
    const r = FOLK[e.siddhi];
    return r ? { anim: r[0], line: r[1], sound: e.siddhi === 'healing' ? 'chime' : undefined } : null;
  }
}

/** Tara is old now. She remembers every ring. */
export class Tara extends Person {
  constructor(pos: P) { super('tara', pos); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'size': return { anim: 'hop', line: 'Tiny again, little brother?', sound: 'laugh' };
      case 'pulse': return { anim: 'ring', line: 'Clap, clap, clap-clap. I know that one.', sound: 'bell' };
      case 'samadhi': return { anim: 'sit', line: 'Let me sit beside you, Ajita.' };
      case 'recall': return { anim: 'look', line: 'You remember. So do I, every day.' };
      case 'rainbow': return { anim: 'glow', line: 'Oh, the colours. Go on, I will wait.' };
      case 'mauna': return { anim: 'sit', line: 'You always were quiet when it mattered.' };
      case 'ward': return { anim: 'glow', line: 'That hum. You used to hum it to me.' };
      case 'healing': return { anim: 'glow', line: 'My old bones thank you, little brother.', sound: 'chime' };
      default: return super.react(e);
    }
  }
}

export class Child extends Person {
  constructor(pos: P) { super('child', pos, 0.45); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'kamarupa': return { anim: 'hop', line: 'A talking bush! Do it again!', sound: 'laugh' };
      case 'size': return { anim: 'spin', line: 'Make me giant too! Please!', sound: 'laugh' };
      case 'hop': return { anim: 'hop', line: 'Hop hop hop! I can do it too!', sound: 'laugh' };
      case 'twin': return { anim: 'run', line: 'Two of you to play tag with!' };
      case 'mauna': return { anim: 'sit', line: 'Shh! We are playing statues. I win.' };
      case 'dash': return { anim: 'run', line: 'Race me! No, wait, you cheat!' };
      case 'ruta': return { anim: 'hop', line: 'Tell the sparrow I said hello!' };
      default: return super.react(e);
    }
  }
}

export class Villager extends Person {
  constructor(pos: P) { super('villager', pos); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'size': return { anim: 'scatter', line: 'Make way! A giant is coming through!' };
      case 'dash': return { anim: 'scatter', line: 'Mind the basket! Oh, you are gone.' };
      case 'kamarupa': return { anim: 'look', line: 'Where did you go? Only a bush here.' };
      case 'blink': return { anim: 'look', line: 'You were here. You were. Weren\u2019t you?' };
      case 'healing': return { anim: 'glow', line: 'My back! It has not felt so good in years.', sound: 'chime' };
      default: return super.react(e);
    }
  }
}

export class Potter extends Person {
  constructor(pos: P) { super('potter', pos); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'timefold': return { anim: 'glow', line: 'Dusk already? And my clay is dry!' };
      case 'tummo': return { anim: 'light', line: 'The kiln is roaring. Thank you, fire-keeper.' };
      case 'garima': return { anim: 'sit', line: 'Steady as clay on a still wheel.' };
      case 'rewind': return { anim: 'mend', line: 'The pot I dropped... it is whole again!' };
      default: return super.react(e);
    }
  }
}

export class Priest extends Person {
  constructor(pos: P) { super('priest', pos); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'ward': return { anim: 'sit', line: 'Om. The temple hums along with you.', sound: 'bell' };
      case 'mauna': return { anim: 'sit', line: 'Silence is the best prayer. Welcome.' };
      case 'samadhi': return { anim: 'sit', line: 'You sit as the old rishis sat.' };
      case 'bardo': return { anim: 'look', line: 'Between death and birth, a lamp. Om.' };
      case 'baraka': return { anim: 'glow', line: 'Your blessing fills the whole shrine.' };
      default: return super.react(e);
    }
  }
}

export class Fisherman extends Person {
  constructor(pos: P) { super('fisherman', pos); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'lightness': return { anim: 'look', line: 'Walking on my river! Mind the fish.' };
      case 'carana': return { anim: 'look', line: 'You walk on air, I on mud. Fair.' };
      case 'ksut': return { anim: 'hop', line: 'Never hungry? Then I keep my fish.' };
      case 'echo': return { anim: 'look', line: 'The river answered. It never does.' };
      default: return super.react(e);
    }
  }
}
