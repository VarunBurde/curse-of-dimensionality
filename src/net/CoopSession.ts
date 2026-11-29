import { joinRoom } from 'trystero';
import { SharedPatch } from './SharedWorld';

/**
 * Online co-op for up to 3 players, peer to peer (WebRTC). Public Nostr relays are used only
 * to introduce the browsers to each other; game traffic then flows directly between players,
 * so there is no game server to run.
 *
 * The player who creates the room is the host and owns the journey: which stage everyone is on.
 * Any player breaking out of a stage asks the host to advance, and the whole team rises together.
 */

export const MAX_PLAYERS = 3;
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
  lastSeen: number;
}

export type StageCommand = { type: 'start' | 'jump' | 'advance'; stage: number };

type Hello = { name: string; host: boolean; slot: number; stage: number; running: boolean };
type Presence = { stage: number; running: boolean; t: number; ready: number; pos: [number, number, number] | null; w: number | null };
type WorldMsg = { stage: number; patch: SharedPatch };
type Full = { reason: string };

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
  /** A change to the shared world (or a full snapshot) from another player. */
  onWorldPatch: (stage: number, patch: SharedPatch, fromHost: boolean) => void = () => {};
  /** Host: someone arrived (send them the whole world). */
  onPeerJoined: (peerId: string) => void = () => {};

  private room: ReturnType<typeof joinRoom>;
  private sendHello: (data: Hello, target?: string) => void;
  private sendPresence: (data: Presence) => void;
  private sendStage: (data: StageCommand) => void;
  private sendRequest: (data: StageCommand) => void;
  private sendFull: (data: Full, target: string) => void;
  private sendWorld: (data: WorldMsg, target?: string) => void;
  private lastPresence = 0;
  private myStage = 0;
  private myRunning = false;

  private constructor(
    readonly roomCode: string,
    readonly isHost: boolean,
    readonly myName: string
  ) {
    this.room = joinRoom({ appId: APP_ID }, roomCode);
    const hello = this.room.makeAction<Hello>('hello');
    const presence = this.room.makeAction<Presence>('pres');
    const stage = this.room.makeAction<StageCommand>('stage');
    const request = this.room.makeAction<StageCommand>('req');
    const full = this.room.makeAction<Full>('full');
    const world = this.room.makeAction<WorldMsg>('world');

    this.sendHello = (data, target) => void hello.send(data, target ? { target } : undefined).catch(() => {});
    this.sendPresence = (data) => void presence.send(data).catch(() => {});
    this.sendStage = (data) => void stage.send(data).catch(() => {});
    this.sendRequest = (data) => void request.send(data).catch(() => {});
    this.sendFull = (data, target) => void full.send(data, { target }).catch(() => {});
    this.sendWorld = (data, target) => void world.send(data, target ? { target } : undefined).catch(() => {});
    world.onMessage((data, { peerId }) => this.onWorldPatch(data.stage, data.patch, !!this.players.get(peerId)?.isHost));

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
    });
    void this.room.getSelf().then((s) => (this.selfId = s.peerId));

    this.room.onPeerJoin(({ peerId }) => {
      if (this.isHost && this.players.size >= MAX_PLAYERS) {
        this.sendFull({ reason: `This room already has ${MAX_PLAYERS} players.` }, peerId);
        return;
      }
      const slot = this.isHost ? this.players.size : 0;
      this.sendHello({ name: myName, host: isHost, slot, stage: this.myStage, running: this.myRunning }, peerId);
      if (this.isHost) this.onPeerJoined(peerId);
    });

    this.room.onPeerLeave(({ peerId }) => {
      const p = this.players.get(peerId);
      this.players.delete(peerId);
      if (p?.isHost) this.onHostLeft();
      this.onPlayersChanged();
    });

    hello.onMessage((data, { peerId }) => {
      const existing = this.players.get(peerId);
      // The host decides colours: it tells each newcomer which slot it fills
      if (data.host && !this.isHost) {
        const me = this.players.get('self')!;
        me.color = COLORS[Math.min(MAX_PLAYERS - 1, Math.max(1, data.slot))];
      }
      this.players.set(peerId, {
        id: peerId,
        name: (data.name || 'Friend').slice(0, 16),
        color: data.host ? COLORS[0] : existing?.color ?? COLORS[Math.min(MAX_PLAYERS - 1, this.players.size)],
        isHost: data.host,
        stage: data.stage,
        pos: existing?.pos ?? null,
        w: existing?.w ?? null,
        running: data.running,
        t: existing?.t ?? 0,
        ready: existing?.ready ?? -1,
        lastSeen: performance.now(),
      });
      this.onPlayersChanged();
    });

    presence.onMessage((data, { peerId }) => {
      const p = this.players.get(peerId);
      if (!p) return;
      p.stage = data.stage;
      p.running = data.running;
      p.t = data.t;
      p.ready = data.ready;
      p.pos = data.pos;
      p.w = data.w;
      p.lastSeen = performance.now();
    });

    stage.onMessage((cmd, { peerId }) => {
      if (this.players.get(peerId)?.isHost) this.onStageCommand(cmd);
    });
    request.onMessage((cmd) => {
      if (this.isHost && cmd.type === 'advance') this.onAdvanceRequest(cmd.stage);
    });
    full.onMessage(() => this.onRoomFull());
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

  /** The room's host (null when you are the host or they have left). */
  get host(): CoopPlayer | null {
    return this.friends.find((p) => p.isHost) ?? null;
  }

  /** Other players (not you). */
  get friends(): CoopPlayer[] {
    return [...this.players.values()].filter((p) => p.id !== 'self');
  }

  /** Call every frame; sends at ~12 Hz. */
  publishPresence(stage: number, running: boolean, t: number, ready: number, pos: [number, number, number] | null, w: number | null): void {
    this.myStage = stage;
    this.myRunning = running;
    const me = this.me;
    me.stage = stage;
    me.running = running;
    me.ready = ready;
    me.pos = pos;
    me.w = w;
    const now = performance.now();
    if (now - this.lastPresence < 80) return;
    this.lastPresence = now;
    this.sendPresence({ stage, running, t, ready, pos, w });
  }

  /** Send changes to the shared world of `stage` (to everyone, or one player). */
  publishWorld(stage: number, patch: SharedPatch, target?: string): void {
    this.sendWorld({ stage, patch }, target);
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
    void this.room.leave();
  }
}
