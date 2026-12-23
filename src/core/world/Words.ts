/** Words that name keys, said again for a phone: there the buttons carry names, not letters. */
const SAID: [RegExp, string][] = [
  [/ ?\([ECFTB]\)/g, ''],
  [/\(E, /g, '('],
  [/Press E\./g, 'Its button is on the right.'],
  [/Press G to play\./g, 'Open More, and play.'],
  [/press Space again/g, 'tap Jump again'],
  [/Jump or F to get off/g, 'Tap Jump to get off'],
  [/(?<!\p{L})Q brings you back/gu, '“Last resting place”, under More, brings you back'],
  [/(^|[.!?:] )E(?!\p{L})/gu, '$1The power button'],
  [/(?<!\p{L})E(?!\p{L})/gu, 'the power button'],
];
export const forTouch = (text: string): string => SAID.reduce((t, [from, to]) => t.replace(from, to), text);
