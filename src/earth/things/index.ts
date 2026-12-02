import type { Spawn } from '../EarthMap';
import type { EarthThing } from '../EarthThing';
import { Bird, Cow, Dog, Goat } from './animals';
import { Boat, Bell, Boulder, Flower, Ice, Kite, Lamp, Pot, Tree, Well } from './objects';
import { Child, Fisherman, Potter, Priest, Tara, Villager } from './people';

export function makeThing(s: Spawn): EarthThing {
  const p = s.at;
  switch (s.kind) {
    case 'tara': return new Tara(p);
    case 'child': return new Child(p);
    case 'villager': return new Villager(p);
    case 'potter': return new Potter(p);
    case 'priest': return new Priest(p);
    case 'fisherman': return new Fisherman(p);
    case 'cow': return new Cow(p);
    case 'goat': return new Goat(p);
    case 'dog': return new Dog(p);
    case 'bird': return new Bird(p);
    case 'pot': return new Pot(p);
    case 'bell': return new Bell(p);
    case 'lamp': return new Lamp(p);
    case 'boat': return new Boat(p);
    case 'ice': return new Ice(p);
    case 'boulder': return new Boulder(p);
    case 'well': return new Well(p);
    case 'kite': return new Kite(p);
    case 'flower': return new Flower(p);
    case 'tree': return new Tree(p);
  }
}
