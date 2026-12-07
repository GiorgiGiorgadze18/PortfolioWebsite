(() => {
  'use strict';

  const featured = document.querySelector('#featured');
  if (!featured) return;

  const route = 'M34 134 C 90 134, 70 62, 124 84 S 196 110, 208 36';
  const art = (content) => '<svg class="pl-art" viewBox="0 0 240 170" aria-hidden="true">' + content + '</svg>';

  function tsero() {
    return art(
      '<path class="pl-route-guide" d="' + route + '"/>' +
      '<path class="pl-route-line" d="' + route + '" pathLength="1"/>' +
      '<g class="pl-stork"><g transform="translate(-13 -8)"><path class="pl-wings" d="M2 9 Q7 1 13 9 Q19 1 24 9"/></g></g>' +
      '<circle class="pl-route-start" cx="34" cy="134" r="5"/>' +
      '<circle class="pl-route-end" cx="208" cy="36" r="5"/>' +
      '<circle class="pl-route-pulse" cx="208" cy="36" r="8"/>'
    );
  }

  function meetab() {
    const booked = [0, 1, 2, 5, 8, 9, 10, 16, 17, 21, 22];
    const slots = Array.from({length: 24}, (_, i) => {
      const x = 30 + i % 8 * 23;
      const y = 49 + Math.floor(i / 8) * 18;
      const rect = ' x="' + x + '" y="' + y + '" width="19" height="14" rx="3"/>';
      const cell = '<rect class="' + (booked.includes(i) ? 'pl-slot-booked' : 'pl-slot') + '"' + rect;
      return i >= 11 && i <= 13
        ? cell + '<rect class="pl-slot-target pl-slot-target-' + (i - 11) + '"' + rect
        : cell;
    }).join('');

    return art(
      '<rect class="pl-tablet" x="20" y="18" width="200" height="132" rx="14"/>' +
      '<text class="pl-room-label" x="30" y="37">ROOM A</text>' +
      '<rect class="pl-chip" x="126" y="27" width="84" height="16" rx="8"/>' +
      '<text class="pl-chip-free pl-georgian" x="168" y="35" lang="ka">თავისუფალია</text>' +
      '<text class="pl-chip-busy pl-georgian" x="168" y="35" lang="ka">დაკავებულია</text>' +
      slots +
      '<g class="pl-book"><rect class="pl-book-outline" x="66" y="106" width="108" height="24" rx="12"/>' +
      '<text class="pl-book-text pl-georgian" x="120" y="118" lang="ka">დაჯავშნე</text>' +
      '<g class="pl-book-pressed"><rect class="pl-book-fill" x="66" y="106" width="108" height="24" rx="12"/>' +
      '<text class="pl-book-ink pl-georgian" x="120" y="118" lang="ka">დაჯავშნე</text></g></g>'
    );
  }

  function tomford() {
    const smoke = [101, 112, 93, 121].map((x, i) =>
      '<ellipse class="pl-smoke pl-smoke-' + i + '" cx="' + (x + 14) + '" cy="53" rx="14" ry="19" fill="url(#pl-smoke-color)"/>'
    ).join('');

    return art(
      '<defs><linearGradient id="pl-liquid-color" x2="0%" y2="100%">' +
      '<stop class="pl-stop-accent"/><stop offset="1" class="pl-stop-dark"/></linearGradient>' +
      '<radialGradient id="pl-smoke-color"><stop class="pl-stop-accent" stop-opacity=".6"/>' +
      '<stop offset="1" class="pl-stop-accent" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="pl-bottle-clip"><path d="M88 72H152Q162 72 162 82V146Q162 160 148 160H92Q78 160 78 146V82Q78 72 88 72Z"/></clipPath></defs>' +
      smoke +
      '<rect class="pl-cap" x="104" y="56" width="32" height="16" rx="3"/>' +
      '<g clip-path="url(#pl-bottle-clip)"><rect class="pl-bottle-tint" x="78" y="72" width="84" height="88"/>' +
      '<rect class="pl-liquid" x="78" y="72" width="84" height="88" fill="url(#pl-liquid-color)"/>' +
      '<rect class="pl-bottle-label" x="99" y="102" width="40" height="28"/><path class="pl-label-line" d="M109 116h20"/>' +
      '</g>' +
      '<path class="pl-bottle-outline" d="M88 72H152Q162 72 162 82V146Q162 160 148 160H92Q78 160 78 146V82Q78 72 88 72Z"/>'
    );
  }

  function earthhour() {
    const points = [[100,70,1], [109,63,2], [119,76,3], [133,68,1], [143,80,4], [128,92,2],
      [110,97,3], [98,88,4], [137,104,1], [120,111,3], [147,93,2], [105,79,4]];
    const lights = points.map(([x, y, group]) =>
      '<circle class="pl-city-light pl-light-' + group + '" cx="' + x + '" cy="' + y + '" r="2.4"/>'
    ).join('');

    return art(
      '<defs><radialGradient id="pl-halo-color"><stop class="pl-stop-light" stop-opacity=".3"/>' +
      '<stop offset="1" class="pl-stop-light" stop-opacity="0"/></radialGradient></defs>' +
      '<circle class="pl-earth-track" cx="120" cy="85" r="64"/>' +
      '<circle class="pl-earth-ring" cx="120" cy="85" r="64" pathLength="1" transform="rotate(-90 120 85)"/>' +
      '<circle class="pl-earth-disc" cx="120" cy="85" r="46"/>' +
      '<circle class="pl-city-halo" cx="120" cy="85" r="50" fill="url(#pl-halo-color)"/>' + lights
    );
  }

  function jbl() {
    const heights = [30, 52, 76, 44, 92, 60, 100, 70, 48, 86, 104, 64, 90, 40, 72, 96, 54, 34, 66, 46, 28];
    const bars = heights.map((height, i) => {
      const delay = -((i * 17) % 90) / 100;
      return '<rect class="pl-wave-bar" x="' + (7 + i * 11) + '" y="' + (85 - height / 2) +
        '" width="5" height="' + height + '" rx="2.5" style="--pl-wave-delay:' + delay + 's"/>';
    }).join('');

    return art(
      '<g class="pl-wave-base">' + bars + '</g><g class="pl-wave-lit">' + bars + '</g>' +
      '<rect class="pl-playhead" x="7" y="22" width="2" height="126" rx="1"/>'
    );
  }

  function exhibition() {
    return art(
      '<g class="pl-pendulum"><path class="pl-cords" d="M92 52L120 8 148 52"/>' +
      '<rect class="pl-exhibit-frame" x="88" y="52" width="64" height="84"/>' +
      '<path class="pl-exhibit-tsero" d="M96 60h48v28H96z"/>' +
      '<path class="pl-exhibit-tomford" d="M96 92h29v8H96z"/>' +
      '<path class="pl-exhibit-meetab" d="M96 104h38v8H96z"/></g>' +
      '<circle class="pl-exhibit-nail" cx="120" cy="8" r="3"/>' +
      '<text class="pl-exhibit-label" x="120" y="153" text-anchor="middle">EXHIBIT 01 / 05</text>'
    );
  }

  const projects = new Map([
    ['tsero', ['Tsero App', 'Courier on the way', tsero]],
    ['meetab', ['MeeTab', 'Booking a slot', meetab]],
    ['tomford', ['Tobacco Vanille', 'Warm smoke rising', tomford]],
    ['earthhour', ['Earth Hour', 'Lights going out', earthhour]],
    ['jbl-artwork', ['JBL Campaign', 'Building the sound', jbl]],
    ['exhibition', ['Exhibition', 'Opening projects', exhibition]],
  ]);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const defaultDuration = 2400;
  const maxDuration = 3000;
  let active;

  function clear(restoreFocus = false) {
    if (!active) return;
    const {overlay, link, controller, timeline, deadline} = active;
    active = undefined;
    clearTimeout(timeline);
    clearTimeout(deadline);
    controller?.abort();
    overlay.remove();
    if (restoreFocus) link.focus({preventScroll: true});
  }

  function show(link, id) {
    const [name, status, render] = projects.get(id);
    const overlay = document.createElement('div');
    overlay.className = 'pl-overlay';
    overlay.innerHTML =
      '<div class="pl-card" data-pl="' + id + '">' + render() +
      '<div class="pl-meta" aria-hidden="true"><span>' + name + '</span><span class="pl-status">' + status + '</span></div>' +
      '<div class="pl-progress" aria-hidden="true"><div class="pl-progress-fill"></div></div>' +
      '<div class="pl-sr-only" role="status" aria-live="polite"></div></div>';
    document.body.append(overlay);
    overlay.querySelector('[role="status"]').textContent = 'Loading ' + name;
    return overlay;
  }

  function navigateAfterAnimation(link, destination, id) {
    const startedAt = performance.now();
    const overlay = show(link, id);
    const reduced = motion.matches;
    const card = overlay.firstElementChild;
    const cssDuration = getComputedStyle(card).getPropertyValue('--pl-dur').trim();
    const cssMs = parseFloat(cssDuration) * (cssDuration.endsWith('ms') ? 1 : 1000);
    const duration = reduced ? 700 : Math.min(maxDuration, Math.max(1800, cssMs || defaultDuration));
    if (!reduced) card.style.setProperty('--pl-dur', duration + 'ms');

    const job = {link, overlay, controller: new AbortController()};
    active = job;
    const navigate = () => {
      if (active !== job || job.navigating) return;
      job.navigating = true;
      clearTimeout(job.timeline);
      clearTimeout(job.deadline);
      location.assign(destination.href);
    };

    // Warm the HTTP cache without delaying navigation past the deadline.
    const prefetch = new URL(destination);
    prefetch.hash = '';
    fetch(prefetch, {signal: job.controller.signal})
      .then(response => response.ok ? response.arrayBuffer() : undefined)
      .catch(() => {})
      .finally(() => {
        job.prefetched = true;
        if (job.timelineEnded && !reduced) navigate();
      });

    job.timeline = setTimeout(() => {
      job.timelineEnded = true;
      if (reduced || job.prefetched) navigate();
    }, duration);
    if (!reduced) {
      // Leave one frame for the browser to dispatch the navigation request.
      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, maxDuration - elapsed - 16);
      job.deadline = setTimeout(navigate, remaining);
    }
  }

  featured.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('.card-actions a[href], .featured-preview__header a[href]');
    if (!link || (link.target && link.target.toLowerCase() !== '_self') || link.hasAttribute('download')) return;

    const destination = new URL(link.href);
    const projectsPage = new URL('projects.html', document.baseURI);
    if (destination.origin !== projectsPage.origin || destination.pathname !== projectsPage.pathname) return;
    if (active) {
      event.preventDefault();
      return;
    }

    const projectId = destination.hash.match(/^#project\/([^/]+)$/)?.[1];
    navigateAfterAnimation(link, destination, projects.has(projectId) ? projectId : 'exhibition');
    event.preventDefault();
  });

  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || active.navigating) return;
    event.preventDefault();
    clear(true);
  });
  window.addEventListener('pagehide', () => clear());
  window.addEventListener('pageshow', event => {
    if (event.persisted) clear();
  });
})();
