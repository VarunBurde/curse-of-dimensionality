/**
 * Optional TURN relay, set at build time (e.g. a free Metered.ca or Twilio account):
 *   VITE_TURN_URLS="turn:a.example.com:80,turns:a.example.com:443?transport=tcp"
 *   VITE_TURN_USERNAME=...  VITE_TURN_CREDENTIAL=...
 * Without one, players behind strict NATs (mobile data, many school/office networks) can find
 * each other but cannot open a direct connection.
 */
export function turnConfig(): RTCIceServer[] | undefined {
  const urls = (import.meta.env.VITE_TURN_URLS ?? '')
    .split(',')
    .map((u: string) => u.trim())
    .filter(Boolean);
  if (!urls.length) return undefined;
  return [{ urls, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL }];
}
