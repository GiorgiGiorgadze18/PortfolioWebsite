import {openProjectLoader, warmProject, LOADER_FOR_PROJECT} from './project-loader.mjs?v=20261210-loaders';

const featured = document.querySelector('#featured');
let loader;

const projectLink = event => {
  const link = event.target.closest?.('a[data-project-link]');
  const id = link?.closest('[data-project]')?.dataset.project;
  return link && LOADER_FOR_PROJECT[id] ? {link, id} : null;
};

// Start downloading as soon as a precise pointer rests on a card or it receives keyboard focus.
// Touch visitors and "Save-Data" users download only after they choose a project.
const canWarm = () => !navigator.connection?.saveData;
for (const type of ['pointerover', 'focusin']) {
  featured.addEventListener(type, event => {
    if (event.pointerType === 'touch' || !canWarm()) return;
    const hit = projectLink(event);
    if (hit) warmProject(hit.id, hit.link.href);
  });
}

featured.addEventListener('click', event => {
  const hit = projectLink(event);
  if (!hit || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (loader) return;
  loader = openProjectLoader(hit.link, hit.id, hit.link.href, () => { loader = undefined; });
  if (!loader) location.assign(hit.link.href);
});
