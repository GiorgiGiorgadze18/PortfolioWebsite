import {OFFERS, OFFER_SETTINGS, isPlaceholder, priceText, deliveryText} from '../data/offers.mjs';

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const list = (items, cls = '') => `<ul class="offer-list ${cls}">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
const priceHtml = value => isPlaceholder(value) ? esc(priceText(value)) : `From <b>${esc(value)}</b>`;

let dialog;
let current = null; // {offer, opener, mode}

function close() { dialog?.close(); }

function ensureDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'offer-dialog';
  dialog.setAttribute('aria-labelledby', 'offer-title');
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  dialog.addEventListener('click', event => { if (event.target.closest('.offer-close')) close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('offer-open');
    current?.opener?.focus({preventScroll: true});
    current = null;
  });
  document.body.append(dialog);
  return dialog;
}

function footerEmail() {
  const configured = OFFER_SETTINGS.contactEmail;
  if (!isPlaceholder(configured)) return configured;
  return document.querySelector('footer a[href^="mailto:"]')?.getAttribute('href').replace('mailto:', '') || '';
}

function subjectFor(offer, mode, packageId) {
  if (mode === 'demo') return `Demo request: ${offer.name}`;
  const pack = offer.packages.find(item => item.id === packageId);
  return `Inquiry: ${offer.name}${pack ? ' — ' + pack.name : ''}`;
}

function render(offer, mode) {
  const demoNote = mode === 'demo' && offer.demo.kind === 'live'
    ? '<p class="offer-lead" style="margin-top:10px">The interactive demo runs on a computer. Send a request and I will arrange a walkthrough.</p>' : '';
  const first = offer.packages[0].id;
  return `
  <div class="offer-panel">
    <button type="button" class="offer-close" aria-label="Close">&times;</button>
    <header class="offer-head">
      <span class="offer__badge"><i aria-hidden="true"></i>${esc(offer.badge)}</span>
      <h2 id="offer-title">${esc(offer.name)}${mode === 'demo' ? ' · Request a demo' : ' · Available for your business'}</h2>
      <p class="offer-lead">${esc(offer.valueProp)}</p>
      ${demoNote}
      <ul class="offer-trust" aria-label="Facts about ${esc(offer.name)}">${offer.trust.map(fact => `<li>${esc(fact)}</li>`).join('')}</ul>
    </header>
    <div class="offer-body">
      <section class="offer-info" aria-label="What is offered">
        <h3>What you get</h3>${list(offer.whatYouGet)}
        <h3>Ideal for</h3>${list(offer.idealFor)}
        <div class="offer-cols">
          <div><h3>Included</h3>${list(offer.included)}</div>
          <div><h3>Not included</h3>${list(offer.notIncluded, 'is-no')}</div>
        </div>
        <p class="offer-delivery"><b>Delivery</b>${esc(deliveryText(offer.delivery))}</p>
      </section>
      <section class="offer-order" aria-label="${mode === 'demo' ? 'Request a demo' : 'Packages and inquiry'}">
        <form class="offer-form" action="${esc(OFFER_SETTINGS.inquiryEndpoint)}" method="POST">
          <fieldset class="offer-packages">
            <legend><h3>Choose a package</h3></legend>
            ${offer.packages.map(pack => `
            <label class="offer-pack">
              <input type="radio" name="package" value="${esc(pack.name)}" data-id="${esc(pack.id)}"${pack.id === first ? ' checked' : ''}>
              <span class="offer-pack__name">${esc(pack.name)}</span>
              <span class="offer-pack__price">${priceHtml(pack.from)}</span>
              ${list(pack.items)}
            </label>`).join('')}
          </fieldset>
          <h3 style="margin-bottom:0">${mode === 'demo' ? 'Request a demo' : 'Send an inquiry'}</h3>
          <label>Name<input name="name" autocomplete="name" required></label>
          <label>Email<input name="email" type="email" autocomplete="email" required></label>
          <label>Message<textarea name="message" required></textarea></label>
          <input type="hidden" name="project" value="${esc(offer.name)}">
          <input type="hidden" name="request" value="${mode === 'demo' ? 'Demo request' : 'Business inquiry'}">
          <input type="hidden" name="_subject" value="">
          <div class="offer-hp" aria-hidden="true"><label>Leave empty<input name="_gotcha" tabindex="-1" autocomplete="off"></label></div>
          <div class="offer-submit-row">
            <button type="submit" class="offer__btn offer__btn--primary">${mode === 'demo' ? 'Request demo' : 'Send inquiry'}</button>
            ${isPlaceholder(offer.fiverrUrl) ? '' : `<a class="offer-fiverr" href="${esc(offer.fiverrUrl)}" target="_blank" rel="noopener noreferrer">Or order on Fiverr</a>`}
          </div>
          <p class="offer-status" role="status" aria-live="polite"></p>
        </form>
      </section>
    </div>
  </div>`;
}

function wire(offer, mode) {
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('.offer-status');
  const subject = form.elements._subject;
  const message = form.elements.message;
  const selected = () => form.querySelector('input[name=package]:checked')?.dataset.id;
  const prefill = () => {
    const pack = offer.packages.find(item => item.id === selected());
    return mode === 'demo'
      ? `Hello, I would like a demo of ${offer.name}.`
      : `Hello, I am interested in ${offer.name}${pack ? ' (' + pack.name + ' package)' : ''}. `;
  };
  let prefilled = prefill();
  message.value = prefilled;
  subject.value = subjectFor(offer, mode, selected());
  form.addEventListener('change', event => {
    if (event.target.name !== 'package') return;
    subject.value = subjectFor(offer, mode, selected());
    if (message.value === prefilled) { prefilled = prefill(); message.value = prefilled; }
  });

  const setStatus = (state, html) => { status.dataset.state = state; status.innerHTML = html; };
  let sending = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    sending = true;
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    setStatus('pending', 'Sending…');
    try {
      const response = await fetch(form.action, {method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}});
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('not confirmed');
      const result = await response.json();
      if (result.ok === false || result.errors?.length) throw new Error('rejected');
      form.reset();
      setStatus('success', 'Thank you. Your message was sent.');
    } catch {
      const to = footerEmail();
      const body = `${message.value}\n\nName: ${form.elements.name.value}\nEmail: ${form.elements.email.value}`;
      const href = `mailto:${to}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body)}`;
      setStatus('error', `Sending could not be confirmed. ${to ? `<a href="${esc(href)}">Send it by email instead</a>.` : 'Please try again or use the Contact page.'}`);
    } finally {
      sending = false;
      submit.disabled = false;
    }
  });
}

export function openOffer(slug, opener, mode = 'offer') {
  const offer = OFFERS[slug];
  if (!offer) return;
  ensureDialog();
  current = {offer, opener, mode};
  dialog.dataset.mode = mode;
  dialog.style.setProperty('--offer-accent', offer.accent);
  dialog.innerHTML = render(offer, mode);
  wire(offer, mode);
  document.documentElement.classList.add('offer-open');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.offer-panel').scrollTop = 0;
  // Focus the heading's close button first; in demo mode go straight to the form.
  (mode === 'demo' ? dialog.querySelector('input[name=name]') : dialog.querySelector('.offer-close'))?.focus({preventScroll: true});
}
