import {ARCHIVE_PROJECTS} from '../data/projects.mjs';
import {createLoader} from '../case-studies/shared/loader.mjs';

const featured = document.querySelector('#featured');
const duration = 1400;
let loader, frame;

function clear() {
  cancelAnimationFrame(frame);
  loader = undefined;
}

featured.addEventListener('click', event => {
  const link = event.target.closest('.card-actions a.card-btn--primary');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const id = link.closest('[data-project]')?.dataset.project;
  const project = ARCHIVE_PROJECTS.find(item => item.id === id);
  if (!project) return;
  event.preventDefault();
  if (loader) return;

  loader = createLoader(link, {
    name: project.name,
    color: project.accent,
    loader: project.demo ? 'spotlight' : 'layers',
    aspect: project.artAspect ?? (project.device === 'phone' ? .5 : 1.6),
    count: 4,
  }, clear);
  const title = loader.overlay.querySelector('h2');
  title.textContent = 'Redirecting to projects';
  loader.status.textContent = project.name;
  loader.overlay.querySelector('[role=progressbar]').setAttribute('aria-label', 'Redirect countdown');

  const start = performance.now();
  function tick(now) {
    const progress = Math.max(0, Math.min(1, (now - start) / duration));
    if (!loader.reduced || progress === 1) loader.update(progress);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else location.assign(link.href);
  }
  frame = requestAnimationFrame(tick);
});

window.addEventListener('pagehide', () => {
  loader?.remove();
  clear();
});
