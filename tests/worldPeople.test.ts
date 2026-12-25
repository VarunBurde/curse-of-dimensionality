import { describe, expect, it } from 'vitest';
import { recordingId } from '../src/audio/Dialogue';
import { BEATS } from '../src/core/world/Journey';
import { PEOPLE, passerby, voiceOf } from '../src/core/world/People';
import { spoken } from '../src/ui/Cutscene';
import { FOLK } from '../src/core/world/Towns';

describe('the people of the open world', () => {
  it('are each somebody else, to look at and to hear', () => {
    expect(PEOPLE.length).toBe(FOLK.length);
    expect(new Set(PEOPLE.map((p) => [p.skin, p.style, p.beard, p.coat].join())).size).toBe(PEOPLE.length);
    expect(new Set(PEOPLE.map((p) => [p.voice.sex, p.voice.pitch, p.voice.rate].join())).size).toBe(PEOPLE.length);
    expect(new Set(Array.from({ length: 9 }, (_, i) => JSON.stringify(passerby(i)))).size).toBe(9);
    expect(passerby(3)).toEqual(passerby(3));
  });
  it('are known by the names their lines are written under', () => {
    for (const line of BEATS.flatMap((b) => b.say)) {
      const name = line.slice(0, line.indexOf(': '));
      if (!name || name === 'Nārada' || /bird|flag|town|once|^Druk$|^Azhdahā$/i.test(name)) continue;
      expect(PEOPLE.map((p) => p.voice), name).toContain(voiceOf(name, FOLK));
    }
    expect(voiceOf('Tārā', FOLK)).toBe(PEOPLE[0].voice);
    // (a longer name would be read out as part of the sentence)
    for (const f of FOLK) expect(spoken(`${f.name.split(',')[0]}: Hello.`)[1], f.name).toBe('Hello.');
  });
  it('selects the same recording across devices and a distinct one for each speaker', () => {
    const line = 'The light is here.';
    const ids = FOLK.map(f => recordingId(f.name, line));
    expect(new Set(ids).size).toBe(FOLK.length);
    expect(recordingId('Nārada', line)).toBe(recordingId('', 'Nārada: ' + line));
    expect(recordingId('Tārā', line)).not.toBe(recordingId('Tārā', line + ' Again.'));
  });
});
