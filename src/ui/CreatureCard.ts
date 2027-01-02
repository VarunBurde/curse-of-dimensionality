import { actOf, chapterLabel, CHAPTERS } from '../core/Chapters';
import { getStageStory } from '../core/characters';
import { dimensionInfo } from '../core/DimensionGuide';
import { STAGE_CATALOG, StageMetadata } from '../core/types';
import { POWERS } from '../core/Powers';
import { StageForm, formFor } from '../core/Form';
import { beingForm } from '../core/BeingForms';
import { BEING_PITCH, humanForm } from '../core/HumanForms';
import { taraAt } from '../core/TaraStory';
import { drawTaraScene } from './TaraArt';
import { emblemSvg } from './emblems';
import { CardPortrait } from './CardPortrait';
import { SenseDiagram, senseCaption } from './SenseDiagram';
import { WatcherVariant } from '../entities/CelestialWatcher';

/** The live portrait per stage (null: no painted form, e.g. Gaṅgā in 7D; her symbol is shown instead). */
const WATCHER_ART: (WatcherVariant | null)[] = [
  'narada', 'ananta', 'trivikrama', 'hanuman', 'krishna', 'brahma',
  'brahma', null, 'shiva', 'shiva', 'mahavishnu', 'mahavishnu',
];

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
  private whatEl = document.getElementById('cc-what')!;
  private lastJob = '';
  private portraitCanvas = document.getElementById('cc-portrait') as HTMLCanvasElement;
  private portrait = new CardPortrait(this.portraitCanvas);
  /** For Watchers with no painted form: their symbol, large. */
  private portraitEmblem: HTMLElement = (() => {
    const el = document.createElement('div');
    el.className = 'cc-portrait-emblem hidden';
    this.portraitCanvas.parentElement?.appendChild(el);
    return el;
  })();
  private senseDiagram = new SenseDiagram(document.getElementById('cc-sense') as HTMLCanvasElement);

  /** 5D–11D: play as a human, or as a being of that dimension. */
  private formsEl: HTMLElement = (() => {
    const el = document.createElement('div');
    el.className = 'cc-forms hidden';
    const you = document.getElementById('cc-choices');
    you?.insertBefore(el, you.firstChild);
    return el;
  })();

  constructor(
    onBegin: () => void,
    private onForm: (form: StageForm) => void,
    private onShadows: () => void,
    private onTrials: () => void
  ) {
    document.getElementById('btn-cc-begin')?.addEventListener('click', onBegin);
    document.getElementById('cc-lore')!.onclick = () => this.setDetails(true);
    document.getElementById('cc-back')!.onclick = () => this.setDetails(false);
    this.naradaEmblemEl.innerHTML = emblemSvg('veena', 30);
  }

  /** Tārā's Window: home, and how she is, while you are in this world (from 3D up). */
  private showTara(stage: number): void {
    const box = document.getElementById('cc-tara');
    const m = taraAt(stage);
    box?.classList.toggle('hidden', !m);
    if (!box || !m) return;
    document.getElementById('cc-tara-label')!.textContent = stage === 3 ? 'SOMEONE IS WAITING FOR YOU' : 'MEANWHILE, BACK HOME';
    document.getElementById('cc-tara-line')!.textContent = m.line;
    const cv = document.getElementById('cc-tara-canvas') as HTMLCanvasElement;
    drawTaraScene(cv.getContext('2d')!, cv.width, cv.height, m, { withAjita: stage === 3, t: 1 });
  }

  /**
   * The form switch at the top of "YOU BECOME". `stage` −1 hides it (no being form there).
   * `canChoose` false: a co-op guest (the host chooses for the team).
   */
  setForms(stage: number, current: StageForm, canChoose: boolean, hostName: string): void {
    const show = stage >= 0 && (!!beingForm(stage) || !!humanForm(stage));
    this.formsEl.classList.toggle('hidden', !show);
    if (!show) return;
    const dim = STAGE_CATALOG[stage].dimTag;
    const pitch =
      current === 'being'
        ? beingForm(stage)?.pitch ?? BEING_PITCH[stage] ?? ''
        : humanForm(stage)?.pitch ?? `Walk the world at human size, with ${dim}’s power in your hands.`;
    this.formsEl.innerHTML = `
      <div class="cc-forms-label">HOW DO YOU WANT TO PLAY ${dim}? <span>(1 / 2)</span></div>
      <div class="cc-forms-row">
        <button class="cc-form${current === 'human' ? ' on' : ''}" data-form="human" aria-pressed="${current === 'human'}" ${canChoose ? '' : 'disabled'}>Human</button>
        <button class="cc-form${current === 'being' ? ' on' : ''}" data-form="being" aria-pressed="${current === 'being'}" ${canChoose ? '' : 'disabled'}>${dim} being</button>
      </div>
      <div class="cc-forms-pitch"></div>`;
    // (Plain text: the host's name comes from another player)
    const pitchEl = this.formsEl.querySelector('.cc-forms-pitch')!;
    pitchEl.textContent = `${pitch} `;
    if (!canChoose) {
      const em = document.createElement('em');
      em.textContent = `${hostName} chooses for the team.`;
      pitchEl.appendChild(em);
    }
    this.formsEl.querySelectorAll<HTMLButtonElement>('.cc-form').forEach((btn) =>
      btn.addEventListener('click', () => this.onForm(btn.dataset.form as StageForm))
    );
  }

  /**
   * @param previousBreakoutLine Nārada's line for the breakout you just made, when arriving
   *   from the stage below (it would otherwise flash by during the transition).
   */
  show(meta: StageMetadata, previousBreakoutLine?: string): void {
    const story = getStageStory(meta.index);
    const { creature, watcher, narada } = story;

    this.root.dataset.stage = String(meta.index);
    this.root.dataset.act = String(actOf(meta.index));
    document.getElementById('cc-name')!.textContent = CHAPTERS[meta.index].name;
    document.getElementById('cc-hook')!.textContent = CHAPTERS[meta.index].hook;
    document.getElementById('cc-act')!.textContent = chapterLabel(meta.index);
    const firstPower = formFor(meta.index) === 'human' && meta.index > 5 // (5D's own directions come first; its gift comes later)
      ? Object.values(POWERS).find((entry) => entry.stage === meta.index)
      : undefined;
    document.getElementById('cc-mission')!.textContent = firstPower
      ? `${firstPower.key}   ·   ${firstPower.chip}`
      : meta.index === 5 && formFor(5) === 'human' ? 'Q / E   ·   ALONG W        Z / C   ·   ALONG V'
      : meta.index === 3 ? creature.kidLine : '';
    this.root.style.setProperty('--card-accent', meta.accentHex);
    this.badgeEl.textContent = `ENTERING ${meta.dimTag}`;
    this.titleEl.textContent = meta.title;

    const info = dimensionInfo(meta.index);
    this.whatEl.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'cc-what-head';
    head.textContent = `WHAT IS ${meta.dimTag}? · ADDS ${info.adds.toUpperCase()}`;
    const what = document.createElement('p');
    what.textContent = info.what;
    const eg = document.createElement('p');
    eg.className = 'cc-what-eg';
    eg.textContent = info.projection;
    const more = document.createElement('button');
    more.className = 'cc-what-more';
    more.textContent = 'Turn Ajita and explore your shadows ↗';
    more.addEventListener('click', this.onShadows);
    const trials = document.createElement('button');
    trials.className = 'cc-trial-link';
    trials.textContent = `✦ Play the three ${meta.dimTag} shadow trials`;
    trials.addEventListener('click', this.onTrials);
    this.whatEl.append(head, what, eg, more, trials);
    this.showTara(meta.index);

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
    this.setDetails(false);
    // (the card, not its button: Space and Enter stay the game's own keys)
    const card = this.root.querySelector<HTMLElement>('.creature-card')!;
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
  }

  detailsOpen(): boolean {
    return this.root.classList.contains('in-lore');
  }

  setDetails(show: boolean): void {
    this.root.classList.toggle('in-lore', show);
    this.root.querySelector('.chapter-intro')!.classList.toggle('hidden', show);
    this.root.querySelector('.cc-details')!.classList.toggle('hidden', !show);
    this.root.querySelector('.creature-card')!.scrollTop = 0;
    this.senseDiagram.stop();
    this.portrait.stop();
    if (!show) return;
    const stage = Number(this.root.dataset.stage);
    // Start the live pictures after the card is laid out (canvases need their size)
    requestAnimationFrame(() => {
      if (!this.isOpen() || !this.detailsOpen()) return;
      this.senseDiagram.show(stage);
      const art = WATCHER_ART[stage] ?? null;
      this.portraitCanvas.classList.toggle('hidden', !art);
      this.portraitEmblem.classList.toggle('hidden', !!art);
      if (art) this.portrait.show(art);
      else this.portraitEmblem.innerHTML = emblemSvg(getStageStory(stage).watcher.emblem, 150);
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
