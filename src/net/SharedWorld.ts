import { SharedField, SharedValue } from '../core/types';

/**
 * Keeps one stage's world identical for every player in a co-op room.
 *
 * Each frame: remote changes are merged in before the stage updates, then whatever this
 * player's update changed is collected and sent. Merge rules depend on the field's kind
 * (see SharedField).
 *
 * 'any' fields carry a version number that rises with every change (Lamport-style): a remote
 * value only replaces yours if it is newer, so a slow link (hundreds of ms) can't drag a dial
 * back to an old value, and a periodic snapshot taken before your change arrived is ignored.
 * Equal versions are settled by the host. Patches without versions (an older build in the room)
 * fall back to a short "hot" window instead.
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
export type SharedVersions = Record<string, number>;

export class SharedWorld {
  private fields = new Map<string, SharedField>();
  private known = new Map<string, string>();
  private hot = new Map<string, number>();
  private versions = new Map<string, number>();
  private pending: SharedPatch = {};
  private lastSend = 0;
  stage = -1;

  /** Start tracking a freshly mounted stage. */
  bind(stage: number, fields: SharedField[]): void {
    this.stage = stage;
    this.fields = new Map(fields.map((f) => [f.key, f]));
    this.known.clear();
    this.hot.clear();
    this.versions.clear();
    this.pending = {};
    for (const f of fields) this.known.set(f.key, encodeShared(f.get()));
  }

  /** Merge a patch from another player into this world. */
  applyRemote(patch: SharedPatch, fromHost: boolean, iAmHost: boolean, now: number, versions?: SharedVersions): void {
    for (const [key, remote] of Object.entries(patch)) {
      const field = this.fields.get(key);
      if (!field) continue;
      if (field.kind === 'host' && (iAmHost || !fromHost)) continue;
      if (field.kind === 'any') {
        const rv = versions?.[key];
        if (rv === undefined) {
          if (now - (this.hot.get(key) ?? -1e9) < HOT_MS) continue;
        } else {
          const lv = this.versions.get(key) ?? 0;
          // The host is behind: my last word was lost, or is still on its way. Said again, it can do no harm.
          if (rv < lv && fromHost && !iAmHost) this.pending[key] = JSON.parse(encodeShared(field.get())) as SharedValue;
          if (rv < lv || (rv === lv && !(fromHost && !iAmHost))) continue;
          this.versions.set(key, rv);
        }
      }
      const current = field.get();
      const forwardOnly = field.kind === 'max' || field.kind === 'lock';
      const next = forwardOnly ? mergeForward(current, remote) : remote;
      const before = encodeShared(current);
      if (encodeShared(next) !== before) field.set(next);
      const after = encodeShared(field.get());
      // Input can arrive between frames, or while a change is queued under
      // the send limit. Preserve our contribution to a combined set of flags.
      // A superseded dial value must never be sent with the newer version.
      // (and what a guest has that the host lacks is said again, in case it was lost)
      if (forwardOnly && ((fromHost && !iAmHost) || key in this.pending || before !== this.known.get(key)) && after !== encodeShared(remote)) {
        this.pending[key] = JSON.parse(after) as SharedValue;
      } else {
        delete this.pending[key];
      }
      this.known.set(key, after);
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
        if (field.kind === 'any') this.versions.set(field.key, (this.versions.get(field.key) ?? 0) + 1);
        // Send exactly what was compared (rounded), so a friend can't be left a hair short of a value
        // that later stops changing (0.9996 sent, then 1 locally: both encode as "1" and 1 is never sent)
        this.pending[field.key] = JSON.parse(encoded) as SharedValue;
      }
    }
    if (now - this.lastSend < SEND_EVERY_MS || Object.keys(this.pending).length === 0) return null;
    this.lastSend = now;
    const out = this.pending;
    this.pending = {};
    return out;
  }

  /** Version numbers of the given keys (send alongside a patch or snapshot). */
  versionsOf(patch: SharedPatch): SharedVersions {
    const out: SharedVersions = {};
    for (const key of Object.keys(patch)) {
      if (this.fields.get(key)?.kind === 'any') out[key] = this.versions.get(key) ?? 0;
    }
    return out;
  }

  /** Everything (for a friend who just arrived, and as a periodic safety net from the host). */
  snapshot(): SharedPatch {
    const out: SharedPatch = {};
    for (const f of this.fields.values()) out[f.key] = f.get();
    return out;
  }
}
