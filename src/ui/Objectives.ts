import { chapterHeading, current, LEVELS, levelOf, type Objective } from '../core/Campaign';

/** The mission card: chapter, act and objectives, shown when a part of the chapter begins or the
 * chapter is complete, then tucked away so it never sits over play. */
export class Objectives {
  private root = document.body.appendChild(document.createElement('aside'));
  private timer = 0;

  constructor() {
    this.root.id = 'objectives';
    this.root.setAttribute('aria-live', 'polite');
  }

  /** `footer`, when given, is a line under the list (the puṇya a chapter earned, or the story so far). */
  show(stage: number, list: Objective[], seconds = 6, footer = ''): void {
    const { chapter, act } = chapterHeading(stage);
    const now = current(list);
    const head = document.createElement('header');
    head.innerHTML = `<small></small><b></b><em></em>`;
    head.children[0].textContent = now ? `Level ${levelOf(stage, now.part).n} of ${LEVELS.length}` : 'Chapter complete';
    head.children[1].textContent = chapter;
    head.children[2].textContent = act;
    const ol = document.createElement('ol');
    for (const o of list) {
      const li = document.createElement('li');
      li.textContent = o.label;
      li.className = o.done ? 'done' : o === now ? 'now' : '';
      ol.append(li);
    }
    this.root.replaceChildren(head, ol);
    if (footer) {
      const p = document.createElement('p');
      p.className = 'objectives-foot';
      p.textContent = footer;
      this.root.append(p);
    }
    this.root.classList.toggle('complete', !now);
    this.root.classList.remove('on');
    void this.root.offsetWidth;
    this.root.classList.add('on');
    clearTimeout(this.timer);
    // While a story scene plays the card waits (its CSS hides it), and its time to be read starts after.
    const away = () => {
      if (document.querySelector('.talking')) {
        waited = true;
        this.timer = window.setTimeout(away, 500);
      } else if (waited) {
        waited = false;
        this.timer = window.setTimeout(away, seconds * 1000);
      } else this.root.classList.remove('on');
    };
    let waited = false;
    this.timer = window.setTimeout(away, seconds * 1000);
  }

  hide(): void {
    clearTimeout(this.timer);
    this.root.classList.remove('on');
  }
}
