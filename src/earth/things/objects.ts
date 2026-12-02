import { EarthThing, type ThingKind } from '../EarthThing';
import type { Anim, P, Reaction, SiddhiEvent, SiddhiId } from '../SiddhiEvent';

type Row = [Anim, Reaction['sound']?];

/** Things have no words, so they only move, glow and sound. */
const OBJECTS: Partial<Record<SiddhiId, Row>> = {
  timefold: ['glow'], rewind: ['spin'], lightness: ['float'], dive: ['scatter'], petalwind: ['scatter'],
  prakamya: ['glow', 'chime'], kamavasayita: ['spin'], odor: ['bloom'], rizq: ['glow', 'chime'],
  neidan: ['glow'], aksina: ['glow', 'chime'], bhuvana: ['spin'], tayy: ['float'],
};

class Obj extends EarthThing {
  constructor(kind: ThingKind, pos: P, radius = 0.8) { super(kind, pos, radius); }
  react(e: SiddhiEvent): Reaction | null {
    const r = OBJECTS[e.siddhi];
    return r ? { anim: r[0], sound: r[1] } : null;
  }
}

export class Pot extends Obj {
  broken = false;
  constructor(pos: P) { super('pot', pos, 0.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'dash': this.broken = true; return { anim: 'scatter', sound: 'chime' };
      case 'rewind':
        if (!this.broken) return null;
        this.broken = false;
        return { anim: 'mend', sound: 'chime' };
      default: return super.react(e);
    }
  }
}

export class Bell extends Obj {
  constructor(pos: P) { super('bell', pos, 0.6); }
  react(e: SiddhiEvent): Reaction | null {
    return e.siddhi === 'pulse' ? { anim: 'ring', sound: 'bell' } : super.react(e);
  }
}

export class Well extends Obj {
  constructor(pos: P) { super('well', pos, 1.5); }
  react(e: SiddhiEvent): Reaction | null {
    return e.siddhi === 'echo' ? { anim: 'ring', line: 'Hello... hello... hello...', sound: 'splash' } : super.react(e);
  }
}

export class Ice extends Obj {
  melted = false;
  constructor(pos: P) { super('ice', pos, 1.2); }
  react(e: SiddhiEvent): Reaction | null {
    if (e.siddhi !== 'tummo') return super.react(e);
    if (this.melted) return null;
    this.melted = true;
    return { anim: 'melt', sound: 'hiss' };
  }
}

export class Lamp extends Obj {
  constructor(pos: P) { super('lamp', pos, 0.5); }
  react(e: SiddhiEvent): Reaction | null {
    return e.siddhi === 'tejolesya' ? { anim: 'light' } : super.react(e);
  }
}

export class Boulder extends Obj {
  constructor(pos: P) { super('boulder', pos, 1.6); }
  react(e: SiddhiEvent): Reaction | null {
    return e.siddhi === 'bhutajaya' ? { anim: 'run' } : super.react(e);
  }
}

export class Boat extends Obj { constructor(pos: P) { super('boat', pos, 1.5); } }
export class Kite extends Obj { constructor(pos: P) { super('kite', pos, 0.5); } }

class Bloomer extends Obj {
  react(e: SiddhiEvent): Reaction | null {
    return e.siddhi === 'touch' ? { anim: 'bloom', sound: 'chime' } : super.react(e);
  }
}
export class Flower extends Bloomer { constructor(pos: P) { super('flower', pos, 0.4); } }
export class Tree extends Bloomer { constructor(pos: P) { super('tree', pos, 1.5); } }
