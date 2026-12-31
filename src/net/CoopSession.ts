import { clearUserIdentity, joinRoom } from 'trystero';
import type { StageForm } from '../core/Form';
import { SharedPatch, SharedVersions } from './SharedWorld';

/**
 * Online co-op for up to 3 players, peer to peer (WebRTC). Public Nostr relays are used only
 * to introduce the browsers to each other; game traffic then flows directly between players,
 * so there is no game server to run.
 *
 * The player who creates the room is the host and owns the journey: which stage everyone is on.
 * The host advances once every player reports that they have broken out.
 */

export const MAX_PLAYERS = 3;
/** A friend we haven't heard from for this long has gone quiet (e.g. they refreshed the page). */
export const QUIET_MS = 6000;
/** …and after this long they are dropped from the room. */
const GONE_MS = 20000;
// A dedicated transient identity for the host-routed protocol. No stored
// user identity, story save or profile is used to identify a connection.
const APP_ID = 'curse-of-dimensionality-coop-v2';
/** Player colours in join order: host gold, then cyan, then pink (also each player's slot). */
export const PLAYER_COLORS = ['#f5c451', '#22d3ee', '#f472b6'];
const COLORS = PLAYER_COLORS;
const WORDS = ['LOTUS', 'VEENA', 'GANGA', 'SURYA', 'CHANDRA', 'MERU', 'AGNI', 'VAYU', 'PADMA', 'TARA', 'DEEPA', 'SOMA'];

export interface CoopPlayer {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  stage: number;
  /** World position of the player's creature in the current stage (if it has one). */
  pos: [number, number, number] | null;
  /** Extra coordinate for 4D (position along W). */
  w: number | null;
  /** And for 5D (position along V); missing from friends who are not there. */
  v?: number | null;
  /** Whether this player is in a stage right now (not on the title screen). */
  running: boolean;
  /** The player's world clock (seconds) when they last reported; guests follow the host's. */
  t: number;
  /** The stage this player has personally broken out of (and is waiting at), or −1. */
  ready: number;
  /** How they are playing this stage (5D–11D): as a human or as a being. */
  form?: StageForm;
  lastSeen: number;
  /** Round-trip time to this player in ms (0 until measured). */
  rtt: number;
  /** Recent positions with arrival times, played back slightly in the past for smooth motion. */
  track: TrackSample[];
  /** How far in the past their motion is shown (ms): adapts to how bursty their updates are. */
  delay: number;
}

export interface TrackSample {
  at: number;
  pos: [number, number, number];
  w: number;
}

const TRACK_LEN = 24;
const MIN_DELAY = 90;
const MAX_DELAY = 450;

/** Where a player was at time `t` (ms), interpolating between the samples either side. */
export function sampleTrack(track: TrackSample[], t: number): { pos: [number, number, number]; w: number } | null {
  if (track.length === 0) return null;
  if (t <= track[0].at) return { pos: track[0].pos, w: track[0].w };
  for (let i = track.length - 1; i > 0; i--) {
    const a = track[i - 1];
    const b = track[i];
    if (t >= a.at && t <= b.at) {
      const k = b.at > a.at ? (t - a.at) / (b.at - a.at) : 1;
      const lerp = (x: number, y: number) => x + (y - x) * k;
      return { pos: [lerp(a.pos[0], b.pos[0]), lerp(a.pos[1], b.pos[1]), lerp(a.pos[2], b.pos[2])], w: lerp(a.w, b.w) };
    }
  }
  const last = track[track.length - 1];
  return { pos: last.pos, w: last.w };
}

/** Playback delay that covers most gaps between updates (90th percentile, plus a margin). */
export function playbackDelay(track: TrackSample[]): number {
  if (track.length < 4) return 150;
  const gaps = track
    .slice(1)
    .map((s, i) => s.at - track[i].at)
    .sort((a, b) => a - b);
  const p90 = gaps[Math.floor(gaps.length * 0.9)];
  return Math.max(MIN_DELAY, Math.min(MAX_DELAY, p90 + 30));
}

/**
 * A guest's view of another player's colour: the host is gold, a guest that knows its slot says so,
 * otherwise keep what we had or guess the next free slot after the `known` players.
 */
export function friendColor(
  from: { host: boolean; slot: number },
  existing: string | undefined,
  known: number
): string {
  if (from.host) return COLORS[0];
  if (from.slot > 0) return COLORS[Math.min(MAX_PLAYERS - 1, from.slot)];
  return existing ?? COLORS[Math.min(MAX_PLAYERS - 1, Math.max(1, known))];
}

/** `form`: 5D–11D played as a human or as a being (the host chooses for the team). */
export type StageCommand = { type: 'start' | 'jump' | 'advance' | 'form'; stage: number; form?: StageForm };

/** The host reserves a colour slot and the invited guest confirms it. */
type Hello = { name: string; host: boolean; slot: number; stage: number; running: boolean; form?: StageForm };
type Presence = {
  stage: number;
  running: boolean;
  t: number;
  ready: number;
  pos: [number, number, number] | null;
  w: number | null;
  /** And for 5D (position along V); missing from friends who are not there. */
  v?: number | null;
  form?: StageForm;
};
type Teammate = Presence & { id: string; name: string; slot: number };
type RoomPresence = Presence & { teammate?: Teammate | null };
type WorldMsg = { stage: number; patch: SharedPatch; ver?: SharedVersions; via?: string };
type Full = { reason: string };

/**
 * Optional TURN relay, set at build time (e.g. a free Metered.ca or Twilio account):
 *   VITE_TURN_URLS="turn:a.example.com:80,turns:a.example.com:443?transport=tcp"
 *   VITE_TURN_USERNAME=...  VITE_TURN_CREDENTIAL=...
 * Without one, players behind strict NATs (mobile data, many school/office networks) can find
 * each other but cannot open a direct connection.
 */
function turnConfig(): RTCIceServer[] | undefined {
  const urls = (import.meta.env.VITE_TURN_URLS ?? '')
    .split(',')
    .map((u: string) => u.trim())
    .filter(Boolean);
  if (!urls.length) return undefined;
  return [{ urls, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL }];
}

export const HAS_TURN = !!turnConfig();

export function makeRoomCode(): string {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  return `${word}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function normaliseRoomCode(raw: string): string {
  let code = raw.trim();
  if (/^https?:\/\//i.test(code)) {
    try {
      code = new URL(code).searchParams.get('room')?.trim() ?? '';
    } catch {
      return '';
    }
  }
  // Keyboards often substitute an en dash, or omit the hyphen entirely.
  const match = /^([a-z]{1,16})\s*[-‐‑–—]?\s*([0-9]{4})$/i.exec(code);
  return match ? `${match[1].toUpperCase()}-${match[2]}` : '';
}

export function inviteLink(code: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

const HOSTED_KEY = 'curse-of-dimensionality.hosted-room';

/** Called as the page goes away, so that a refresh opens the same room again. */
export function keepHostedRoom(code: string): void {
  try {
    sessionStorage.setItem(HOSTED_KEY, code);
  } catch {
    // storage unavailable: the next room gets a new code
  }
}

/** The room this tab hosted before a refresh, or ''. Taken out, not only read: a duplicated tab
 * copies the storage, and two hosts must not open one room. */
export function takeHostedRoom(): string {
  try {
    const code = normaliseRoomCode(sessionStorage.getItem(HOSTED_KEY) ?? '');
    sessionStorage.removeItem(HOSTED_KEY);
    return code;
  } catch {
    return '';
  }
}

export const REJOIN_TRIES = 3;
/** Time for one try: enough for the relays to introduce the browsers again. */
export const REJOIN_MS = 15000;

/** A guest's few tries to get back into a room it lost. */
export class Rejoin {
  private timer: ReturnType<typeof setTimeout> | undefined;

  get trying(): boolean {
    return this.timer !== undefined;
  }

  start(attempt: () => void, giveUp: () => void, tries = REJOIN_TRIES): void {
    this.stop();
    attempt();
    this.timer = setTimeout(() => {
      this.stop();
      if (tries > 1) this.start(attempt, giveUp, tries - 1);
      else giveUp();
    }, REJOIN_MS);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}

export class CoopSession {
  readonly players = new Map<string, CoopPlayer>();
  selfId = '';
  onPlayersChanged: () => void = () => {};
  onStageCommand: (cmd: StageCommand) => void = () => {};
  onRoomFull: () => void = () => {};
  /** `closed`: the host said so; otherwise the connection was lost (or the host refreshed). */
  onHostLeft: (closed: boolean) => void = () => {};
  /** A friend was found but a direct connection to them could not be opened. */
  onConnectFailed: (message: string) => void = () => {};
  /** A change to the shared world (or a full snapshot) from another player. */
  onWorldPatch: (stage: number, patch: SharedPatch, fromHost: boolean, versions?: SharedVersions) => void = () => {};
  /** The guest has mounted this world and can now apply its initial state. */
  onSnapshotRequest: (peerId: string, stage: number) => void = () => {};

  private room: ReturnType<typeof joinRoom>;
  private closed = false;
  private hostId: string | null = null;
  private teammateId: string | null = null;
  private sendPresence: (data: Presence) => void;
  private sendStage: (data: StageCommand) => void;
  private sendRequest: (stage: number, host: string) => void;
  private sendWorld: (data: WorldMsg, target?: string) => void;
  private sendEmote: (data: { e: number }) => void;
  private sendBye: () => void;
  /** A friend sent a quick emote (1 hi · 2 over here · 3 help · 4 yay). */
  onEmote: (peerId: string, emote: number) => void = () => {};
  private pingTimer: ReturnType<typeof setInterval>;
  private lastPresence = 0;
  /** Peers connected but not yet introduced (counted toward the room limit). */
  private pending = new Map<string, number>();
  /** What we last told everyone (re-sent every second as a heartbeat, even in the lobby). */
  private lastPresenceData: Presence = { stage: 0, running: false, t: 0, ready: -1, pos: null, w: null };
  private heartbeat: ReturnType<typeof setInterval>;
  /** Host: the colour slot given to each newcomer when they arrived. */
  private assignedSlot = new Map<string, number>();

  private constructor(
    readonly roomCode: string,
    readonly isHost: boolean,
    readonly myName: string
  ) {
    const turn = turnConfig();
    this.room = joinRoom(
      {
        appId: APP_ID,
        identity: 'none',
        ...(turn && { turnConfig: turn }),
      },
      roomCode
    );
    this.room.onError((err) => {
      if (this.closed || err.code !== 'peer-connect-failed') return;
      // A second guest may be unreachable directly even in a healthy room.
      if (!isHost && this.hostId && err.peerId !== this.hostId) return;
      this.onConnectFailed(
        HAS_TURN
          ? 'A player could not connect. Try a different Wi-Fi network or a phone hotspot.'
          : 'A direct connection failed. Try the same Wi-Fi or a different network, then rejoin the room.'
      );
    });
    const hello = this.room.makeAction<Hello>('hello');
    const presence = this.room.makeAction<RoomPresence>('pres');
    const stage = this.room.makeAction<StageCommand>('stage');
    const request = this.room.makeAction<number>('sync');
    const full = this.room.makeAction<Full>('full');
    const world = this.room.makeAction<WorldMsg>('world');
    const emote = this.room.makeAction<{ e: number; via?: string }>('emote');
    const bye = this.room.makeAction<boolean>('bye');

    // Every guest needs just one working link, to the host. Never broadcast
    // game data to unconfirmed connections or to a rejected fourth browser.
    this.sendStage = (data) => {
      for (const target of this.targets()) void stage.send(data, { target }).catch(() => {});
    };
    this.sendRequest = (key, target) => void request.send(key, { target }).catch(() => {});
    this.sendWorld = (data, target) => {
      for (const id of target ? [target] : this.targets()) void world.send(data, { target: id }).catch(() => {});
    };
    this.sendEmote = (data) => {
      for (const target of this.targets()) void emote.send(data, { target }).catch(() => {});
    };
    this.sendBye = () => {
      for (const target of this.targets()) void bye.send(true, { target }).catch(() => {});
    };
    this.sendPresence = (data) => {
      if (!isHost) {
        if (this.hostId) void presence.send(data, { target: this.hostId }).catch(() => {});
        return;
      }
      // The room holds at most two guests. Each sees the other through the
      // host, even across networks where the two guests cannot connect.
      const guests = this.friends;
      for (const guest of guests) {
        const other = guests.find((p) => p !== guest);
        const teammate = other ? this.teammatePresence(other) : null;
        void presence.send({ ...data, teammate }, { target: guest.id }).catch(() => {});
      }
    };

    this.players.set('self', this.newPlayer('self', myName, isHost ? COLORS[0] : '#ffffff', isHost));
    void this.room.getSelf().then((s) => (this.selfId = s.peerId));
    this.room.onPeerJoin(({ peerId }) => {
      if (this.closed || !isHost) return;
      // Reserve the seat before sending the offer so simultaneous joins
      // cannot take the same colour or exceed the three-player limit.
      if (!this.assignedSlot.has(peerId) && this.assignedSlot.size >= MAX_PLAYERS - 1) {
        // Refreshing a browser can leave a dead transport open long after
        // its player disappears from the lobby. Reclaim only a silent seat
        // and only when needed, leaving other reconnects their full grace.
        const now = performance.now();
        let oldest: CoopPlayer | undefined;
        for (const p of this.players.values()) {
          if (p.id !== 'self' && now - p.lastSeen >= QUIET_MS && (!oldest || p.lastSeen < oldest.lastSeen)) oldest = p;
        }
        if (!oldest) {
          void full.send({ reason: 'Room full' }, { target: peerId }).catch(() => {});
          return;
        }
        this.dropPeer(oldest.id);
      }
      const slot = this.assignedSlot.get(peerId) ?? this.freeSlot();
      this.pending.set(peerId, performance.now());
      this.assignedSlot.set(peerId, slot);
      void hello.send(this.introduction(slot), { target: peerId }).catch(() => {});
    });

    hello.onMessage((data, { peerId }) => {
      if (this.closed || !data || typeof data.name !== 'string' || data.host !== !isHost) return;
      if (isHost) {
        if (!this.pending.has(peerId) || this.assignedSlot.get(peerId) !== data.slot) return;
        this.pending.delete(peerId);
      } else {
        if (this.hostId && this.hostId !== peerId) return;
        if (!Number.isInteger(data.slot) || data.slot < 1 || data.slot >= MAX_PLAYERS) return;
        this.hostId = peerId;
        this.me.color = COLORS[data.slot];
        void hello.send(this.introduction(data.slot), { target: peerId }).catch(() => {});
      }
      const color = isHost ? COLORS[this.assignedSlot.get(peerId)!] : COLORS[0];
      const p = this.newPlayer(peerId, data.name, color, !isHost);
      p.stage = data.stage;
      p.form = data.form;
      p.running = data.running;
      this.players.set(peerId, p);
      this.onPlayersChanged();
      this.sendPresence(this.lastPresenceData);
    });

    this.room.onPeerLeave(({ peerId }) => {
      if (!this.closed && (isHost || peerId === this.hostId)) this.dropPeer(peerId);
    });

    presence.onMessage((data, { peerId }) => {
      if (!this.accepts(peerId)) return;
      const peer = this.players.get(peerId)!;
      this.trackPresence(peer, data);
      if (!isHost) this.syncTeammate(data?.teammate ?? null);
    });

    world.onMessage((data, { peerId }) => {
      if (!this.accepts(peerId) || !data?.patch) return;
      // Retain guest authorship. A forwarded patch cannot drive host-owned
      // fields or win a version tie as though it came from the host.
      this.onWorldPatch(data.stage, data.patch, !isHost && !data.via, data.ver);
      if (isHost) {
        for (const target of this.targets()) {
          if (target !== peerId) this.sendWorld({ ...data, via: peerId }, target);
        }
      }
    });
    emote.onMessage((data, { peerId }) => {
      if (!this.accepts(peerId) || !Number.isInteger(data?.e) || data.e < 0 || data.e >= 9) return;
      this.onEmote(isHost ? peerId : (data.via ?? peerId), data.e);
      if (isHost) {
        for (const target of this.targets()) {
          if (target !== peerId) void emote.send({ e: data.e, via: peerId }, { target }).catch(() => {});
        }
      }
    });
    stage.onMessage((cmd, { peerId }) => {
      if (!this.closed && peerId === this.hostId && cmd && Number.isInteger(cmd.stage)) this.onStageCommand(cmd);
    });
    request.onMessage((key, { peerId }) => {
      if (isHost && this.accepts(peerId)) this.onSnapshotRequest(peerId, key);
    });
    full.onMessage(() => {
      if (!this.closed && !isHost && !this.hostId) this.onRoomFull();
    });

    bye.onMessage((_, { peerId }) => {
      if (!this.closed && peerId === this.hostId) this.dropPeer(peerId, true);
    });

    this.pingTimer = setInterval(() => {
      for (const id of this.targets()) {
        const p = this.players.get(id)!;
        this.room
          .ping(id)
          .then((ms) => {
            if (Number.isFinite(ms)) p.rtt = p.rtt ? p.rtt * 0.7 + ms * 0.3 : ms;
          })
          .catch(() => {});
      }
    }, 2000);

    // Background tabs still announce themselves. A quiet peer no longer
    // holds up play, but keeps its seat during a short network interruption.
    this.heartbeat = setInterval(() => {
      const now = performance.now();
      for (const [id, p] of this.players) {
        if (id !== 'self' && now - p.lastSeen >= GONE_MS) this.dropPeer(id);
      }
      for (const [id, at] of this.pending) {
        if (now - at >= GONE_MS) this.dropPeer(id);
      }
      if (!this.closed) this.sendPresence(this.lastPresenceData);
    }, 1000);
  }

  private introduction(slot: number): Hello {
    const { stage, running, form } = this.me;
    return { name: this.myName, host: this.isHost, slot, stage, running, form };
  }

  private targets(): string[] {
    if (!this.isHost) return this.hostId ? [this.hostId] : [];
    return [...this.players.keys()].filter((id) => id !== 'self');
  }

  private accepts(id: string): boolean {
    return !this.closed && id !== 'self' && this.players.has(id) && (this.isHost || id === this.hostId);
  }

  private dropPeer(id: string, closed = false): void {
    this.pending.delete(id);
    this.assignedSlot.delete(id);
    if (!this.players.delete(id)) return;
    if (id === this.hostId) {
      this.hostId = null;
      this.onHostLeft(closed);
    }
    if (!this.closed) this.onPlayersChanged();
  }

  private newPlayer(id: string, name: string, color: string, isHost: boolean): CoopPlayer {
    return {
      id,
      name: (name || 'Friend').slice(0, 16),
      color,
      isHost,
      stage: 0,
      pos: null,
      w: null,
      running: false,
      t: 0,
      ready: -1,
      lastSeen: performance.now(),
      rtt: 0,
      track: [],
      delay: 150,
    };
  }

  private teammatePresence(p: CoopPlayer): Teammate {
    const { id, name, stage, running, t, ready, pos, w, v, form } = p;
    return { id, name, slot: this.assignedSlot.get(id)!, stage, running, t, ready, pos, w, v, form };
  }

  private syncTeammate(other: Teammate | null): void {
    let changed = false;
    if (this.teammateId && this.teammateId !== other?.id) {
      this.players.delete(this.teammateId);
      this.teammateId = null;
      changed = true;
    }
    if (other && other.id !== this.hostId && other.id !== 'self' && other.id !== this.selfId) {
      let p = this.players.get(other.id);
      if (!p) {
        const color = friendColor({ host: false, slot: other.slot }, undefined, this.players.size);
        p = this.newPlayer(other.id, other.name, color, false);
        this.players.set(other.id, p);
        this.teammateId = other.id;
        changed = true;
      }
      this.trackPresence(p, other);
    }
    if (changed) this.onPlayersChanged();
  }

  private trackPresence(p: CoopPlayer, data: Presence): void {
    if (!data || !Number.isInteger(data.stage) || data.stage < 0 || data.stage > 11) return;
    const now = performance.now();
    if (p.stage !== data.stage || p.form !== data.form || !data.pos) p.track.length = 0;
    p.stage = data.stage;
    p.running = data.running;
    p.form = data.form;
    p.t = data.t;
    p.ready = data.ready;
    p.pos = data.pos;
    p.w = data.w;
    p.v = data.v ?? null;
    p.lastSeen = now;
    if (data.pos) {
      p.track.push({ at: now, pos: data.pos, w: data.w ?? 0 });
      if (p.track.length > TRACK_LEN) p.track.shift();
      p.delay = playbackDelay(p.track);
    }
  }

  /** First colour slot (1 or 2) that no friend in the room is using (or has just been given). */
  private freeSlot(): number {
    const used = new Set(this.assignedSlot.values());
    for (let s = 1; s < MAX_PLAYERS; s++) if (!used.has(s)) return s;
    return MAX_PLAYERS - 1;
  }

  static host(name: string, code = makeRoomCode()): CoopSession {
    return new CoopSession(code, true, name);
  }

  static join(code: string, name: string): CoopSession {
    return new CoopSession(normaliseRoomCode(code), false, name);
  }

  get me(): CoopPlayer {
    return this.players.get('self')!;
  }

  /** The room's host (null when you are the host or they have left). */
  get host(): CoopPlayer | null {
    const host = this.hostId ? this.players.get(this.hostId) : null;
    return host && performance.now() - host.lastSeen < QUIET_MS ? host : null;
  }

  /** Other players (not you) that are still here: anyone quiet for a few seconds doesn't count. */
  get friends(): CoopPlayer[] {
    const now = performance.now();
    return [...this.players.values()].filter((p) => p.id !== 'self' && now - p.lastSeen < QUIET_MS);
  }

  /** Friends with their positions as they should be drawn now (smoothly, slightly in the past). */
  smoothedFriends(now: number): CoopPlayer[] {
    return this.friends.map((f) => {
      const s = f.pos ? sampleTrack(f.track, now - f.delay) : null;
      return s ? { ...f, pos: s.pos, w: f.w === null ? null : s.w } : f;
    });
  }

  /** Call every frame; sends at ~12 Hz. */
  publishPresence(
    stage: number,
    running: boolean,
    t: number,
    ready: number,
    pos: [number, number, number] | null,
    w: number | null,
    form: StageForm = 'human',
    v: number | null = null
  ): void {
    const me = this.me;
    me.stage = stage;
    me.running = running;
    me.ready = ready;
    me.pos = pos;
    me.w = w;
    me.v = v;
    me.form = form;
    const now = performance.now();
    if (now - this.lastPresence < 80) return;
    this.lastPresence = now;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    this.lastPresenceData = {
      stage,
      running,
      t: r(t),
      ready,
      pos: pos && [r(pos[0]), r(pos[1]), r(pos[2])],
      w: w === null ? null : r(w),
      form,
      v: v === null ? null : r(v),
    };
    this.sendPresence(this.lastPresenceData);
  }

  /** Send changes to the shared world of `stage` (to everyone, or one player). */
  publishWorld(stage: number, patch: SharedPatch, versions: SharedVersions, target?: string): void {
    this.sendWorld({ stage, patch, ver: versions }, target);
  }

  /** Send a quick emote to everyone. */
  emote(e: number): void {
    this.sendEmote({ e });
  }

  /** Host only: move everyone to a stage. */
  broadcastStage(cmd: StageCommand): void {
    if (this.isHost) this.sendStage(cmd);
  }

  requestSnapshot(stage: number): void {
    const host = this.host;
    if (host) this.sendRequest(stage, host.id);
  }

  leave(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.isHost) this.sendBye(); // (before leaving: the channel keeps the order)
    clearInterval(this.pingTimer);
    clearInterval(this.heartbeat);
    void this.room.leave().catch(() => {});
    // Trystero reuses a tab's endpoint between rooms, even in ephemeral
    // mode. A fresh endpoint keeps pending offers for the old connection
    // from colliding with an immediate rejoin in this same tab.
    void clearUserIdentity(APP_ID).catch(() => {});
  }
}
