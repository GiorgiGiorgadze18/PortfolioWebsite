// Offer blocks on the Tsero and MeeTab cards: language switch (EN / ქარ), "Try a demo" and the
// inquiry panel. The panel code and its data load on first use only.
const compact = matchMedia('(max-width: 1024px), (pointer: coarse)');
const KEY = 'portfolio-offer-lang';
let panel;

export function offerLang() {
  try { return localStorage.getItem(KEY) === 'ka' ? 'ka' : 'en'; } catch { return 'en'; }
}

/** Show every offer block (and the open panel) in one language. */
function applyLang(lang, store = true) {
  if (store) try { localStorage.setItem(KEY, lang); } catch {}
  for (const block of document.querySelectorAll('.offer')) {
    block.lang = lang;
    for (const node of block.querySelectorAll('[data-en]')) node.textContent = node.dataset[lang] || node.dataset.en;
    for (const button of block.querySelectorAll('[data-offer-lang]')) button.setAttribute('aria-pressed', String(button.dataset.offerLang === lang));
  }
  document.dispatchEvent(new CustomEvent('offer:lang', {detail: lang}));
}

function load() {
  panel ??= import('./offer-panel.mjs?v=20261210-offers3');
  return panel;
}

async function open(slug, opener, mode) {
  try {
    (await load()).openOffer(slug, opener, mode, offerLang());
  } catch {
    // The panel could not load: fall back to the Contact page so the visitor can still get in touch.
    location.assign('contact.html');
  }
}

document.addEventListener('click', event => {
  const lang = event.target.closest('[data-offer-lang]');
  if (lang) { applyLang(lang.dataset.offerLang); return; }
  const demo = event.target.closest('[data-offer-demo]');
  if (demo) {
    // On a computer "Try a demo" opens the interactive demo already on this site. Phones and tablets
    // get the panel with a note instead, so a fresh mobile visit never loads a live app.
    if (!compact.matches) return;
    event.preventDefault();
    open(demo.dataset.offerDemo, demo, 'demo');
    return;
  }
  const trigger = event.target.closest('[data-offer-open]');
  if (trigger) {
    event.preventDefault();
    open(trigger.dataset.offerOpen, trigger, 'offer');
  }
});

// Fetch the panel when a pointer first rests on an offer, so it opens instantly.
function prefetch(event) {
  if (event.pointerType !== 'mouse' || !event.target.closest?.('.offer, [data-offer-open]')) return;
  document.removeEventListener('pointerover', prefetch);
  load().catch(() => {});
}
document.addEventListener('pointerover', prefetch, {passive: true});

if (offerLang() === 'ka') applyLang('ka', false);
export {applyLang};
