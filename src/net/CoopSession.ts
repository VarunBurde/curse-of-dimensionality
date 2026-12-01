import { joinRoom } from 'trystero';
import type { StageForm } from '../core/Form';
import { SharedPatch, SharedVersions } from './SharedWorld';

/**
 * Online co-op for up to 3 players, peer to peer (WebRTC). Public Nostr relays are used only
 * to introduce the browsers to each other; game traffic then flows directly between players,
 * so there is no game server to run.
 *
 * The player who creates the room is the host and owns the journey: which stage everyone is on.
 * Any player breaking out of a stage asks the host to advance, and the whole team rises together.
 */

export const MAX_PLAYERS = 3;
/** A friend we haven't heard from for this long has gone quiet (e.g. they refreshed the page). */
export const QUIET_MS = 6000;
/** …and after this long they are dropped from the room. */
const GONE_MS = 20000;
const APP_ID = 'curse-of-dimensionality-coop-v1';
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
  const gaps = track.slice(1).map((s, i) => s.at - track[i].at).sort((a, b) => a - b);
  const p90 = gaps[Math.floor(gaps.length * 0.9)];
  return Math.max(MIN_DELAY, Math.min(MAX_DELAY, p90 + 30));
}

/**
 * A guest's view of another player's colour: the host is gold, a guest that knows its slot says so,
 * otherwise keep what we had or guess the next free slot after the `known` players.
 */
export function friendColor(from: { host: boolean; slot: number }, existing: string | undefined, known: number): string {
  if (from.host) return COLORS[0];
  if (from.slot > 0) return COLORS[Math.min(MAX_PLAYERS - 1, from.slot)];
  return existing ?? COLORS[Math.min(MAX_PLAYERS - 1, Math.max(1, known))];
}

/** `form`: 5D–11D played as a human or as a being (the host chooses for the team). */
export type StageCommand = { type: 'start' | 'jump' | 'advance' | 'form'; stage: number; form?: StageForm };

/** `slot`: from the host, the slot it gives you; from a guest, its own slot (0 = not told yet). */
type Hello = { name: string; host: boolean; slot: number; stage: number; running: boolean };
type Presence = {
  stage: number;
  running: boolean;
  t: number;
  ready: number;
  pos: [number, number, number] | null;
  w: number | null;
  /** The colour the host gave this player: everyone shows the same colours. */
  color?: string;
  form?: StageForm;
};
type WorldMsg = { stage: number; patch: SharedPatch; ver?: SharedVersions };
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
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

export function inviteLink(code: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

export class CoopSession {
  readonly players = new Map<string, CoopPlayer>();
  selfId = '';
  onPlayersChanged: () => void = () => {};
  onStageCommand: (cmd: StageCommand) => void = () => {};
  onAdvanceRequest: (stage: number) => void = () => {};
  onRoomFull: () => void = () => {};
  onHostLeft: () => void = () => {};
  /** A friend was found but a direct connection to them could not be opened. */
  onConnectFailed: (message: string) => void = () => {};
  /** A change to the shared world (or a full snapshot) from another player. */
  onWorldPatch: (stage: number, patch: SharedPatch, fromHost: boolean, versions?: SharedVersions) => void = () => {};
  /** Host: someone arrived (send them the whole world). */
  onPeerJoined: (peerId: string) => void = () => {};

  private room: ReturnType<typeof joinRoom>;
  private sendHello: (data: Hello, target?: string) => void;
  private sendPresence: (data: Presence) => void;
  private sendStage: (data: StageCommand) => void;
  private sendRequest: (data: StageCommand) => void;
  private sendFull: (data: Full, target: string) => void;
  private sendWorld: (data: WorldMsg, target?: string) => void;
  private sendEmote: (data: { e: number }) => void;
  /** A friend sent a quick emote (1 hi · 2 over here · 3 help · 4 yay). */
  onEmote: (peerId: string, emote: number) => void = () => {};
  private pingTimer: ReturnType<typeof setInterval>;
  private lastPresence = 0;
  private myStage = 0;
  private myRunning = false;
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
    this.room = joinRoom(turn ? { appId: APP_ID, turnConfig: turn } : { appId: APP_ID }, roomCode);
    this.room.onError((err) => {
      if (err.code !== 'peer-connect-failed') return;
      this.onConnectFailed(
        HAS_TURN
          ? 'Found your friend but could not connect: one of your networks is blocking it. Try another Wi-Fi or a phone hotspot.'
          : 'Found your friend but your networks would not let you connect directly (common on mobile data and school/office Wi-Fi). Try both being on the same Wi-Fi or a home network.'
      );
    });
    const hello = this.room.makeAction<Hello>('hello');
    const presence = this.room.makeAction<Presence>('pres');
    const stage = this.room.makeAction<StageCommand>('stage');
    const request = this.room.makeAction<StageCommand>('req');
    const full = this.room.makeAction<Full>('full');
    const world = this.room.makeAction<WorldMsg>('world');
    const emote = this.room.makeAction<{ e: number }>('emote');
    this.sendEmote = (data) => void emote.send(data).catch(() => {});
    emote.onMessage((data, { peerId }) => {
      if (Number.isInteger(data?.e) && data.e >= 0 && data.e < 8) this.onEmote(peerId, data.e);
    });

    this.sendHello = (data, target) => void hello.send(data, target ? { target } : undefined).catch(() => {});
    this.sendPresence = (data) => void presence.send(data).catch(() => {});
    this.sendStage = (data) => void stage.send(data).catch(() => {});
    this.sendRequest = (data) => void request.send(data).catch(() => {});
    this.sendFull = (data, target) => void full.send(data, { target }).catch(() => {});
    this.sendWorld = (data, target) => void world.send(data, target ? { target } : undefined).catch(() => {});
    world.onMessage((data, { peerId }) =>
      this.onWorldPatch(data.stage, data.patch, !!this.players.get(peerId)?.isHost, data.ver)
    );
    this.pingTimer = setInterval(() => {
      for (const p of this.friends) {
        this.room
          .ping(p.id)
          .then((ms) => {
            if (Number.isFinite(ms)) p.rtt = p.rtt ? p.rtt * 0.7 + ms * 0.3 : ms;
          })
          .catch(() => {});
      }
    }, 2000);

    this.players.set('self', {
      id: 'self',
      name: myName,
      color: isHost ? COLORS[0] : '#ffffff',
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
    });
    void this.room.getSelf().then((s) => (this.selfId = s.peerId));

    this.room.onPeerJoin(({ peerId }) => {
      // Only friends who are really here count (a refreshed page leaves its old self behind)
      if (this.isHost && 1 + this.friends.length + this.pending.size >= MAX_PLAYERS) {
        this.sendFull({ reason: `This room already has ${MAX_PLAYERS} players.` }, peerId);
        return;
      }
      // The host gives each newcomer a colour nobody in the room is using
      const slot = this.isHost ? this.freeSlot() : this.mySlot();
      if (this.isHost) {
        this.pending.set(peerId, performance.now());
        this.assignedSlot.set(peerId, slot);
      }
      this.sendHello({ name: myName, host: isHost, slot, stage: this.myStage, running: this.myRunning }, peerId);
      if (this.isHost) this.onPeerJoined(peerId);
    });

    this.room.onPeerLeave(({ peerId }) => {
      const p = this.players.get(peerId);
      this.pending.delete(peerId);
      this.players.delete(peerId);
      this.assignedSlot.delete(peerId);
      if (p?.isHost) this.onHostLeft();
      this.onPlayersChanged();
    });

    hello.onMessage((data, { peerId }) => {
      const existing = this.players.get(peerId);
      this.pending.delete(peerId);
      // The host decides colours: it tells each newcomer which slot it fills
      if (data.host && !this.isHost) {
        const me = this.players.get('self')!;
        const color = COLORS[Math.min(MAX_PLAYERS - 1, Math.max(1, data.slot))];
        if (me.color !== color) {
          me.color = color;
          // Tell the other guests too, so nobody has to guess our colour
          this.sendHello({ name: myName, host: false, slot: this.mySlot(), stage: this.myStage, running: this.myRunning });
        }
      }
      this.players.set(peerId, {
        id: peerId,
        name: (data.name || 'Friend').slice(0, 16),
        color: data.host
          ? COLORS[0]
          : this.isHost
            ? COLORS[this.assignedSlot.get(peerId) ?? this.freeSlot()]
            : friendColor(data, existing?.color, this.players.size),
        isHost: data.host,
        stage: data.stage,
        pos: existing?.pos ?? null,
        w: existing?.w ?? null,
        running: data.running,
        t: existing?.t ?? 0,
        ready: existing?.ready ?? -1,
        lastSeen: performance.now(),
        rtt: existing?.rtt ?? 0,
        track: existing?.track ?? [],
        delay: existing?.delay ?? 150,
      });
      this.onPlayersChanged();
    });

    presence.onMessage((data, { peerId }) => {
      const p = this.players.get(peerId);
      if (!p) return;
      // Each player reports the colour the host gave them, so every screen agrees
      // (the host's own records win on the host)
      if (data.color && COLORS.includes(data.color) && !(this.isHost && this.assignedSlot.has(peerId))) {
        if (p.color !== data.color) {
          p.color = data.color;
          this.onPlayersChanged();
        }
      }
      p.running = data.running;
      p.form = data.form === 'being' ? 'being' : 'human';
      p.t = data.t;
      p.ready = data.ready;
      const now = performance.now();
      // A new stage starts a new track (no gliding between worlds)
      if (p.stage !== data.stage || !data.pos) p.track = [];
      p.stage = data.stage;
      p.pos = data.pos;
      p.w = data.w;
      p.lastSeen = now;
      if (data.pos) {
        p.track.push({ at: now, pos: data.pos, w: data.w ?? 0 });
        if (p.track.length > TRACK_LEN) p.track.shift();
        p.delay = playbackDelay(p.track);
      }
    });

    stage.onMessage((cmd, { peerId }) => {
      if (this.players.get(peerId)?.isHost) this.onStageCommand(cmd);
    });
    request.onMessage((cmd) => {
      if (this.isHost && cmd.type === 'advance') this.onAdvanceRequest(cmd.stage);
    });
    full.onMessage(() => this.onRoomFull());

    // Heartbeat: keeps us in everyone's room even when we're not in a stage, and lets us notice
    // friends whose connection silently dropped (a refreshed page leaves its old self behind)
    this.heartbeat = setInterval(() => {
      this.sendPresence({ ...this.lastPresenceData, color: this.me.color });
      const now = performance.now();
      let changed = false;
      for (const [id, p] of this.players) {
        if (id === 'self' || now - p.lastSeen < GONE_MS) continue;
        this.players.delete(id);
        this.assignedSlot.delete(id);
        this.pending.delete(id);
        changed = true;
        if (p.isHost) this.onHostLeft();
      }
      // A friend whose connection never finished opening doesn't keep a seat forever
      for (const [id, at] of this.pending) {
        if (now - at < GONE_MS) continue;
        this.pending.delete(id);
        if (!this.players.has(id)) this.assignedSlot.delete(id);
      }
      if (changed) this.onPlayersChanged();
    }, 1000);
  }

  /** First colour slot (1 or 2) that no friend in the room is using (or has just been given). */
  private freeSlot(): number {
    const used = new Set([...this.friends.map((f) => COLORS.indexOf(f.color)), ...this.assignedSlot.values()]);
    for (let s = 1; s < MAX_PLAYERS; s++) if (!used.has(s)) return s;
    return MAX_PLAYERS - 1;
  }

  static host(name: string): CoopSession {
    return new CoopSession(makeRoomCode(), true, name);
  }

  static join(code: string, name: string): CoopSession {
    return new CoopSession(normaliseRoomCode(code), false, name);
  }

  get me(): CoopPlayer {
    return this.players.get('self')!;
  }

  /** Our colour slot (0 for a guest the host hasn't answered yet). */
  private mySlot(): number {
    return Math.max(0, COLORS.indexOf(this.me.color));
  }

  /** The room's host (null when you are the host or they have left). */
  get host(): CoopPlayer | null {
    return this.friends.find((p) => p.isHost) ?? null;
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
    form: StageForm = 'human'
  ): void {
    this.myStage = stage;
    this.myRunning = running;
    const me = this.me;
    me.stage = stage;
    me.running = running;
    me.ready = ready;
    me.pos = pos;
    me.w = w;
    me.form = form;
    const now = performance.now();
    if (now - this.lastPresence < 80) return;
    this.lastPresence = now;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    this.lastPresenceData = { stage, running, t: r(t), ready, pos: pos && [r(pos[0]), r(pos[1]), r(pos[2])], w: w === null ? null : r(w), form };
    this.sendPresence({ ...this.lastPresenceData, color: me.color });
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

  /** Any player: "I broke out of this stage". */
  requestAdvance(stage: number): void {
    if (this.isHost) this.onAdvanceRequest(stage);
    else this.sendRequest({ type: 'advance', stage });
  }

  leave(): void {
    clearInterval(this.pingTimer);
    clearInterval(this.heartbeat);
    void this.room.leave();
  }
}
