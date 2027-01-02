import './style.css';
import './ascent.css';
import './unfold/unfold.css';
import { ROOM, newRoom } from './core/unfold/Heat';
import { getBrowserStorage } from './core/ProgressStore';
import { Records } from './core/unfold/Records';
import { rivalFrom, today, type Rival } from './core/unfold/Share';
import type { Unfold } from './unfold/Unfold';

/**
 * The first thing that loads, and it is small. Unfold comes before the big game: whoever opens a friend's challenge plays within a
 * moment, and the rest of the game arrives behind it.
 */
const $ = (id: string) => document.getElementById(id)!,
  title = $('title-screen');
/** A friend's link into the main game (a room, a time to beat, a treasure hunt), or a room or a save slot to go back to: that game is what was asked for. */
const wanted = /[?&](room|dare|trick|race|hunt)=/.test(location.search) || returning();
function returning(): boolean {
  try {
    return ['curse-of-dimensionality.hosted-room', 'ajita.autoplay'].some((k) => !!sessionStorage.getItem(k));
  } catch {
    return false;
  }
}
let game: Promise<unknown> | null = null,
  flight: Promise<Unfold> | null = null,
  rival: Rival | null = null,
  room = '';

const loadGame = () =>
  (game ??= import('./main').then(
    () => document.body.classList.remove('arriving'),
    (e) => {
      game = null; // (the line dropped: the next press tries again)
      document.body.classList.remove('arriving');
      throw e;
    }
  ));
const loadUnfold = () =>
  (flight ??= import('./unfold/Unfold').then(
    ({ Unfold }) => {
      const u = new Unfold((to) => void back(to));
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__UNFOLD__ = u;
      return u;
    },
    (e) => {
      flight = null;
      throw e;
    }
  ));

/** Under its name on the title: the question, and for whoever has flown, where they stand today. */
function standing(): void {
  const r = new Records(getBrowserStorage()),
    day = r.on(today());
  $('unfold-note').textContent = r.best.doors < 1 ? 'how many dimensions can you survive?' : day ? `today ${day.dim}D · ${day.score.toLocaleString('en')}` : `new walls today · best ${r.best.dim}D`;
}

async function play(against: Rival | null, room = ''): Promise<void> {
  const note = $('unfold-note');
  note.textContent = 'opening…';
  try {
    (await loadUnfold()).open(against, room);
    standing();
  } catch {
    note.textContent = 'could not be loaded. Check your connection and press again';
  }
}
async function back(to: 'title' | 'world'): Promise<void> {
  const ready = loadGame();
  standing();
  $('btn-unfold').focus({ preventScroll: true });
  if (to === 'title') return;
  await ready;
  $('btn-world').click();
}

/** A friend's link: who sent it, how far they came, and one button. */
function read(): void {
  const race = ROOM.exec(location.hash);
  if (race) {
    room = race[1];
    $('challenge').classList.remove('hidden');
    $('challenge-name').textContent = 'You are invited to a race.';
    $('challenge-far').textContent = 'From 0D to 11D, the same walls for everybody. The last one flying wins.';
    $('btn-race').textContent = 'Join the race';
    return;
  }
  const r = rivalFrom(location.hash);
  $('challenge').classList.toggle('hidden', !r);
  if (!r) return;
  rival = r;
  room = '';
  $('btn-race').textContent = 'Race their ghost';
  $('challenge-name').textContent = r.name;
  $('challenge-far').textContent = `reached ${r.dim}D in Unfold: ${r.path.length} walls, ${r.score.toLocaleString('en')} points. Same walls for you. Go further.`;
  // (read once: a reload or a bookmark is not the challenge again)
  history.replaceState(history.state, '', location.pathname + location.search);
}

$('btn-unfold').addEventListener('click', () => void play(null));
$('btn-race').addEventListener('click', () => void play(rival, room));
$('btn-race-room').addEventListener('click', () => ($('btn-coop-close').click(), void play(null, newRoom())));
addEventListener('hashchange', read);
read();
standing();

// What is pressed before the big game is here is pressed again when it is.
title.addEventListener(
  'click',
  (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b || !document.body.classList.contains('arriving') || b.id === 'btn-unfold' || b.id === 'btn-race') return;
    e.stopImmediatePropagation();
    b.classList.add('waiting');
    void loadGame().finally(() => (b.classList.remove('waiting'), document.body.classList.contains('unfolding') || b.click()));
  },
  true
);
// (keys too, until the game's own menu takes them over)
addEventListener('keydown', (e) => {
  if (!wanted && document.body.classList.contains('arriving') && !document.body.classList.contains('unfolding') && (e.code === 'Enter' || e.code === 'Space') && !(document.activeElement instanceof HTMLButtonElement)) {
    e.preventDefault();
    void play(rival, room);
  }
});

document.body.classList.add('arriving');
if (wanted) void loadGame().catch(() => {}).then(() => loadUnfold().catch(() => {}));
else
  void loadUnfold()
    .catch(() => {})
    .then(() => document.body.classList.contains('unfolding') || loadGame().catch(() => {}));

// What was pressed while this was still on its way (index.html kept it)
const { early } = window as unknown as { early?: EventListener & { button?: HTMLElement } };
if (early) removeEventListener('click', early, true);
if (early?.button) (early.button.classList.remove('waiting'), early.button.click());
