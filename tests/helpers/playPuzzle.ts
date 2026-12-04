import * as THREE from 'three';
import { PUZZLES } from '../../src/chambers/coop/puzzles';
import { Puzzle, makeKit, stick } from '../../src/chambers/coop/puzzles/kit';
import { PART_COLOURS, TeamInfo } from '../../src/core/TeamParts';
import type { AudioHooks, InputState, SharedField } from '../../src/core/types';
import { SharedWorld } from '../../src/net/SharedWorld';

const audio: AudioHooks = {
  playPulse: () => {},
  playTwoTones: () => {},
  playLockChime: () => {},
  playBreakoutRiser: () => {},
  playErrorThud: () => {},
  setDimensionAmbience: () => {},
  setTensionModulation: () => {},
};

interface Player {
  puzzle: Puzzle;
  fields: SharedField[];
  world: SharedWorld;
  me: THREE.Vector3;
  team: TeamInfo;
}

const DT = 1 / 30;

/** Plays one puzzle with `size` autoplayers sharing a world; returns the seconds it took (or −1). */
export function play(
  id: string,
  stage: number,
  index: number,
  size: number,
  limit = 400,
  trace?: (t: number, players: { puzzle: Puzzle; me: THREE.Vector3 }[]) => void,
  /** Nobody presses anything (to prove a puzzle doesn't solve itself). */
  idle = false
): number {
  const players: Player[] = [];
  for (let rank = 0; rank < size; rank++) {
    const team: TeamInfo = { rank, size, colours: PART_COLOURS.slice(0, size), host: rank === 0 };
    const fields: SharedField[] = [];
    const kit = makeKit(new THREE.Group(), audio, stage, stage * 97 + index * 13 + 7, () => team, fields, `ct${index}`, () => {});
    const puzzle = PUZZLES[id](kit);
    const world = new SharedWorld();
    world.bind(stage, fields);
    const start = puzzle.start ?? [0, 10.5];
    players.push({ puzzle, fields, world, me: new THREE.Vector3(start[0], 0, start[1]), team });
  }
  let t = 3;
  const solved = new Array(size).fill(false);
  for (let frame = 0; frame < limit / DT; frame++) {
    t += DT;
    for (const p of players) {
      const step = idle ? null : p.puzzle.bot(p.team.rank, p.me, t);
      const input: InputState = {
        keys: new Set(step?.keys ?? []),
        justPressed: new Set(step?.tap ? [step.tap] : []),
        mouseNDC: new THREE.Vector2(),
        mouseDown: false,
        mouseJustClicked: false,
        mouseDelta: new THREE.Vector2(),
        wheelDelta: 0,
      };
      if (step?.to) {
        p.me.x = step.to[0];
        p.me.z = step.to[1];
      }
      if (!p.puzzle.move?.(DT, input, p.me)) {
        const [x, z] = stick(input);
        const l = Math.hypot(x, z) || 1;
        p.me.x += (x / l) * 7 * DT;
        p.me.z += (z / l) * 7 * DT;
      }
      if (p.puzzle.update(DT, t, input, p.me)) solved[p.team.rank] = true;
      if (p.puzzle.entered?.()) solved[p.team.rank] = true;
    }
    // co-op: everyone's changes reach everyone else, the way the game sends them
    trace?.(t, players);
    // (as in the game: each player sends what its own update changed, then merges what arrived)
    const now = t * 1000;
    const sent = players.map((from) => {
      const patch = from.world.collectLocal(from.team.rank === 0, now);
      return patch ? { from, patch, versions: from.world.versionsOf(patch) } : null;
    });
    for (const s of sent) {
      if (!s) continue;
      for (const to of players) if (to !== s.from) to.world.applyRemote(s.patch, s.from.team.rank === 0, to.team.rank === 0, now, s.versions);
    }
    // (the tesseract needs everyone through the portal; every other puzzle is done once anyone sees it solved)
    if (id === 'tesseract' ? solved.every(Boolean) : solved.some(Boolean)) return t - 3;
  }
  return -1;
}

