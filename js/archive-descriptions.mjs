// Project archive: the description and facts drop down on hover, and on click, tap or keyboard.
// Without this script the text stays visible (the collapsed state is only applied once it runs).
const cards = [...document.querySelectorAll('.archive-card')];
const hoverDevice = matchMedia('(hover: hover) and (pointer: fine)');
document.documentElement.classList.add('archive-js');

for (const card of cards) {
  const toggle = card.querySelector('.archive-desc-toggle');
  if (!toggle) continue;
  let pinned = false;
  let timer = 0;
  const set = open => {
    card.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || !hoverDevice.matches) return;
    clearTimeout(timer);
    timer = setTimeout(() => set(true), 90);
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(timer);
    if (!pinned) set(false);
  });
  toggle.addEventListener('click', () => {
    clearTimeout(timer);
    const open = card.classList.contains('is-open');
    if (open && !pinned) { pinned = true; return; } // opened by hover: a click keeps it open
    pinned = !open;
    set(!open);
  });
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !card.classList.contains('is-open')) return;
    pinned = false;
    set(false);
    toggle.focus({preventScroll: true});
  });
}
