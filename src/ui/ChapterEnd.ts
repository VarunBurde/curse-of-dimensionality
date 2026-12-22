import { chapterHeading, LEVELS } from '../core/Campaign';
import { actOf, CHAPTERS } from '../core/Chapters';
import { TALES } from '../core/story/Tale';
import { results } from './Cutscene';

/** The end of a chapter, full screen: what was done, what is kept, and where the road goes next. */
export class ChapterEnd {
  private root = document.createElement('div');

  constructor(onSadhana: () => void) {
    this.root.id = 'chapter-end';
    this.root.className = 'overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'end-name');
    this.root.innerHTML = `
      <div class="chapter-end">
        <div class="overline">Chapter complete</div>
        <h2 id="end-name"></h2>
        <div id="end-results"></div>
        <p id="end-next"></p>
        <div class="map-actions">
          <button id="end-go" class="gold-action">Continue <kbd>Space</kbd></button>
          <button id="end-sadhana" class="text-action"></button>
        </div>
      </div>`;
    document.getElementById('app')!.append(this.root);
    this.part('end-go').onclick = () => this.close();
    this.part('end-sadhana').onclick = onSadhana;
  }

  private part(id: string): HTMLElement {
    return this.root.querySelector<HTMLElement>('#' + id)!;
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** `rank`: the letter this chapter's climb has earned. `punya`: merit waiting to be spent. */
  show(stage: number, rank: string, punya: number): void {
    const last = LEVELS.filter((l) => l.stage === stage).pop()!.n;
    this.root.dataset.act = String(actOf(stage));
    this.part('end-name').textContent = CHAPTERS[stage].name;
    this.part('end-results').replaceChildren(
      results(rank, rank ? 'the climb' : '', [
        ['Power kept', TALES[stage].power],
        ['Learned from', TALES[stage].teacher],
        ['Levels', `${last} of ${LEVELS.length}`],
      ])
    );
    this.part('end-next').textContent = `Next · ${chapterHeading(stage + 1).chapter}`;
    this.part('end-sadhana').textContent = `✦ ${punya} puṇya · Sādhana`;
    this.part('end-sadhana').classList.toggle('hidden', punya <= 0);
    this.root.classList.remove('hidden');
    this.part('end-go').focus({ preventScroll: true });
  }

  close(): void {
    this.root.classList.add('hidden');
  }
}
