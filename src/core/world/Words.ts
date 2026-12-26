/** Words that name keys, said again for a phone: there the buttons carry names, not letters. */
const SAID: [RegExp, string][] = [
  [/ ?\([ECFGTBJHQ]\)/g, ''],
  [/\(E, /g, '('],
  [/Press E\./g, 'Its button is on the right.'],
  [/Press O(?!\p{L})/gu, 'Open More, and tap Sūrya form'],
  [/Press L(?!\p{L})/gu, 'Open More, and tap Call'],
  [/Press J(?!\p{L})/gu, 'Open More, and tap Call or Swap'],
  [/Press G to play\./g, 'Open More, and play.'],
  [/press Space again/g, 'tap Jump again'],
  [/Jump or F to get off/g, 'Tap Jump to get off'],
  [/(?<!\p{L})Q brings you back/gu, '“Last resting place”, under More, brings you back'],
  [/(^|[.!?:] )E(?!\p{L})/gu, '$1The power button'],
  [/(?<!\p{L})E(?!\p{L})/gu, 'the power button'],
];
export const forTouch = (text: string): string => SAID.reduce((t, [from, to]) => t.replace(from, to), text);

/** Keys named in a sentence, as this player has them: moved to another key, or on a pad. */
const KEY = /(?<!\p{L})(Space|Shift|Tab|[BCEFGHJLOQTUVXYZ])(?![\p{L}\d])/gu;
export const forKeys = (text: string, name: (code: string) => string): string =>
  text.replace(KEY, (k) => name(k === 'Shift' ? 'ShiftLeft' : k.length === 1 ? 'Key' + k : k));
