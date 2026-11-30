import { describe, expect, it } from 'vitest';
import { friendColor, playbackDelay, PLAYER_COLORS, sampleTrack, TrackSample } from '../src/net/CoopSession';

const s = (at: number, x: number): TrackSample => ({ at, pos: [x, 0, 0], w: 0 });

describe("friends' motion playback", () => {
  it('interpolates between updates instead of jumping', () => {
    const track = [s(0, 0), s(100, 1), s(200, 2)];
    expect(sampleTrack(track, 150)!.pos[0]).toBeCloseTo(1.5);
    expect(sampleTrack(track, -50)!.pos[0]).toBe(0);
    expect(sampleTrack(track, 999)!.pos[0]).toBe(2); // holds the last known place
  });

  it('waits longer for bursty connections, within limits', () => {
    const steady = Array.from({ length: 20 }, (_, i) => s(i * 80, i));
    const bursty = Array.from({ length: 20 }, (_, i) => s(Math.floor(i / 4) * 300 + (i % 4), i));
    expect(playbackDelay(steady)).toBe(110);
    expect(playbackDelay(bursty)).toBeGreaterThan(250);
    expect(playbackDelay(bursty)).toBeLessThanOrEqual(450);
  });
});

describe('co-op colours', () => {
  it("uses a guest's own slot instead of guessing (3rd player saw the 2nd as its own colour)", () => {
    // Guest2 knows itself and the host (2 players) when Guest1 (slot 1) says hello
    expect(friendColor({ host: false, slot: 1 }, undefined, 2)).toBe(PLAYER_COLORS[1]);
    expect(friendColor({ host: false, slot: 1 }, PLAYER_COLORS[2], 2)).toBe(PLAYER_COLORS[1]); // corrects an old guess
    expect(friendColor({ host: true, slot: 2 }, undefined, 1)).toBe(PLAYER_COLORS[0]);
  });

  it('only guesses while a guest does not know its slot yet', () => {
    expect(friendColor({ host: false, slot: 0 }, PLAYER_COLORS[1], 2)).toBe(PLAYER_COLORS[1]);
    expect(friendColor({ host: false, slot: 0 }, undefined, 2)).toBe(PLAYER_COLORS[2]);
  });
});
