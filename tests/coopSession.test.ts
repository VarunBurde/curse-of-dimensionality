import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoopSession, keepHostedRoom, normaliseRoomCode, PLAYER_COLORS, QUIET_MS, REJOIN_MS, REJOIN_TRIES, Rejoin, takeHostedRoom } from '../src/net/CoopSession';

// A deliberately incomplete network. The two guests can both reach the
// host, but no action should require them to reach each other directly.
const network = vi.hoisted(() => {
  type Peer = { peerId: string };
  type Handler = (data: unknown, peer: Peer) => void;
  const clients = new Map<string, Client>();
  const blocked: string[] = [];
  const queue: (() => void)[] = [];
  class Client {
    id = String(clients.size);
    handlers = new Map<string, Handler>();
    joined = (_: Peer) => {};
    left = (_: Peer) => {};
    constructor() {
      clients.set(this.id, this);
    }
    getSelf() {
      return Promise.resolve({ peerId: this.id });
    }
    onError() {}
    onPeerJoin(cb: (peer: Peer) => void) {
      this.joined = cb;
    }
    onPeerLeave(cb: (peer: Peer) => void) {
      this.left = cb;
    }
    ping() {
      return Promise.resolve(24);
    }
    leave() {
      return Promise.resolve();
    }
    makeAction(key: string) {
      return {
        onMessage: (cb: Handler) => this.handlers.set(key, cb),
        send: async (data: unknown, opts?: { target?: string }) => {
          const id = opts?.target;
          if (!id || (this.id !== '0' && id !== '0')) {
            blocked.push(key);
            return;
          }
          const payload = structuredClone(data);
          queue.push(() => clients.get(id)?.handlers.get(key)?.(payload, { peerId: this.id }));
        },
      };
    }
  }
  function deliver() {
    while (queue.length) queue.shift()!();
  }
  function connect(id: string) {
    clients.get('0')!.joined({ peerId: id });
    clients.get(id)!.joined({ peerId: '0' });
    deliver();
  }
  return { Client, clients, blocked, queue, connect, deliver };
});

vi.mock('trystero', () => ({ joinRoom: () => new network.Client(), clearUserIdentity: async () => {} }));

describe('room codes', () => {
  it.each([
    ' lotus-4821 ',
    'LOTUS 4821',
    'lotus4821',
    'LOTUS–4821',
    'https://example.com/game/?room=lotus-4821&touch=1',
  ])('accepts %s', (raw) => expect(normaliseRoomCode(raw)).toBe('LOTUS-4821'));
  it.each(['', '--', 'https://example.com/other', 'https://bad url/?room=LOTUS-4821', 'TARA-12'])(
    'rejects incomplete input %s',
    (raw) => expect(normaliseRoomCode(raw)).toBe('')
  );
});

describe('the room a tab was hosting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is given back once after a refresh, so a duplicated tab finds nothing to host', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
      removeItem: (k: string) => kept.delete(k),
    });
    expect(takeHostedRoom()).toBe('');
    keepHostedRoom('LOTUS-4821');
    expect(takeHostedRoom()).toBe('LOTUS-4821');
    expect(takeHostedRoom()).toBe('');
    keepHostedRoom('nonsense');
    expect(takeHostedRoom()).toBe('');
  });

  it('is simply forgotten where storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => keepHostedRoom('LOTUS-4821')).not.toThrow();
    expect(takeHostedRoom()).toBe('');
  });
});

describe('getting back into a lost room', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('tries a few times, then gives up once and leaves no timer behind', () => {
    const rejoin = new Rejoin(), giveUp = vi.fn();
    // (each try leaves the old room first, which stops the timer, as in the game)
    const attempt = vi.fn(() => rejoin.stop());
    rejoin.start(attempt, giveUp);
    expect(attempt).toHaveBeenCalledOnce();
    expect(rejoin.trying).toBe(true);
    vi.advanceTimersByTime(REJOIN_MS * REJOIN_TRIES);
    expect(attempt).toHaveBeenCalledTimes(REJOIN_TRIES);
    expect(giveUp).toHaveBeenCalledOnce();
    expect(rejoin.trying).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops for good once connected, refused or left', () => {
    const rejoin = new Rejoin(), attempt = vi.fn(), giveUp = vi.fn();
    rejoin.start(attempt, giveUp);
    rejoin.stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(REJOIN_MS * 10);
    expect(attempt).toHaveBeenCalledOnce();
    expect(giveUp).not.toHaveBeenCalled();
  });
});

describe('online room', () => {
  let host: CoopSession, guest: CoopSession, other: CoopSession;
  let sessions: CoopSession[];
  beforeEach(() => {
    vi.useFakeTimers();
    host = CoopSession.host('Host');
    guest = CoopSession.join(host.roomCode, 'One');
    other = CoopSession.join(host.roomCode, 'Two');
    sessions = [host, guest, other];
    network.connect('1');
    network.connect('2');
  });
  afterEach(() => {
    sessions.forEach((s) => s.leave());
    const blocked = network.blocked.splice(0);
    network.clients.clear();
    network.queue.length = 0;
    vi.useRealTimers();
    expect(blocked).toEqual([]);
  });

  it('shares jobs, movement, form and ready state even when the guests cannot see each other directly', () => {
    for (const s of sessions) {
      expect(s.friends).toHaveLength(2);
      expect([s.me, ...s.friends].map((p) => p.color).sort()).toEqual([...PLAYER_COLORS].sort());
    }
    vi.advanceTimersByTime(100);
    other.publishPresence(4, true, 1, 4, [1, 2, 3], 0.4, 'being', -0.3);
    network.deliver();
    host.publishPresence(4, true, 1, -1, null, null, 'being');
    network.deliver();
    expect(guest.friends.find((f) => f.name === 'Two')).toMatchObject({
      stage: 4,
      form: 'being',
      pos: [1, 2, 3],
      w: 0.4,
      v: -0.3,
      ready: 4,
      color: PLAYER_COLORS[2],
    });
  });

  it('forwards a guest change exactly once and keeps it distinct from host updates', () => {
    const receive = vi.fn(),
      echo = vi.fn(),
      emote = vi.fn();
    other.onWorldPatch = receive;
    guest.onWorldPatch = echo;
    other.onEmote = emote;
    guest.publishWorld(2, { dial: 7 }, { dial: 3 });
    guest.emote(2);
    network.deliver();
    expect(receive).toHaveBeenCalledExactlyOnceWith(2, { dial: 7 }, false, { dial: 3 });
    expect(echo).not.toHaveBeenCalled();
    expect(emote).toHaveBeenCalledExactlyOnceWith('1', 2);
  });

  it('returns the requested snapshot only to the guest who mounted the world', () => {
    const receive = vi.fn(),
      bystander = vi.fn();
    guest.onWorldPatch = receive;
    other.onWorldPatch = bystander;
    host.onSnapshotRequest = (id, stage) => host.publishWorld(stage, { lockIndex: 3 }, {}, id);
    guest.requestSnapshot(105);
    network.deliver();
    expect(receive).toHaveBeenCalledExactlyOnceWith(105, { lockIndex: 3 }, true, {});
    expect(bystander).not.toHaveBeenCalled();
  });

  it('refuses a fourth player without disturbing the team and reuses the free colour when someone leaves', () => {
    const fourth = CoopSession.join(host.roomCode, 'Four');
    sessions.push(fourth);
    fourth.onRoomFull = vi.fn();
    network.connect('3');
    expect(fourth.onRoomFull).toHaveBeenCalledOnce();
    expect(host.friends.map((p) => p.name)).toEqual(['One', 'Two']);
    network.clients.get('0')!.left({ peerId: '1' });
    network.connect('3');
    expect(fourth.me.color).toBe(PLAYER_COLORS[1]);
    expect(other.friends.map((p) => p.name)).toEqual(['Host', 'Four']);
  });

  it('admits a returning guest when a closed tab has fallen out of the roster but WebRTC has not closed yet', () => {
    guest.leave();
    vi.advanceTimersByTime(QUIET_MS + 50);
    network.deliver();
    expect(host.friends.map(p => p.name)).toEqual(['Two']);
    const back = CoopSession.join(host.roomCode, 'One');
    sessions.push(back);
    network.connect('3');
    expect(back.me.color).toBe(PLAYER_COLORS[1]);
    expect(other.friends.map(p => p.name)).toEqual(['Host', 'One']);
    network.clients.get('0')!.left({ peerId: '1' });
    expect(host.friends).toHaveLength(2);
  });

  it('ignores optional guest links and stale messages after an explicit leave', () => {
    const notify = vi.fn();
    guest.onHostLeft = notify;
    guest.onStageCommand = notify;
    network.clients.get('1')!.left({ peerId: '2' });
    expect(guest.friends).toHaveLength(2);
    host.broadcastStage({ type: 'jump', stage: 7 });
    guest.leave();
    network.deliver();
    network.clients.get('1')!.left({ peerId: '0' });
    expect(notify).not.toHaveBeenCalled();
  });

  it('tells a lost connection from a room the host closed', () => {
    guest.onHostLeft = vi.fn();
    other.onHostLeft = vi.fn();
    network.clients.get('1')!.left({ peerId: '0' });
    expect(guest.onHostLeft).toHaveBeenCalledExactlyOnceWith(false);
    host.leave();
    network.deliver();
    network.clients.get('2')!.left({ peerId: '0' });
    expect(other.onHostLeft).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('lets a guest back in when the host opens the same room again', () => {
    const code = host.roomCode;
    host.leave();
    guest.leave();
    other.leave();
    network.clients.clear();
    network.queue.length = 0;
    host = CoopSession.host('Host', code);
    guest = CoopSession.join(code, 'One');
    sessions = [host, guest];
    network.connect('1');
    expect(host.roomCode).toBe(code);
    expect(guest.host?.name).toBe('Host');
  });
});
