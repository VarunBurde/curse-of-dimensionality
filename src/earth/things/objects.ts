import { EarthThing, type ThingKind } from '../EarthThing';
import type { P, Reaction, SiddhiEvent } from '../SiddhiEvent';

/** Things have no words. Each answers only the siddhis that mean something to it; the rest return null. */
abstract class Obj extends EarthThing {
  constructor(kind: ThingKind, pos: P, radius = 0.8) { super(kind, pos, radius); }
}

export class Pot extends Obj {
  broken = false;
  constructor(pos: P) { super('pot', pos, 0.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'dash':
        if (this.broken) return null;
        this.broken = true;
        return { anim: 'scatter', sound: 'chime' };
      case 'rewind':
        if (!this.broken) return null;
        this.broken = false;
        return { anim: 'mend', sound: 'chime' };
      case 'rizq': return this.broken ? null : { anim: 'glow', sound: 'chime' };
      default: return null;
    }
  }
}

export class Bell extends Obj {
  constructor(pos: P) { super('bell', pos, 0.6); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'pulse': return { anim: 'ring', sound: 'bell' };
      case 'echo': return { anim: 'ring', sound: 'bell' };
      case 'bhuvana': return { anim: 'glow', sound: 'bell' };
      default: return null;
    }
  }
}

export class Well extends Obj {
  constructor(pos: P) { super('well', pos, 1.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'echo': return { anim: 'ring', line: 'Hello... hello... a coin glints below.', sound: 'splash' };
      case 'rizq': return { anim: 'glow', line: 'The bucket comes up full and sweet.', sound: 'splash' };
      case 'aksina': return { anim: 'glow', sound: 'splash' };
      default: return null;
    }
  }
}

export class Ice extends Obj {
  melted = false;
  constructor(pos: P) { super('ice', pos, 1.2); }
  react(e: SiddhiEvent): Reaction | null {
    if (this.melted || e.siddhi !== 'tummo') return null;
    this.melted = true;
    return { anim: 'melt', sound: 'hiss' };
  }
}

export class Lamp extends Obj {
  constructor(pos: P) { super('lamp', pos, 0.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'tejolesya': return { anim: 'light' };
      case 'neidan': return { anim: 'glow' };
      case 'timefold': return { anim: 'light' };
      default: return null;
    }
  }
}

export class Boulder extends Obj {
  constructor(pos: P) { super('boulder', pos, 1.6); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'bhutajaya': return { anim: 'run' };
      case 'dive': return { anim: 'scatter' };
      default: return null;
    }
  }
}

export class Boat extends Obj {
  constructor(pos: P) { super('boat', pos, 1.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'dive': return { anim: 'float', sound: 'splash' };
      case 'lightness': return { anim: 'float', sound: 'splash' };
      case 'tayy': return { anim: 'run' };
      default: return null;
    }
  }
}

export class Kite extends Obj {
  constructor(pos: P) { super('kite', pos, 0.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'flight': return { anim: 'float' };
      case 'petalwind': return { anim: 'float' };
      case 'prakamya': return { anim: 'follow' };
      default: return null;
    }
  }
}

export class Flower extends Obj {
  constructor(pos: P) { super('flower', pos, 0.4); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'touch': return { anim: 'bloom', sound: 'chime' };
      case 'odor': return { anim: 'bloom' };
      case 'petalwind': return { anim: 'scatter' };
      case 'rewind': return { anim: 'mend' };
      default: return null;
    }
  }
}

export class Tree extends Obj {
  constructor(pos: P) { super('tree', pos, 1.5); }
  react(e: SiddhiEvent): Reaction | null {
    switch (e.siddhi) {
      case 'touch': return { anim: 'bloom', sound: 'chime' };
      case 'timefold': return { anim: 'glow' };
      case 'kamavasayita': return { anim: 'hop' };
      case 'aksina': return { anim: 'glow' };
      case 'bhuvana': return { anim: 'glow' };
      default: return null;
    }
  }
}
