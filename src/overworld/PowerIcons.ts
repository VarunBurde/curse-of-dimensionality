import type { AbilityId } from './OverworldRules';

const ICON = (body: string) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** Hand-drawn item icons for each island power. */
export const ABILITY_ICONS: Record<AbilityId, string> = {
  pulse: ICON('<circle cx="16" cy="16" r="3" fill="#ffe08a" stroke="#ffe08a"/><circle cx="16" cy="16" r="8" stroke="#ffe08a"/><circle cx="16" cy="16" r="13" stroke="#ffe08a" opacity=".55"/>'),
  echo: ICON('<circle cx="8" cy="16" r="2.5" fill="#67f5d8" stroke="#67f5d8"/><path d="M14 9a10 10 0 0 1 0 14M19 5a15 15 0 0 1 0 22M24 2a20 20 0 0 1 0 28" stroke="#67f5d8"/>'),
  hop: ICON('<path d="M5 25 C9 6 23 6 27 25" stroke="#f5c451" stroke-dasharray="3 3"/><path d="M23 21l4 4 2-6" stroke="#f5c451"/><ellipse cx="6" cy="27" rx="3" ry="1.2" fill="#f5c451" stroke="none"/>'),
  size: ICON('<path d="M10 22V8M6 12l4-4 4 4" stroke="#10b981"/><path d="M22 10v14M18 20l4 4 4-4" stroke="#10b981"/><circle cx="10" cy="26" r="2" fill="#10b981" stroke="none"/><circle cx="22" cy="5" r="3.5" fill="#10b981" stroke="none"/>'),
  blink: ICON('<path d="M4 16h6M13 16h4" stroke="#c07aff"/><path d="M20 10l7 6-7 6" stroke="#c07aff"/><rect x="11" y="6" width="3" height="20" rx="1" fill="#c07aff" stroke="none" opacity=".4"/>'),
  twin: ICON('<circle cx="11" cy="9" r="4" stroke="#fff"/><path d="M4 27c0-6 3-9 7-9s7 3 7 9" stroke="#fff"/><circle cx="21" cy="9" r="4" stroke="#8fb6ff" stroke-dasharray="2 2"/><path d="M14 27c0-6 3-9 7-9s7 3 7 9" stroke="#8fb6ff" stroke-dasharray="2 2"/>'),
  timefold: ICON('<path d="M20 4a12 12 0 1 0 8 18A10 10 0 0 1 20 4z" fill="#ffb800" stroke="#ffb800"/><circle cx="24" cy="8" r="1.4" fill="#fff" stroke="none"/>'),
  ward: ICON('<circle cx="16" cy="16" r="12" stroke="#ffe08a" stroke-dasharray="4 3"/><text x="16" y="21" text-anchor="middle" font-size="13" fill="#ffe08a" stroke="none">ॐ</text>'),
  dash: ICON('<path d="M3 16h20" stroke="#67f5d8"/><path d="M19 9l8 7-8 7" stroke="#67f5d8"/><path d="M4 10h7M4 22h7" stroke="#67f5d8" opacity=".5"/>'),
  fold: ICON('<path d="M5 6h11v20H5z" stroke="#f5c451"/><path d="M16 6l11 4v20l-11-4" stroke="#f5c451" opacity=".6"/><circle cx="10" cy="12" r="2" fill="#f5c451" stroke="none"/><circle cx="22" cy="22" r="2" fill="#f5c451" stroke="none"/>'),
  farsight: ICON('<path d="M3 16c4-7 9-10 13-10s9 3 13 10c-4 7-9 10-13 10S7 23 3 16z" stroke="#8fb6ff"/><circle cx="16" cy="16" r="4.5" fill="#8fb6ff" stroke="none"/>'),
  rewind: ICON('<path d="M7 9a11 11 0 1 1-2 9" stroke="#ffb800"/><path d="M3 4v6h6" stroke="#ffb800"/><path d="M16 10v6l4 3" stroke="#ffb800"/>'),
  leap: ICON('<path d="M4 26 C10 2 22 2 28 26" stroke="#5fc4ff" stroke-dasharray="3 3"/><path d="M14 18l2-4 2 4" stroke="#5fc4ff"/>'),
  seeall: ICON('<circle cx="16" cy="16" r="12" stroke="#d9b3ff"/><circle cx="16" cy="16" r="5" stroke="#d9b3ff"/><circle cx="16" cy="16" r="1.6" fill="#d9b3ff" stroke="none"/><path d="M16 1v6M16 25v6M1 16h6M25 16h6" stroke="#d9b3ff"/>'),
  petalwind: ICON('<path d="M4 12c6-4 12 4 20 0M4 20c6-4 12 4 20 0" stroke="#ffa8cf"/><path d="M26 8c2 3 2 5 0 7-2-2-2-4 0-7z" fill="#ffa8cf" stroke="none"/>'),
  mauna: ICON('<path d="M8 16h16" stroke="#ffe08a"/><circle cx="16" cy="16" r="12" stroke="#ffe08a" opacity=".5"/>'),
  tummo: ICON('<path d="M16 4c5 6 7 10 7 14a7 7 0 0 1-14 0c0-3 2-5 3-7 1 3 2 4 4 4-1-4-1-7 0-11z" fill="#ff8a3a" stroke="#ffb15a"/>'),
  kamarupa: ICON('<circle cx="12" cy="18" r="7" fill="#4caf45" stroke="#7fe07a"/><circle cx="21" cy="15" r="6" fill="#4caf45" stroke="#7fe07a"/><path d="M16 26v4" stroke="#8a5a32"/>'),
  anurmi: ICON('<path d="M4 22l6-6 5 4 8-10 5 4" stroke="#10b981"/><circle cx="26" cy="8" r="3" fill="#10b981" stroke="none"/>'),
  bilocate: ICON('<circle cx="8" cy="10" r="3.5" stroke="#8fb6ff"/><circle cx="24" cy="10" r="3.5" stroke="#8fb6ff"/><path d="M8 18c4 6 12 6 16 0" stroke="#8fb6ff"/><path d="M22 16l2 2 2-3M10 16l-2 2-2-3" stroke="#8fb6ff"/>'),
  recall: ICON('<path d="M16 4a12 12 0 1 0 12 12" stroke="#ffb800"/><path d="M16 9a7 7 0 1 0 7 7" stroke="#ffb800" opacity=".7"/><circle cx="16" cy="16" r="2" fill="#ffb800" stroke="none"/>'),
  dive: ICON('<path d="M3 14h26" stroke="#c9a46a"/><path d="M16 4v18M11 17l5 5 5-5" stroke="#5fc4ff"/><path d="M5 20h22M7 26h18" stroke="#c9a46a" opacity=".6"/>'),
  rainbow: ICON('<path d="M4 24a12 12 0 0 1 24 0" stroke="#ff6a6a"/><path d="M8 24a8 8 0 0 1 16 0" stroke="#ffd23a"/><path d="M12 24a4 4 0 0 1 8 0" stroke="#5fc4ff"/>'),
  touch: ICON('<path d="M10 28V14a2 2 0 0 1 4 0v6-9a2 2 0 0 1 4 0v9-7a2 2 0 0 1 4 0v11c0 4-3 6-7 6h-1c-3 0-5-2-6-4l-3-5a2 2 0 0 1 3-2l2 2" stroke="#fff6e0"/>'),
  samadhi: ICON('<circle cx="16" cy="7" r="3" stroke="#fff6e0"/><path d="M6 26c3-2 6-3 10-3s7 1 10 3M10 22l6-9 6 9" stroke="#fff6e0"/>'),
  lightness: ICON('<path d="M3 20c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff"/><path d="M3 26c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff" opacity=".6"/><path d="M16 4c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#bfe8ff" stroke="#bfe8ff"/>'),
};
