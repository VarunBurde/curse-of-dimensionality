import { expect, it } from 'vitest';
import { buildUnseen, seen, whenSeen } from '../src/render/Unseen';

it('holds back what an unseen chamber asks for, once, and nothing else', () => {
  const got: string[] = [];
  buildUnseen(() => whenSeen(() => got.push('oak')));
  whenSeen(() => got.push('grass'));
  expect(got).toEqual(['grass']);
  seen();
  seen();
  expect(got).toEqual(['grass', 'oak']);
  expect(() => buildUnseen(() => { throw new Error('no'); })).toThrow('no');
  whenSeen(() => got.push('after'));
  expect(got).toContain('after');
});
