import {getPreloader, warmProjectsPage} from './project-preload.mjs';

// Home → Projects transition. Each project has its own loader and colour.
// The drawing follows one progress value: the slower of a short eased timeline
// (so a fast connection still shows the loader for about 1.5 s) and the real
// byte progress of the files the Projects page needs (so a slow connection shows
// what is actually loading, never a fake countdown).

const MIN_MS = 1100;     // shortest time the loader stays up (about 1.6 s in total with easing)
const HOLD_MS = 160;     // pause on 100% before navigating
const SLOW_MS = 8000;    // offer "Open anyway" after this long
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const art = {
  tsero: () => `
    <svg width="240" height="170" viewBox="0 0 240 170" style="position:absolute;left:0;top:0">
     <g class="pl-grid"><path d="M0 34H240M0 68H240M0 102H240M0 136H240M48 0V170M96 0V170M144 0V170M192 0V170"/></g>
     <path class="pl-route-base" d="M34 134 C 90 134, 70 62, 124 84 S 196 110, 208 36"/>
     <path class="pl-seek pl-stroke pl-route" pathLength="1" d="M34 134 C 90 134, 70 62, 124 84 S 196 110, 208 36"/>
     <circle class="pl-start" cx="34" cy="134" r="5"/>
     <circle class="pl-seek pl-wp" cx="80" cy="101" r="3"/>
     <circle class="pl-seek pl-wp is-2" cx="124" cy="84" r="3"/>
     <circle class="pl-seek pl-stroke pl-ring" cx="208" cy="36" r="8"/>
     <circle class="pl-fill" cx="208" cy="36" r="5"/>
    </svg>
    <div class="pl-seek pl-bird"><svg width="26" height="16" viewBox="0 0 26 16"><path class="pl-wing" d="M2 9 Q7 1 13 9 Q19 1 24 9"/></svg></div>`,
  meetab: () => {
    const row = (cells) => cells.map(c => `<i class="pl-slot${c ? ' ' + c : ''}${c.startsWith('is-pick') ? ' pl-seek' : ''}"></i>`).join('');
    return `
    <div class="pl-tb">
     <div class="pl-th"><span>ROOM A</span><div class="pl-ch"><span class="pl-chip is-free pl-seek">თავისუფალია</span><span class="pl-chip is-busy pl-seek">დაკავებულია</span></div></div>
     <div class="pl-slots">${row(['is-taken','is-taken','is-taken','','','is-taken','',''])}${row(['is-taken','is-taken','is-taken','is-pick-1','is-pick-2','is-pick-3','',''])}${row(['is-taken','is-taken','','','','is-taken','is-taken',''])}</div>
     <div class="pl-btn pl-seek">დაჯავშნე</div>
    </div>
    <svg class="pl-seek pl-cursor" width="14" height="18" viewBox="0 0 14 18"><path d="M1.5 1.5v13l3.6-3.2 2.4 5.2 2.2-1-2.3-5h5z" fill="#fff" stroke="#06101c" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  },
  tomford: () => `
    <i class="pl-smoke" style="left:101px;--dx:-16px;--del:0s;--dur:2.6s"></i><i class="pl-smoke" style="left:112px;--dx:12px;--del:.6s;--dur:2.9s"></i>
    <i class="pl-smoke" style="left:93px;--dx:-8px;--del:1.2s;--dur:2.4s"></i><i class="pl-smoke" style="left:121px;--dx:20px;--del:1.8s;--dur:3.1s"></i>
    <div class="pl-cap-top"></div>
    <div class="pl-bo"><div class="pl-seek pl-liquid"></div><div class="pl-label"></div><div class="pl-shine"></div></div>`,
  earthhour: () => {
    const lights = [[100,70,1],[109,63,2],[119,76,3],[133,68,1],[143,80,4],[128,92,2],[110,97,3],[98,88,4],[137,104,1],[120,111,3],[147,93,2],[105,79,4]];
    return `
    <div class="pl-seek pl-halo"></div>
    <svg width="240" height="170" viewBox="0 0 240 170" style="position:absolute;left:0;top:0">
     <circle class="pl-earth-base" cx="120" cy="85" r="64"/>
     <circle class="pl-seek pl-earth-ring" cx="120" cy="85" r="64" pathLength="1" fill="none" transform="rotate(-90 120 85)"/>
     <circle class="pl-core" cx="120" cy="85" r="46"/>
     ${lights.map(([x, y, n]) => `<circle class="pl-seek pl-light is-${n}" cx="${x}" cy="${y}" r="2.4"/>`).join('')}
    </svg>`;
  },
  jbl: () => {
    const h = [30,52,76,44,92,60,100,70,48,86,104,64,90,40,72,96,54,34,66,46,28];
    const d = [0,.17,.34,.51,.68,.85,.12,.29,.46,.63,.8,.07,.24,.41,.58,.75,.02,.19,.36,.53,.7];
    const bars = h.map((v, i) => `<b style="--h:${v}px;--d:-${d[i]}s"></b>`).join('');
    return `<div class="pl-eq">${bars}</div><div class="pl-seek pl-lit"><div class="pl-eq">${bars}</div></div><div class="pl-seek pl-head"></div>`;
  },
};

// Colours and captions follow the approved loader previews.
const SPECS = {
  tsero:     {color: '#FF3316', name: 'TSERO APP',       caption: 'COURIER ON THE WAY',  firstArtwork: 'project-tsero-preview'},
  meetab:    {color: '#FA6E5F', name: 'MEETAB',          caption: 'BOOKING A SLOT',      firstArtwork: 'meetab-preview'},
  tomford:   {color: '#f0b45a', name: 'TOBACCO VANILLE', caption: 'WARM SMOKE RISING',   firstArtwork: 'project-tomford-preview'},
  earthhour: {color: '#AD94D9', name: 'EARTH HOUR',      caption: 'LIGHTS GOING OUT',    firstArtwork: 'project-earthhour-preview'},
  jbl:       {color: '#ff8a3d', name: 'JBL CAMPAIGN',    caption: 'BUILDING THE SOUND',  firstArtwork: 'project-jbl-preview'},
};
// Portfolio project id (data-project / projects.mjs) → loader.
export const LOADER_FOR_PROJECT = {tsero: 'tsero', jbl: 'meetab', tomford: 'tomford', earthhour: 'earthhour', 'jbl-artwork': 'jbl'};

const pageOf = href => {const url = new URL(href, location.href); url.hash = ''; return url.href;};

/** Begin downloading before the click, when the pointer or focus rests on a project link. */
export function warmProject(projectId, href) {
  const key = LOADER_FOR_PROJECT[projectId];
  if (key) warmProjectsPage(pageOf(href), SPECS[key].firstArtwork);
}

/**
 * Open the loader for `projectId` and navigate to `href` once the page is ready.
 * @returns {{close(): void}|null}
 */
export function openProjectLoader(trigger, projectId, href, onClose = () => {}) {
  const key = LOADER_FOR_PROJECT[projectId];
  if (!key) return null;
  const spec = SPECS[key];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const preloader = getPreloader(pageOf(href), spec.firstArtwork);

  const dialog = document.createElement('dialog');
  dialog.className = 'pl';
  dialog.dataset.loader = key;
  dialog.setAttribute('aria-labelledby', 'pl-title');
  dialog.style.setProperty('--c', spec.color);
  dialog.style.setProperty('--p', 0);
  dialog.innerHTML = `
    <div class="pl-panel">
      <h2 class="pl-sr" id="pl-title">Redirecting to projects</h2>
      <div class="pl-artbox" aria-hidden="true"><div class="pl-art">${art[key]()}</div></div>
      <div class="pl-meta"><span class="pl-name">${spec.name}</span><span class="pl-cap">${spec.caption}</span></div>
      <div class="pl-bar" role="progressbar" aria-label="Loading projects" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-busy="true"><i></i></div>
      <div class="pl-foot"><span class="pl-status" role="status" aria-live="polite">Opening projects</span><span class="pl-pct" aria-hidden="true">0%</span></div>
      <div class="pl-actions">
        <button type="button" data-act="cancel">Cancel</button>
        <button type="button" data-act="open" hidden>Open anyway</button>
        <button type="button" data-act="retry" hidden>Retry</button>
      </div>
    </div>`;
  const bar = dialog.querySelector('[role=progressbar]');
  const status = dialog.querySelector('.pl-status');
  const pct = dialog.querySelector('.pl-pct');
  const openBtn = dialog.querySelector('[data-act=open]');
  const retryBtn = dialog.querySelector('[data-act=retry]');
  const cancelBtn = dialog.querySelector('[data-act=cancel]');

  let frame = 0, p = 0, shown = -1, real = 0, last = performance.now();
  let slow = false, failed = false, closed = false, finishing = false;
  const t0 = last;

  function paint() {
    const value = Math.round(p * 10000) / 10000;
    dialog.style.setProperty('--p', value);
    const whole = Math.floor(value * 100);
    if (whole !== shown) {
      shown = whole;
      pct.textContent = whole + '%';
      bar.setAttribute('aria-valuenow', whole);
    }
  }
  function setStatus(text) { if (status.textContent !== text) status.textContent = text; }

  function go() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    // Coming back through the back/forward cache must not show a stale loader.
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      dialog.close(); dialog.remove(); onClose();
    }, {once: true});
    location.assign(href);
  }
  function close(restoreFocus = true) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    dialog.close();
    dialog.remove();
    if (restoreFocus) trigger.focus({preventScroll: true});
    onClose();
  }
  async function finish() {
    finishing = true;
    p = 1; paint();
    dialog.classList.add('is-complete');
    bar.setAttribute('aria-busy', 'false');
    setStatus('Ready');
    await new Promise(resolve => setTimeout(resolve, reduced ? 80 : HOLD_MS));
    go();
  }

  function tick(now) {
    if (closed || finishing) return;
    const dt = Math.min(64, now - last);
    last = now;
    const snap = preloader.snapshot();
    real = Math.max(real, snap.ratio);
    const timeline = ease(Math.min(1, (now - t0) / MIN_MS));
    // Never show 100% until every file has arrived.
    const target = snap.complete ? timeline : Math.min(timeline, real, .97);
    p = reduced ? target : p + (target - p) * (1 - Math.exp(-dt / 90));
    if (Math.abs(target - p) < .0006) p = target;
    paint();

    if (snap.pageFailed) {
      failed = true;
      dialog.classList.add('has-error');
      setStatus('Connection problem');
      bar.setAttribute('aria-busy', 'false');
      retryBtn.hidden = false;
      openBtn.hidden = false;
      retryBtn.focus({preventScroll: true});
      return; // stop animating until the visitor chooses
    }
    if (snap.complete && p >= .9995 && now - t0 >= MIN_MS) { finish(); return; }
    if (!slow && now - t0 > SLOW_MS && !snap.complete) {
      slow = true;
      openBtn.hidden = false;
    }
    setStatus(slow && !snap.complete ? 'Taking longer than usual' : snap.label);
    frame = requestAnimationFrame(tick);
  }

  cancelBtn.onclick = () => close();
  openBtn.onclick = go;
  retryBtn.onclick = () => {
    failed = false;
    dialog.classList.remove('has-error');
    bar.setAttribute('aria-busy', 'true');
    retryBtn.hidden = true; openBtn.hidden = !slow;
    setStatus('Retrying');
    last = performance.now();
    preloader.retry();
    cancelBtn.focus({preventScroll: true});
    frame = requestAnimationFrame(tick);
  };
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
  });
  addEventListener('pagehide', () => { if (!closed) close(false); }, {once: true});

  document.body.append(dialog);
  dialog.showModal();
  cancelBtn.focus({preventScroll: true});
  preloader.start();
  paint();
  frame = requestAnimationFrame(tick);
  return {close};
}
