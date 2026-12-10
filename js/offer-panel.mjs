import {OFFERS, OFFER_SETTINGS, tr} from '../data/offers.mjs?v=20261211-demozoom';

const UI = {
  en: {
    close: 'Close', language: 'Language', facts: 'Facts about', offered: 'What is offered',
    whatYouGet: 'What you get', idealFor: 'Ideal for', included: 'Included', notIncluded: 'Not included',
    goodToKnow: 'Good to know', delivery: 'Delivery', payment: 'Payment', price: 'Price',
    choose: 'Choose an option', send: 'Send an inquiry', sendBtn: 'Send inquiry', next: 'What happens next',
    ask: 'Ask about a demo', askBtn: 'Send', name: 'Name', email: 'Email', message: 'Message',
    demoNote: 'The interactive demo runs on a computer. Open this page on a desktop to try it, or send a question below.',
    hello: (name, pack) => `Hello, I am interested in ${name}${pack ? ' (' + pack + ')' : ''}. `,
    helloDemo: name => `Hello, I would like to know more about ${name}.`,
    sending: 'Sending…', sent: 'Thank you. Your message was sent. I will reply by email.',
    failed: 'Sending could not be confirmed.', byEmail: 'Send it by email instead', retry: 'Please try again or use the Contact page.',
  },
  ka: {
    close: 'დახურვა', language: 'ენა', facts: 'ფაქტები —', offered: 'რას გთავაზობთ',
    whatYouGet: 'რას მიიღებთ', idealFor: 'ვისთვისაა', included: 'შედის', notIncluded: 'არ შედის',
    goodToKnow: 'კარგია იცოდეთ', delivery: 'ვადა', payment: 'გადახდა', price: 'ფასი',
    choose: 'აირჩიეთ ვარიანტი', send: 'მოთხოვნის გაგზავნა', sendBtn: 'გაგზავნა', next: 'რა ხდება შემდეგ',
    ask: 'კითხვა დემოს შესახებ', askBtn: 'გაგზავნა', name: 'სახელი', email: 'ელფოსტა', message: 'შეტყობინება',
    demoNote: 'ინტერაქტიული დემო კომპიუტერზე მუშაობს. სცადეთ ეს გვერდი კომპიუტერიდან ან გამოგვიგზავნეთ კითხვა ქვემოთ.',
    hello: (name, pack) => `გამარჯობა, მაინტერესებს ${name}${pack ? ' (' + pack + ')' : ''}. `,
    helloDemo: name => `გამარჯობა, მსურს მეტი გავიგო ${name}-ის შესახებ.`,
    sending: 'იგზავნება…', sent: 'გმადლობთ. შეტყობინება გაიგზავნა — გიპასუხებთ ელფოსტით.',
    failed: 'გაგზავნა ვერ დადასტურდა.', byEmail: 'გაგზავნეთ ელფოსტით', retry: 'სცადეთ თავიდან ან გამოიყენეთ Contact გვერდი.',
  },
};

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const list = (items, lang, cls = '') => `<ul class="offer-list ${cls}">${items.map(item => `<li>${esc(tr(item, lang))}</li>`).join('')}</ul>`;

let dialog;
let current = null; // {offer, opener, mode, lang}

function close() { dialog?.close(); }

function ensureDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'offer-dialog';
  dialog.setAttribute('aria-labelledby', 'offer-title');
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('.offer-close')) close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('offer-open');
    current?.opener?.focus({preventScroll: true});
    current = null;
  });
  // The EN / ქარ buttons are handled by js/offers.mjs, which announces the change.
  document.addEventListener('offer:lang', event => {
    if (!current || !dialog.open || current.lang === event.detail) return;
    const values = Object.fromEntries(['name', 'email', 'message'].map(key => [key, dialog.querySelector(`[name=${key}]`)?.value || '']));
    const pack = dialog.querySelector('input[name=package]:checked')?.dataset.id;
    const prefilled = values.message === dialog.querySelector('form').dataset.prefill;
    current.lang = event.detail;
    show(prefilled ? {...values, message: null} : values, pack);
    dialog.querySelector(`[data-offer-lang="${current.lang}"]`)?.focus({preventScroll: true});
  });
  document.body.append(dialog);
  return dialog;
}

function subjectFor(offer, mode, packageId) {
  if (mode === 'demo') return `Demo question: ${offer.name}`;
  const pack = offer.packages.find(item => item.id === packageId);
  return `Inquiry: ${offer.name}${pack ? ' — ' + tr(pack.name, 'en') : ''}`;
}

function render(offer, mode, lang) {
  const ui = UI[lang];
  const demoNote = mode === 'demo' ? `<p class="offer-lead offer-demo-note">${esc(ui.demoNote)}</p>` : '';
  const steps = [...OFFER_SETTINGS.nextSteps, offer.lastStep];
  const packages = offer.packages.length ? `
          <fieldset class="offer-packages">
            <legend><h3>${esc(ui.choose)}</h3></legend>
            ${offer.packages.map((pack, index) => `
            <label class="offer-pack">
              <input type="radio" name="package" value="${esc(tr(pack.name, 'en'))}" data-id="${esc(pack.id)}"${index === 0 ? ' checked' : ''}>
              <span class="offer-pack__name">${esc(tr(pack.name, lang))}</span>
              <span class="offer-pack__price">${esc(tr(OFFER_SETTINGS.price, lang))}</span>
              ${list(pack.items, lang)}
            </label>`).join('')}
          </fieldset>` : '';
  return `
  <div class="offer-panel" lang="${lang}">
    <div class="offer-tools">
      <div class="offer__lang" role="group" aria-label="${esc(ui.language)}"><button type="button" data-offer-lang="en" aria-pressed="${lang === 'en'}">EN</button><button type="button" data-offer-lang="ka" aria-pressed="${lang === 'ka'}" lang="ka" aria-label="ქართული">ქარ</button></div>
      <button type="button" class="offer-close" aria-label="${esc(ui.close)}">&times;</button>
    </div>
    <header class="offer-head">
      <span class="offer__badge"><i aria-hidden="true"></i>${esc(tr(offer.badge, lang))}</span>
      <h2 id="offer-title">${esc(offer.name)} · ${esc(tr(offer.title, lang))}</h2>
      <p class="offer-lead">${esc(tr(offer.valueProp, lang))}</p>
      ${demoNote}
      <ul class="offer-trust" aria-label="${esc(ui.facts)} ${esc(offer.name)}">${offer.trust.map(fact => `<li>${esc(tr(fact, lang))}</li>`).join('')}</ul>
    </header>
    <div class="offer-body">
      <section class="offer-info" aria-label="${esc(ui.offered)}">
        <h3>${esc(ui.whatYouGet)}</h3>${list(offer.whatYouGet, lang)}
        <h3>${esc(ui.idealFor)}</h3>${list(offer.idealFor, lang)}
        <div class="offer-cols">
          <div><h3>${esc(ui.included)}</h3>${list(offer.included, lang)}</div>
          <div><h3>${esc(ui.notIncluded)}</h3>${list(offer.notIncluded, lang, 'is-no')}</div>
        </div>
        ${offer.notes?.length ? `<h3>${esc(ui.goodToKnow)}</h3>${list(offer.notes, lang, 'is-note')}` : ''}
        <dl class="offer-terms">
          <div><dt>${esc(ui.price)}</dt><dd>${esc(tr(OFFER_SETTINGS.price, lang))}</dd></div>
          <div><dt>${esc(ui.delivery)}</dt><dd>${esc(tr(offer.delivery, lang, OFFER_SETTINGS.deliveryFallback))}</dd></div>
          <div><dt>${esc(ui.payment)}</dt><dd>${esc(tr(OFFER_SETTINGS.payment, lang))}</dd></div>
        </dl>
      </section>
      <section class="offer-order" aria-label="${esc(mode === 'demo' ? ui.ask : ui.send)}">
        <form class="offer-form" action="${esc(OFFER_SETTINGS.inquiryEndpoint)}" method="POST">
          ${packages}
          <h3 class="offer-form__title">${esc(mode === 'demo' ? ui.ask : ui.send)}</h3>
          <label>${esc(ui.name)}<input name="name" autocomplete="name" required></label>
          <label>${esc(ui.email)}<input name="email" type="email" autocomplete="email" required></label>
          <label>${esc(ui.message)}<textarea name="message" required></textarea></label>
          <input type="hidden" name="project" value="${esc(offer.name)}">
          <input type="hidden" name="request" value="${mode === 'demo' ? 'Demo question' : 'Business inquiry'}">
          <input type="hidden" name="language" value="${lang === 'ka' ? 'Georgian' : 'English'}">
          <input type="hidden" name="_subject" value="">
          <div class="offer-hp" aria-hidden="true"><label>Leave empty<input name="_gotcha" tabindex="-1" autocomplete="off"></label></div>
          <div class="offer-submit-row">
            <button type="submit" class="offer__btn offer__btn--primary">${esc(mode === 'demo' ? ui.askBtn : ui.sendBtn)}</button>
          </div>
          <p class="offer-status" role="status" aria-live="polite"></p>
          <p class="offer-privacy">${esc(tr(OFFER_SETTINGS.privacy, lang))}</p>
        </form>
        <h3>${esc(ui.next)}</h3>
        <ol class="offer-steps">${steps.map(step => `<li>${esc(tr(step, lang))}</li>`).join('')}</ol>
      </section>
    </div>
  </div>`;
}

function wire(offer, mode, lang, values = {}, packageId) {
  const ui = UI[lang];
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('.offer-status');
  const subject = form.elements._subject;
  const message = form.elements.message;
  const chosen = packageId && form.querySelector(`input[name=package][data-id="${packageId}"]`);
  if (chosen) chosen.checked = true;
  const selected = () => form.querySelector('input[name=package]:checked')?.dataset.id;
  const prefill = () => {
    const pack = offer.packages.find(item => item.id === selected());
    return mode === 'demo' ? ui.helloDemo(offer.name) : ui.hello(offer.name, pack && tr(pack.name, lang));
  };
  form.dataset.prefill = prefill();
  form.elements.name.value = values.name || '';
  form.elements.email.value = values.email || '';
  message.value = values.message ?? form.dataset.prefill;
  subject.value = subjectFor(offer, mode, selected());
  form.addEventListener('change', event => {
    if (event.target.name !== 'package') return;
    subject.value = subjectFor(offer, mode, selected());
    if (message.value === form.dataset.prefill) { form.dataset.prefill = prefill(); message.value = form.dataset.prefill; }
  });

  const setStatus = (state, html) => { status.dataset.state = state; status.innerHTML = html; };
  let sending = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    sending = true;
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    setStatus('pending', esc(ui.sending));
    try {
      const response = await fetch(form.action, {method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}});
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('not confirmed');
      const result = await response.json();
      if (result.ok === false || result.errors?.length) throw new Error('rejected');
      form.reset();
      setStatus('success', esc(ui.sent));
    } catch {
      const to = OFFER_SETTINGS.contactEmail || document.querySelector('footer a[href^="mailto:"]')?.getAttribute('href').replace('mailto:', '') || '';
      const body = `${message.value}\n\nName: ${form.elements.name.value}\nEmail: ${form.elements.email.value}`;
      const href = `mailto:${to}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body)}`;
      setStatus('error', `${esc(ui.failed)} ${to ? `<a href="${esc(href)}">${esc(ui.byEmail)}</a>.` : esc(ui.retry)}`);
    } finally {
      sending = false;
      submit.disabled = false;
    }
  });
}

function show(values, packageId) {
  const {offer, mode, lang} = current;
  dialog.innerHTML = render(offer, mode, lang);
  wire(offer, mode, lang, values, packageId);
}

export function openOffer(slug, opener, mode = 'offer', lang = 'en') {
  const offer = OFFERS[slug];
  if (!offer || offer.status === 'sold') return;
  ensureDialog();
  current = {offer, opener, mode, lang: UI[lang] ? lang : 'en'};
  dialog.dataset.mode = mode;
  dialog.style.setProperty('--offer-accent', offer.accent);
  show();
  document.documentElement.classList.add('offer-open');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.offer-panel').scrollTop = 0;
  dialog.querySelector('.offer-close')?.focus({preventScroll: true});
}
