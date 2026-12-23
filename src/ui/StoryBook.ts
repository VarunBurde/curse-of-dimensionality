import { InputState, PowerId, STAGE_CATALOG } from '../core/types';
import { getStageStory } from '../core/characters';
import { DIMENSIONS, dimensionInfo } from '../core/DimensionGuide';
import { POWERS } from '../core/Powers';
import { emblemSvg } from './emblems';
import { NarrationEntry } from './NarrationBar';
import { goalFor, youAre } from '../core/Goals';
import { stageMeta } from '../core/StageMeta';
import { STAGE_SIDDHIS, STAGE_SIDDHI_COUNT, StageSiddhiStore } from '../core/StageSiddhis';
import { getBrowserStorage } from '../core/ProgressStore';
import { SenseDiagram, senseCaption } from './SenseDiagram';
import { KAKUDMI_LINES, RHYTHM_WORDS, TARA_SOURCES, TIME_SCIENCE, loopRevealed, taraAt, taraChoice, taraExtraYears } from '../core/TaraStory';
import { drawTaraScene } from './TaraArt';
import { ShadowChain } from './ShadowChain';

type Tab = 'world' | 'ladder' | 'you' | 'watcher' | 'tara' | 'story' | 'shadows';

const TABS: [Tab, string][] = [
  ['world', 'THIS DIMENSION'],
  ['ladder', 'ALL 12 DIMENSIONS'],
  ['you', 'YOU & YOUR POWERS'],
  ['watcher', 'THE WATCHER'],
  ['tara', 'TĀRĀ'],
  ['story', 'THE STORY SO FAR'],
  ['shadows', 'YOUR SHADOWS'],
];

export interface StoryBookSource {
  stage: () => number;
  lock: () => number;
  powers: () => PowerId[];
  log: () => readonly NarrationEntry[];
}

/**
 * The Story Book (B): everything the opening card said, and more, whenever you want it.
 * What this dimension is (with everyday examples and the real science), the whole ladder of
 * twelve dimensions, who you are and every power you hold, the Watcher's story, and everything
 * Nārada has said so far.
 */
export class StoryBook {
  private root: HTMLElement;
  private body: HTMLElement;
  private tabsEl: HTMLElement;
  private tab: Tab = 'world';
  private chain: ShadowChain | null = null;
  private diagram: SenseDiagram | null = null;

  constructor(private src: StoryBookSource) {
    this.root = document.createElement('div');
    this.root.id = 'story-book';
    this.root.className = 'overlay hidden';
    this.root.innerHTML = `
      <div class="book-card">
        <div class="book-head">
          <div><div class="dimension-badge">THE STORY BOOK</div><h2 class="book-title"></h2></div>
          <button class="hud-btn book-close">B / ESC · CLOSE</button>
        </div>
        <div class="book-tabs"></div>
        <div class="book-body"></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.body = this.root.querySelector('.book-body')!;
    this.tabsEl = this.root.querySelector('.book-tabs')!;
    this.root.querySelector('.book-close')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    for (const [id, label] of TABS) {
      const b = document.createElement('button');
      b.className = 'book-tab';
      b.dataset.tab = id;
      b.textContent = label;
      b.addEventListener('click', () => {
        this.tab = id;
        this.render();
      });
      this.tabsEl.appendChild(b);
    }
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  open(tab?: Tab): void {
    if (tab) this.tab = tab;
    this.render();
    this.root.classList.remove('hidden');
  }

  close(): void {
    this.root.classList.add('hidden');
    this.chain = null;
    this.diagram?.stop();
    this.diagram = null;
  }

  toggle(): void {
    if (this.isOpen()) this.close();
    else this.open();
  }

  updateShadow(time: number, dt: number, input: InputState, calm: boolean): void {
    this.chain?.render(time, dt, input, calm);
  }

  /** Number keys 1–7 switch tabs. Arrows turn the figure on the shadows page. */
  handleKeys(justPressed: Set<string>): void {
    TABS.forEach(([id], i) => {
      if (justPressed.has(`Digit${i + 1}`)) {
        this.tab = id;
        this.render();
      }
    });
    if (!this.chain && (justPressed.has('ArrowRight') || justPressed.has('ArrowLeft'))) {
      const i = TABS.findIndex(([id]) => id === this.tab);
      const step = justPressed.has('ArrowRight') ? 1 : -1;
      this.tab = TABS[(i + step + TABS.length) % TABS.length][0];
      this.render();
    }
  }

  private render(): void {
    const stage = this.src.stage();
    const meta = stageMeta(stage);
    this.root.style.setProperty('--card-accent', meta.accentHex);
    (this.root.querySelector('.book-title') as HTMLElement).textContent = `${meta.dimTag} · ${meta.title}`;
    this.tabsEl.querySelectorAll('.book-tab').forEach((el) => {
      const on = (el as HTMLElement).dataset.tab === this.tab;
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', String(on));
    });
    this.diagram?.stop();
    this.diagram = null;
    this.body.replaceChildren(this.renderTab(stage));
    const chain = this.body.querySelector<HTMLCanvasElement>('.book-shadow canvas');
    this.chain = chain ? new ShadowChain(chain) : null;
    // The little moving picture of this dimension (the same one as on the opening card)
    const cv = this.body.querySelector('canvas.book-diagram') as HTMLCanvasElement | null;
    if (cv) {
      this.diagram = new SenseDiagram(cv);
      requestAnimationFrame(() => this.diagram?.show(stage));
    }
    // Tārā's picture
    const tc = this.body.querySelector('canvas.book-tara') as HTMLCanvasElement | null;
    const tm = stage >= 3 ? (taraAt(stage) ?? taraAt(11)) : null;
    if (tc && tm) drawTaraScene(tc.getContext('2d')!, tc.width, tc.height, tm, { withAjita: stage === 3, t: 1 });
    if (this.tab === 'story') this.body.scrollTop = this.body.scrollHeight;
    else this.body.scrollTop = 0;
  }

  /** This dimension's ten siddhis, earned as you play its stages (✓ the ones you hold). */
  private siddhiList(stage: number): string {
    const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
    const store = new StageSiddhiStore(getBrowserStorage());
    const list = STAGE_SIDDHIS[stage] ?? [];
    return `<div class="book-sub">${esc(STAGE_CATALOG[stage].dimTag)} SIDDHIS (${store.countIn(stage)}/${list.length} · ${store.count()}/${STAGE_SIDDHI_COUNT} IN ALL)</div>
      <ol class="book-siddhis">${list
        .map((s, i) => `<li>${store.has(stage, i) ? '✓' : '·'} <b>${esc(s.name)}</b>: ${esc(s.gloss)} <small>(${esc(s.source)})</small></li>`)
        .join('')}</ol>`;
  }

  private renderTab(stage: number): HTMLElement {
    const el = document.createElement('div');
    el.className = `book-page book-${this.tab}`;
    const info = dimensionInfo(stage);
    const meta = stageMeta(stage);
    const story = getStageStory(stage);
    const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

    if (this.tab === 'shadows') {
      el.innerHTML = `
        <figure class="book-shadow">
          <canvas width="540" height="536" aria-label="Ajita’s body casts a flat shadow. Its width becomes a line. The whole line projects to a single point."></canvas>
          <figcaption>Drag or hold ← → to turn Ajita</figcaption>
        </figure>
        <div>
          <div class="book-name gold">One being, many shadows</div>
          <p>Ajita wakes as a spark to the sound of his sister’s bell. To find his way home, he must become the creature casting his shadow, again and again.</p>
          <p>Turn Ajita sideways. The gold shadow gets narrower. Its width becomes the purple line. The whole line falls on a single spark.</p>
          <div class="book-sub">AJITA IN ${meta.dimTag}</div>
          <p class="book-human">${esc(info.projection)}</p>
          <div class="book-sub">A SHADOW OR A SLICE?</div>
          <p>A shadow is a <b>projection</b>. Light from the whole body lands on the page, even when the body floats above it.</p>
          <p>A <b>slice</b> shows only the part touching the page. Lift a ball clear of the page and its slice vanishes. Its shadow stays.</p>
          <p class="book-science">From 5D on, Ajita’s journey uses this idea to imagine time, choices and other worlds.</p>
        </div>`;
    } else if (this.tab === 'world') {
      const goal = goalFor(stage, this.src.lock());
      el.innerHTML = `
        <div class="book-hero">
          <div class="book-dim">${meta.dimTag}</div>
          <div><div class="book-name">${esc(info.name)}</div><div class="book-adds">ADDS · ${esc(info.adds)}</div></div>
        </div>
        <div class="book-intro">
          <figure class="book-figure"><canvas class="book-diagram"></canvas><figcaption>${esc(senseCaption(stage))}</figcaption></figure>
          <p class="book-what">${esc(info.what)}</p>
        </div>
        <div class="book-sub">FOR EXAMPLE</div>
        <ul class="book-examples">${info.examples.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${info.asHuman ? `<div class="book-sub">IF YOU, A HUMAN, HAD THIS POWER</div><p class="book-human">${esc(info.asHuman)}</p>` : ''}
        <div class="book-sub">WHAT SCIENTISTS SAY</div>
        <p class="book-science">${esc(info.science)}</p>
        <div class="book-try"><span class="book-try-tag">TRY IT YOURSELF</span> ${esc(info.tryIt)}</div>
        ${goal ? `<div class="book-goal"><span class="goal-label">RIGHT NOW</span> ${esc(goal.goal)} <div class="book-goal-how">${esc(goal.how)}</div></div>` : ''}`;
    } else if (this.tab === 'ladder') {
      el.innerHTML = `<p class="book-what">Every dimension adds one new direction you can move along. Here is the whole ladder you are climbing, from a point with no size to the ocean of universes, and back.</p>
        <ol class="book-ladder">${DIMENSIONS.map((d, i) => {
          const m = STAGE_CATALOG[i];
          const cls = i === stage ? 'here' : i < stage ? 'done' : '';
          return `<li class="${cls}" style="--rung:${m.accentHex}"><span class="rung-dim">${m.dimTag}</span>
            <span class="rung-body"><b>${esc(d.name)}</b> · adds ${esc(d.adds)}<br><small>${esc(m.title)}${i === stage ? ' · YOU ARE HERE' : ''}</small></span></li>`;
        }).join('')}</ol>`;
    } else if (this.tab === 'you') {
      const held = this.src.powers();
      el.innerHTML = `
        <div class="book-hero">
          <div class="book-emblem">${emblemSvg(story.creature.emblem, 54)}</div>
          <div><div class="book-name">${esc(story.creature.name)}</div><div class="book-adds">${esc(youAre(stage))}</div></div>
        </div>
        <p class="book-what">${esc(story.creature.kidLine)}</p>
        <div class="book-cols">
          <div><div class="book-sub book-can">CAN</div><ul>${story.creature.can.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
          <div><div class="book-sub book-cannot">CANNOT</div><ul>${story.creature.cannot.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        </div>
        <div class="book-sub">YOUR POWERS (${held.length})</div>
        ${
          held.length === 0
            ? '<p class="book-what">No powers yet. Each Watcher gives one as you climb.</p>'
            : held
                .map((id) => POWERS[id])
                .map(
                  (p) => `<div class="book-power"><div class="book-power-emblem">${emblemSvg(p.emblem, 40)}</div>
                  <div><div class="book-power-title">${esc(p.title)} <kbd>${esc(p.key)}</kbd></div>
                  <div class="book-power-what">${esc(p.what)}</div><div class="book-power-why">WHY IT WORKS · ${esc(p.why)}</div></div></div>`
                )
                .join('')
        }
        ${this.siddhiList(stage)}`;
    } else if (this.tab === 'watcher') {
      const w = story.watcher;
      el.innerHTML = `
        <div class="book-hero">
          <div class="book-emblem gold">${emblemSvg(w.emblem, 54)}</div>
          <div><div class="book-name gold">${esc(w.name)}</div><div class="book-adds">${esc(w.epithet)}</div></div>
        </div>
        <p class="book-what">${esc(w.kidLine)}</p>
        <div class="book-sub">WHERE THEY STAND</div><p>${esc(w.dimension)}</p>
        <div class="book-sub">THE STORY</div>${w.story.map((p) => `<p>${esc(p)}</p>`).join('')}
        <div class="book-sub">THEIR GIFT</div><p>${esc(w.gift)}</p>
        <blockquote class="cc-quote"><div class="cc-q-orig" lang="sa">${esc(w.quote.original)}</div>
          <div class="cc-q-iast">${esc(w.quote.transliteration)}</div><div class="cc-q-tr">“${esc(w.quote.translation)}”</div>
          <cite class="cc-q-src">— ${esc(w.quote.source)}</cite></blockquote>
        <div class="codex-sources">Sources: ${esc(w.sources.join('; '))}</div>`;
    } else if (this.tab === 'tara') {
      if (stage < 3) {
        el.innerHTML = `<p class="book-what">Someone is waiting for you in 3D, the world of people. Keep climbing…</p>`;
      } else {
        const now = taraAt(stage);
        const life: string[] = [];
        for (let s = 3; s <= Math.min(11, stage); s++) {
          const m = taraAt(s);
          if (m) life.push(`<li><b>${esc(STAGE_CATALOG[s].dimTag)}</b> · ${esc(m.line)}</li>`);
        }
        const choice = taraChoice();
        el.innerHTML = `
          <div class="book-hero">
            <div class="book-dim" style="font-size:22px">🔔</div>
            <div><div class="book-name">TĀRĀ, YOUR LITTLE SISTER</div><div class="book-adds">${esc(now ? now.line : '')}</div></div>
          </div>
          <figure class="book-figure book-tara-figure"><canvas class="book-tara" width="480" height="270"></canvas></figure>
          <p class="book-what">In 3D, Tārā taught you a clapping game, <b>${esc(RHYTHM_WORDS.toLowerCase())}</b>, and tied a little brass bell on your wrist. You promised to be back before the mango tree had fruit. But time runs differently up the ladder…</p>
          <div class="book-sub">HER LIFE, WHILE YOU CLIMB</div>
          <ul class="book-examples">${life.join('')}</ul>
          ${
            choice !== 'none'
              ? `<div class="book-sub">THE SLOW STAR</div><p>${
                  choice === 'slow'
                    ? `You waited by the heavy star: a few seconds for you, ${taraExtraYears()} years outside. Tārā lived those ${taraExtraYears()} years without you.`
                    : `You took the long way round to meet the comet, and only ${taraExtraYears()} years went by for Tārā.`
                }</p>`
              : ''
          }
          ${
            loopRevealed()
              ? `<div class="book-sub">WHO SENT THE RHYTHM?</div><p>At 0D, the last rhythm the little spark answered was clap · clap-clap · pause · clap. In 11D you found out who sent it: you did, with your own light, and you learned it from Tārā.</p>`
              : ''
          }
          <div class="book-sub">THE STORY OF KAKUDMI</div>
          ${KAKUDMI_LINES.map((l) => `<p>${esc(l)}</p>`).join('')}
          <div class="book-sub">WHAT SCIENTISTS SAY</div>
          ${TIME_SCIENCE.map((l) => `<p class="book-science">${esc(l)}</p>`).join('')}
          <div class="codex-sources">Sources: ${esc(TARA_SOURCES)}</div>`;
      }
    } else {
      // Each line once: older saves hold the title's scene over and over.
      const seen = new Set<string>(),
        log = this.src.log().filter((e) => !seen.has(e.stage + e.text) && seen.add(e.stage + e.text));
      if (log.length === 0) {
        el.innerHTML = '<p class="book-what">Nothing yet. Nārada will start talking soon. He always does.</p>';
      } else {
        let html = '';
        let last = '';
        for (const e of log) {
          if (e.dimTag !== last) {
            last = e.dimTag;
            html += `<div class="book-log-dim">${esc(e.dimTag)} · ${esc(STAGE_CATALOG[e.stage]?.title ?? '')}</div>`;
          }
          html += `<p class="book-log-line">${esc(e.text)}</p>`;
        }
        el.innerHTML = html;
      }
    }
    return el;
  }
}
