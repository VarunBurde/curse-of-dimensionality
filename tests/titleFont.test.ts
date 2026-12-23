import { expect, it } from 'vitest';
import css from '../src/style.css?raw';

it('the title font has every dotted letter the game writes', () => {
  const range = /unicode-range: ([^;]+);/.exec(css)![1],
    has = range.split(', ').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16))),
    used = new Set<string>();
  for (const text of Object.values(import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true })))
    for (const c of text.match(/[\u1e00-\u1eff]/g) ?? []) used.add(c).add(c.toUpperCase());
  expect(used.size).toBeGreaterThan(10);
  expect([...used].filter((c) => !has.some(([a, b = a]) => c.charCodeAt(0) >= a && c.charCodeAt(0) <= b))).toEqual([]);
});
