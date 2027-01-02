import { joinRoom } from 'trystero';
import { turnConfig } from '../net/turn';
import { Heat, type At, type Go, type Hi } from '../core/unfold/Heat';

/**
 * A race room: everybody is joined to everybody, browser to browser. Public relays only introduce them to each other, as in the
 * open world's co-op, and no server sees the race.
 */
export function openRoom(code: string, name: string, seen: number, trouble: (why: string) => void): { heat: Heat; leave: () => void } {
  const turn = turnConfig(),
    room = joinRoom({ appId: 'ajita-unfold-race-v1', identity: 'none', ...(turn && { turnConfig: turn }) }, code),
    hi = room.makeAction<Hi>('hi'),
    go = room.makeAction<Go>('go'),
    at = room.makeAction<At>('at'),
    quiet = () => {},
    heat = new Heat(
      name,
      seen,
      {
        hi: (d, to) => void hi.send(d, to ? { target: to } : undefined).catch(quiet),
        go: (d) => void go.send(d).catch(quiet),
        at: (d) => void at.send(d).catch(quiet),
      },
      () => performance.now()
    );
  hi.onMessage((d, { peerId }) => heat.hearHi(peerId, d));
  go.onMessage((d, { peerId }) => heat.hearGo(peerId, d));
  at.onMessage((d, { peerId }) => heat.hearAt(peerId, d));
  room.onPeerJoin(({ peerId }) => heat.met(peerId));
  room.onPeerLeave(({ peerId }) => heat.left(peerId));
  room.onError((e) => e.code === 'peer-connect-failed' && trouble('Someone could not connect. The same Wi-Fi or a phone hotspot often helps.'));
  return { heat, leave: () => void room.leave() };
}
