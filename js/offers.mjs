// Opens the "Available for your business" panel. The panel code and data load on first use only.
const compact = matchMedia('(max-width: 1024px), (pointer: coarse)');
let panel;

function load() {
  panel ??= import('./offer-panel.mjs?v=20261210-offers');
  return panel;
}

async function open(slug, opener, mode) {
  try {
    (await load()).openOffer(slug, opener, mode);
  } catch {
    // The panel could not load: fall back to the Contact page so the visitor can still get in touch.
    location.assign('contact.html');
  }
}

document.addEventListener('click', event => {
  const demo = event.target.closest('[data-offer-demo]');
  if (demo) {
    // On a computer the MeeTab link opens the live sample-data demo. Phones and tablets
    // (and Tsero) open the inquiry panel instead, so a fresh mobile visit never loads a live app.
    if (demo.tagName === 'A' && !compact.matches) return;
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
document.addEventListener('pointerover', event => {
  if (event.pointerType === 'mouse' && event.target.closest?.('.offer')) load().catch(() => {});
}, {once: true});
