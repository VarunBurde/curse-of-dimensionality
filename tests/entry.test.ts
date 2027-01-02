import { describe, expect, it } from 'vitest';
import page from '../index.html?raw';
import entry from '../src/entry.ts?raw';

describe('the first moments of a visit', () => {
  it('do not wait for another site', () => {
    const sheets = page.match(/<link\b[^>]*rel="stylesheet"[^>]*>/g) ?? [];
    expect(sheets.length).toBeGreaterThan(0);
    for (const s of sheets) if (/href="https?:/.test(s)) expect(s).toContain('media="print"');
    expect(page).not.toMatch(/<script\b[^>]*src="https?:/);
  });
  it('keep a press that comes before the code, and hand it on', () => {
    expect(page).toContain("addEventListener('click', window.early, true)");
    expect(page.indexOf('window.early')).toBeLessThan(page.indexOf('<body>'));
    expect(entry).toContain("removeEventListener('click', early, true)");
  });
  it('bring in neither the big game nor Unfold by a plain import, which would make them one file again', () => {
    for (const line of entry.match(/^import .*$/gm) ?? []) expect(line).not.toMatch(/^import (?!type).*'\.\/(main|unfold\/(Unfold|Stage|Room))'/);
  });
});
