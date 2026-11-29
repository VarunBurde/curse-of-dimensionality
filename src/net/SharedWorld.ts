import { SharedField, SharedValue } from '../core/types';

/**
 * Keeps one stage's world identical for every player in a co-op room.
 *
 * Each frame: remote changes are merged in before the stage updates, then whatever this
 * player's update changed is collected and sent. Merge rules depend on the field's kind
 * (see SharedField). A field this player changed in the last moment is "hot": remote values
 * for it are ignored briefly, so two people turning the same dial don't fight every frame.
 */
const HOT_MS = 350;
const SEND_EVERY_MS = 66;

const round = (v: number) => Math.round(v * 1000) / 1000;

export function encodeShared(v: SharedValue): string {
  if (Array.isArray(v)) return JSON.stringify((v as (number | boolean)[]).map((x) => (typeof x === 'number' ? round(x) : x)));
  return JSON.stringify(typeof v === 'number' ? round(v) : v);
}

/** Merge for 'max' and 'lock' fields: numbers take the larger, booleans OR, arrays element-wise. */
export function mergeForward(local: SharedValue, remote: SharedValue): SharedValue {
  if (typeof local === 'number' && typeof remote === 'number') return Math.max(local, remote);
  if (typeof local === 'boolean' && typeof remote === 'boolean') return local || remote;
  if (Array.isArray(local) && Array.isArray(remote)) {
    const n = Math.max(local.length, remote.length);
    const out: (number | boolean)[] = [];
    for (let i = 0; i < n; i++) {
      const a = local[i];
      const b = remote[i];
      if (a === undefined) out.push(b);
      else if (b === undefined) out.push(a);
      else out.push(mergeForward(a as SharedValue, b as SharedValue) as number | boolean);
    }
    return out as SharedValue;
  }
  return remote;
}

export type SharedPatch = Record<string, SharedValue>;

export class SharedWorld {
  private fields = new Map<string, SharedField>();
  private known = new Map<string, string>();
  private hot = new Map<string, number>();
  private pending: SharedPatch = {};
  private lastSend = 0;
  stage = -1;

  /** Start tracking a freshly mounted stage. */
  bind(stage: number, fields: SharedField[]): void {
    this.stage = stage;
    this.fields = new Map(fields.map((f) => [f.key, f]));
    this.known.clear();
    this.hot.clear();
    this.pending = {};
    for (const f of fields) this.known.set(f.key, encodeShared(f.get()));
  }

  /** Merge a patch from another player into this world. */
  applyRemote(patch: SharedPatch, fromHost: boolean, iAmHost: boolean, now: number): void {
    for (const [key, remote] of Object.entries(patch)) {
      const field = this.fields.get(key);
      if (!field) continue;
      if (field.kind === 'host' && (iAmHost || !fromHost)) continue;
      if (field.kind === 'any' && now - (this.hot.get(key) ?? -1e9) < HOT_MS) continue;
      const current = field.get();
      const next = field.kind === 'max' || field.kind === 'lock' ? mergeForward(current, remote) : remote;
      const encoded = encodeShared(next);
      if (encoded !== encodeShared(current)) field.set(next);
      this.known.set(key, encodeShared(field.get()));
    }
  }

  /** What this player's own update changed since last time (rate-limited); null if nothing to send. */
  collectLocal(iAmHost: boolean, now: number): SharedPatch | null {
    for (const field of this.fields.values()) {
      if (field.kind === 'host' && !iAmHost) continue;
      const v = field.get();
      const encoded = encodeShared(v);
      if (encoded !== this.known.get(field.key)) {
        this.known.set(field.key, encoded);
        this.hot.set(field.key, now);
        this.pending[field.key] = v;
      }
    }
    if (now - this.lastSend < SEND_EVERY_MS || Object.keys(this.pending).length === 0) return null;
    this.lastSend = now;
    const out = this.pending;
    this.pending = {};
    return out;
  }

  /** Everything (for a friend who just arrived, and as a periodic safety net from the host). */
  snapshot(): SharedPatch {
    const out: SharedPatch = {};
    for (const f of this.fields.values()) out[f.key] = f.get();
    return out;
  }
}
