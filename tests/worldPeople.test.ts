import { describe, expect, it } from 'vitest';
import { choose } from '../src/audio/Voices';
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
  it('take a voice this device keeps itself, of the right kind, and always the same', () => {
    const v = (name: string, lang = 'en-GB', localService = true) => ({ name, lang, localService }),
      all = [v('Zarvox', 'en-US'), v('Google UK English Female', 'en-GB', false), v('Daniel'), v('Rishi', 'en-IN'), v('Samantha', 'en-US'), v('Veena', 'en-IN'), v('Thomas', 'fr-FR')];
    expect(choose(all, 'Nārada', 'm')?.name).toBe('Rishi');
    for (const f of FOLK) expect(['Samantha', 'Veena']).toContain(choose(all, f.name, 'f')?.name);
    expect(choose(all, 'Dorje', 'm')).toBe(choose(all, 'Dorje', 'm'));
    expect(choose([], 'Dorje', 'm')).toBeNull();
    expect(choose([v('Google UK English Male', 'en-GB', false)], 'Dorje', 'm')).toBeNull();
  });
});
