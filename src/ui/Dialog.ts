/** Makes an overlay a real dialog: named, focus goes in when it opens, Tab stays in, and focus goes back when it closes. */
export function asDialog(root: HTMLElement, label: string): void {
  let from: Element | null = null,
    open = false;
  const stops = () => [...root.querySelectorAll<HTMLElement>('button,a[href],input,summary,[tabindex="0"]')].filter((e) => !(e as HTMLButtonElement).disabled && e.checkVisibility());
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  if (!root.hasAttribute('aria-labelledby')) root.setAttribute('aria-label', label);
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const all = stops(),
      i = all.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey ? i > 0 : i >= 0 && i < all.length - 1) return;
    e.preventDefault();
    all[e.shiftKey ? all.length - 1 : 0]?.focus();
  });
  document.addEventListener('focusin', (e) => {
    if (!open && e.target instanceof Element && !root.contains(e.target)) from = e.target;
  });
  new MutationObserver(() => {
    const now = !root.classList.contains('hidden');
    if (now === open) return;
    open = now;
    if (now && !root.contains(document.activeElement)) stops()[0]?.focus({ preventScroll: true });
    // Back to a menu's button, never to one in play: there Space must jump, not press it.
    else if (!now && root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    if (!now && from instanceof HTMLElement && from.closest('.overlay:not(.hidden)')) from.focus({ preventScroll: true });
  }).observe(root, { attributeFilter: ['class'] });
}
