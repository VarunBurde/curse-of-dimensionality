/** Stable names keep unchanged lines cacheable when a script is revised.
 * Include the speaker so two people may say the same words differently. */
export function recordingId(who: string, words: string): string {
  const s = (who || 'Nārada') + '\n' + words.trim().replace(/^Nārada: /, '').replace(/\s+/g, ' ');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
