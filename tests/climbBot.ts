import { AHEAD } from '../src/core/story/Course';
import { Climb, idle, type Orders } from '../src/core/story/Climb';

/** Plays a climb with the same orders a player gives, following the route and minding the traps. */
export class ClimbBot {
  n = 0;
  private pressed = false;
  private was = 0;
  constructor(readonly c: Climb) {}

  private clear(from: number, to: number): boolean {
    const { c } = this,
      r = c.me,
      [fx, fz] = AHEAD[c.course.route[this.n].dir];
    if (r.still > 0.5) return true;
    return c.course.hazards.every((h, i) => {
      const ahead = (h.x - r.x) * fx + (h.z - r.z) * fz,
        side = Math.abs((h.x - r.x) * fz) + Math.abs((h.z - r.z) * fx);
      if (ahead < -0.5 || ahead > 3 || side > 1.5 || Math.abs(h.y - r.y) > 2) return true;
      for (let t = from; t <= to; t += 0.04) {
        const s = c.hazard(i, c.clock + t);
        if (h.kind === 'axe' ? Math.abs(s) * 2.7 < 1.15 : s > 0.4) return false;
      }
      return true;
    });
  }

  orders(): Orders {
    const { c } = this,
      o = idle(),
      r = c.me,
      route = c.course.route;
    if (this.n >= route.length) return o;
    if (this.n !== this.was) {
      this.was = this.n;
      this.pressed = false;
    }
    const node = route[this.n],
      next = route[Math.min(route.length - 1, this.n + 1)];
    const [fx, fz] = AHEAD[node.dir];
    const toward = (p: { x: number; z: number }) => {
      const dx = p.x - r.x,
        dz = p.z - r.z,
        d = Math.hypot(dx, dz);
      const slow = r.grounded ? Math.min(1, d / 0.5) : 1;
      if (d > 0.05) (o.x = (dx / d) * slow), (o.z = (dz / d) * slow);
    };
    const far = Math.hypot(node.x - r.x, node.z - r.z),
      at = far < 0.45 && Math.abs(node.y - r.y) < 1.2;
    switch (node.act) {
      case 'go':
        toward(node);
        if (!r.grounded && r.mode !== 'free') (o.x = fx), (o.z = fz);
        if (far < 0.7 && r.y > node.y - 0.6 && r.grounded) this.n++;
        break;
      case 'jump':
      case 'run':
        toward(node);
        if (at && r.grounded) {
          const lit = c.course.pieces.find((p) => p.layer !== undefined && Math.hypot(p.x - r.x - fx * 3.5, p.z - r.z - fz * 3.5) < 1.6);
          const leaving = c.course.pieces[r.on]?.layer === undefined;
          if (lit && leaving && (lit.layer! + 2) % 3 !== r.layer && c.dim === 4) o.power = true;
          else if (lit && leaving && lit.layer === r.layer && c.dim === 11) o.power = true;
          else {
            o.jump = true;
            toward(node.act === 'run' ? { x: r.x + fx, z: r.z + fz } : next);
            this.n++;
          }
        }
        break;
      case 'air': {
        o.x = fx;
        o.z = fz;
        const past = (r.x - node.x) * fx + (r.z - node.z) * fz > -0.2;
        if (r.mode === 'wall') {
          if (past) (o.jump = true), this.n++;
        } else if (past && !r.grounded && (c.dim !== 2 || r.vy < 0)) (o.power = true), this.n++;
        break;
      }
      case 'climb':
      case 'kick': {
        const up = next.y - 0.2;
        if (r.y > up && r.grounded) {
          this.n++;
          break;
        }
        const dx = next.x - node.x,
          dz = next.z - node.z,
          d = Math.hypot(dx, dz);
        if (r.grounded) {
          if (at) (o.jump = true), (o.x = dx / d), (o.z = dz / d);
          else toward(node);
        } else if (r.mode === 'climb') {
          if (node.act === 'kick' && r.t > 0.4) o.jump = true;
          (o.x = -r.nx), (o.z = -r.nz);
        } else if (r.mode === 'free' && r.busy === 0 && node.act === 'kick' && r.last >= 0) (o.x = r.nx), (o.z = r.nz);
        else (o.x = dx / d), (o.z = dz / d);
        break;
      }
      case 'vine':
        o.x = fx;
        o.z = fz;
        if (r.mode === 'vine' && Math.hypot(node.x - r.tx, node.z - r.tz) < 0.5 && r.t > 0.45) (o.jump = true), this.n++;
        break;
      case 'axe':
      case 'thorns':
        if (r.still) {
          // Time stands still, but the axes still hang there: go round each one.
          const [px, pz] = [-fz, fx];
          let side = 0,
            near = 3.6;
          c.course.hazards.forEach((h, i) => {
            const ahead = (h.x - r.x) * fx + (h.z - r.z) * fz;
            if (ahead < -0.8 || ahead > near || Math.abs(h.y - r.y) > 2) return;
            near = ahead;
            const s = c.hazard(i) * (h.a + h.c) * (px + pz);
            side = Math.abs(s) > 1.1 ? 0 : s > 0 ? -1.05 : 1.05;
          });
          const off = (r.x - node.x) * px + (r.z - node.z) * pz;
          toward({ x: r.x + px * (side - off) + fx * (Math.abs(side - off) > 0.3 ? 0.1 : 1.2), z: r.z + pz * (side - off) + fz * (Math.abs(side - off) > 0.3 ? 0.1 : 1.2) });
          if ((r.x - node.x) * fx + (r.z - node.z) * fz > -0.2) this.n++;
          break;
        }
        toward(node);
        if (at && (node.act === 'axe' ? this.clear(0.05, 0.55) : this.clear(0, 0.72))) this.n++;
        break;
      case 'ferry': {
        const p = c.course.pieces.reduce((a, b) => (b.look === 'mover' && Math.hypot(b.x - node.x, b.z - node.z) < Math.hypot(a.x - node.x, a.z - node.z) ? b : a), c.course.pieces.find((q) => q.look === 'mover')!);
        if (next.act === 'ferry') {
          toward(node);
          if (at && Math.abs(c.sway(p, c.clock + 0.55)) < 0.25) (o.jump = true), (o.x = fx), (o.z = fz), this.n++;
        } else {
          const s = c.sway(p);
          toward({ x: p.x + p.sway!.x * s + fx * 1.1, z: p.z + p.sway!.z * s + fz * 1.1 });
          const along = (r.x - p.x) * fx + (r.z - p.z) * fz;
          if (r.grounded && c.course.pieces[r.on] === p && along > 0.8 && Math.abs(s) < 0.5) (o.jump = true), (o.x = fx), (o.z = fz), this.n++;
        }
        break;
      }
      case 'power': {
        if (c.dim === 1) {
          if (r.mode === 'silk') break;
          o.x = fx;
          o.z = fz;
          if (r.grounded && !at) toward(node);
          else if (r.grounded || r.vy < 1) (o.power = true), this.n++;
          break;
        }
        toward(node);
        if (at && r.grounded && !r.cool) (o.power = true), this.n++;
        break;
      }
      case 'forge':
        toward(node);
        if (!this.pressed && !r.grounded && r.vy < 0 && r.y < node.y + 0.3) (o.power = true), (this.pressed = true);
        else if (this.pressed && r.grounded) (o.jump = true), (o.x = fx), (o.z = fz), this.n++;
        break;
      case 'plate':
        toward(node);
        if (at && r.grounded) {
          if (c.dim === 3 && !c.shadow) o.power = true;
          else if (c.dim === 3 && node.dir >= 0 && !this.pressed && next.act === 'go') (o.power = true), (this.pressed = true), this.n++;
          else this.n++;
        }
        break;
      case 'gate':
        toward(node);
        if (at) this.n++;
        break;
    }
    return o;
  }
}
