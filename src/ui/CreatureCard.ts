import { getStageStory } from '../core/characters';
import { StageMetadata } from '../core/types';
import { emblemSvg } from './emblems';
import { CardPortrait } from './CardPortrait';
import { SenseDiagram, senseCaption } from './SenseDiagram';
import { WatcherVariant } from '../entities/CelestialWatcher';

const WATCHER_ART: WatcherVariant[] = ['narada', 'ananta', 'trivikrama', 'hanuman', 'krishna', 'brahma', 'shiva', 'mahavishnu'];

/**
 * The card shown before every stage: who you become (what it can and cannot sense) and the
 * divine Watcher looking down from one dimension higher, with Nārada's introduction.
 * Gameplay and the run timer are paused while it is open (see GameHUD.isModalOpen).
 */
export class CreatureCard {
  private root = document.getElementById('creature-card')!;
  private badgeEl = document.getElementById('cc-badge')!;
  private titleEl = document.getElementById('cc-title')!;
  private youEmblemEl = document.getElementById('cc-you-emblem')!;
  private youNameEl = document.getElementById('cc-you-name')!;
  private youSubEl = document.getElementById('cc-you-sub')!;
  private canEl = document.getElementById('cc-can')!;
  private cannotEl = document.getElementById('cc-cannot')!;
  private sensesEl = document.getElementById('cc-senses')!;
  private wEmblemEl = document.getElementById('cc-w-emblem')!;
  private wNameEl = document.getElementById('cc-w-name')!;
  private wEpithetEl = document.getElementById('cc-w-epithet')!;
  private wDimEl = document.getElementById('cc-w-dim')!;
  private wStoryEl = document.getElementById('cc-w-story')!;
  private qOrigEl = document.getElementById('cc-q-orig')!;
  private qIastEl = document.getElementById('cc-q-iast')!;
  private qTrEl = document.getElementById('cc-q-tr')!;
  private qSrcEl = document.getElementById('cc-q-src')!;
  private giftEl = document.getElementById('cc-w-gift')!;
  private naradaEl = document.getElementById('cc-narada')!;
  private naradaEmblemEl = document.getElementById('cc-narada-emblem')!;
  private youKidEl = document.getElementById('cc-you-kid')!;
  private wKidEl = document.getElementById('cc-w-kid')!;
  private senseCaptionEl = document.getElementById('cc-sense-caption')!;
  private moreEl = document.getElementById('cc-more') as HTMLDetailsElement;
  private jobEl = document.getElementById('cc-job')!;
  private lastJob = '';
  private portrait = new CardPortrait(document.getElementById('cc-portrait') as HTMLCanvasElement);
  private senseDiagram = new SenseDiagram(document.getElementById('cc-sense') as HTMLCanvasElement);

  constructor(onBegin: () => void) {
    document.getElementById('btn-cc-begin')?.addEventListener('click', onBegin);
    this.naradaEmblemEl.innerHTML = emblemSvg('veena', 30);
  }

  /**
   * @param previousBreakoutLine Nārada's line for the breakout you just made, when arriving
   *   from the stage below (it would otherwise flash by during the transition).
   */
  show(meta: StageMetadata, previousBreakoutLine?: string): void {
    const story = getStageStory(meta.index);
    const { creature, watcher, narada } = story;

    this.root.style.setProperty('--card-accent', meta.accentHex);
    this.badgeEl.textContent = `ENTERING ${meta.dimTag}`;
    this.titleEl.textContent = meta.title;

    this.youEmblemEl.innerHTML = emblemSvg(creature.emblem, 40);
    this.youKidEl.textContent = creature.kidLine;
    this.wKidEl.textContent = watcher.kidLine;
    this.senseCaptionEl.textContent = senseCaption(meta.index);
    this.moreEl.open = false;
    this.youNameEl.textContent = creature.name;
    this.youSubEl.textContent = creature.subtitle;
    this.fillList(this.canEl, creature.can);
    this.fillList(this.cannotEl, creature.cannot);
    this.sensesEl.textContent = creature.senses;

    this.wEmblemEl.innerHTML = emblemSvg(watcher.emblem, 40);
    this.wNameEl.textContent = watcher.name;
    this.wEpithetEl.textContent = watcher.epithet;
    this.wDimEl.textContent = watcher.dimension;
    this.wStoryEl.replaceChildren(
      ...watcher.story.map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      })
    );
    this.qOrigEl.textContent = watcher.quote.original;
    this.qIastEl.textContent = watcher.quote.transliteration;
    this.qTrEl.textContent = `“${watcher.quote.translation}”`;
    this.qSrcEl.textContent = `— ${watcher.quote.source}`;
    this.giftEl.textContent = watcher.gift;

    this.naradaEl.textContent = previousBreakoutLine
      ? `“${previousBreakoutLine}” … “${narada.intro}”`
      : `“${narada.intro}”`;

    this.root.classList.remove('hidden');
    this.root.scrollTop = 0;
    // Start the live pictures after the card is laid out (canvases need their size)
    requestAnimationFrame(() => {
      this.senseDiagram.show(meta.index);
      this.portrait.show(WATCHER_ART[meta.index] ?? 'narada');
    });
  }

  close(): void {
    this.root.classList.add('hidden');
    this.senseDiagram.stop();
    this.portrait.stop();
  }

  /** Co-op: "your job in this world" (null hides it). */
  setJob(html: string | null): void {
    if ((html ?? '') === this.lastJob) return;
    this.lastJob = html ?? '';
    this.jobEl.classList.toggle('hidden', !html);
    this.jobEl.innerHTML = html ?? '';
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  private fillList(el: HTMLElement, items: string[]): void {
    el.replaceChildren(
      ...items.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      })
    );
  }
}
