/** Update the static featured markup from the shared catalogue. No build server required. */
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ARCHIVE_PROJECTS} from '../data/projects.mjs';
import {OFFERS, OFFER_SETTINGS, tr, offerForProject} from '../data/offers.mjs';

const path = fileURLToPath(new URL('../index.html', import.meta.url));
const source = readFileSync(path, 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;')
  .replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// Offer block shown on the Tsero and MeeTab cards (data/offers.mjs). English is printed in the page;
// the Georgian text rides along in data-ka and js/offers.mjs swaps it in when the visitor picks ქარ.
const bi = value => `${escape(tr(value, 'en'))}" data-ka="${escape(tr(value, 'ka'))}`;
const say = (tag, cls, value, extra = '') => `<${tag} class="${cls}"${extra} data-en="${bi(value)}">${escape(tr(value, 'en'))}</${tag}>`;
function offerBlock(offer) {
  const head = `<div class="offer" data-offer="${escape(offer.slug)}" data-status="${escape(offer.status)}" style="--offer-accent:${escape(offer.accent)}">`;
  const langs = `<div class="offer__lang" role="group" aria-label="Language"><button type="button" data-offer-lang="en" aria-pressed="true">EN</button><button type="button" data-offer-lang="ka" aria-pressed="false" lang="ka" aria-label="ქართული">ქარ</button></div>`;
  if (offer.status === 'sold') {
    return `${head}
      <div class="offer__top"><span class="offer__badge is-sold"><i aria-hidden="true"></i>${say('span', 'offer__t', {en: 'Sold', ka: 'გაყიდულია'})}</span>${langs}</div>
      ${say('p', 'offer__line', offer.soldLine)}
    </div>`;
  }
  return `${head}
      <div class="offer__top"><span class="offer__badge"><i aria-hidden="true"></i>${say('span', 'offer__t', offer.badge)}</span>${say('span', 'offer__price', OFFER_SETTINGS.price)}${langs}</div>
      ${say('p', 'offer__line', offer.valueProp)}
      <div class="offer__actions">
        ${say('button', 'offer__btn offer__btn--primary', offer.cta, ` type="button" data-offer-open="${escape(offer.slug)}" aria-haspopup="dialog"`)}
        ${say('a', 'offer__btn offer__btn--ghost', {en: 'Try a demo', ka: 'სცადე დემო'}, ` href="${escape(offer.demo.url)}" target="_blank" rel="noopener" data-offer-demo="${escape(offer.slug)}"`)}
      </div>
    </div>`;
}
const catalogue = new Map(ARCHIVE_PROJECTS.map(project => [project.id, project]));
const featured = source.replace(
  /<article class="project-card" data-project="([^"]+)"[^>]*>[\s\S]*?<\/article>/g,
  (card, id) => {
    const project = catalogue.get(id);
    if (!project) throw new Error('Unknown featured project: ' + id);
    const href = 'projects.html?view=grid&archive=1#project/' + encodeURIComponent(project.slug);
    const artwork = escape('assets/' + (project.featuredArtwork || project.thumbnail || project.cover));
    const cover = escape('assets/' + (project.thumbnail || project.cover));
    const title = project.featuredTitle.split('\n').map(escape).join('<br>');
    return card.replace(/(<h3 class="card-title">)[\s\S]*?(<\/h3>)/,
      (_, start, end) => start + title + end)
      .replace(/background-image:url\('[^']*'\)/, "background-image:url('" + cover + "')")
      .replace(/(<div class="card-image">[\s\S]*?<img src=")[^"]*"/,
        (_, start) => start + artwork + '"')
      .replace(/(<span class="card-category">)[\s\S]*?(<\/span>)/,
      (_, start, end) => start + escape(project.categoryLabel) + end)
      .replace(/(<span class="card-date">)[\s\S]*?(<\/span>)/,
        (_, start, end) => start + escape(project.year) + end)
      .replace(/href="projects.html[^"]*"/g, 'href="' + escape(href) + '"');
  },
);

const result = featured.replace(/<!-- OFFER:([a-z]+) -->[\s\S]*?<!-- \/OFFER:\1 -->/g, (block, slug) => {
  if (!OFFERS[slug]) throw new Error('Unknown offer: ' + slug);
  return `<!-- OFFER:${slug} -->\n          ${offerBlock(OFFERS[slug])}\n          <!-- /OFFER:${slug} -->`;
});

if (process.argv.includes('--check')) {
  if (result !== source) throw new Error('Featured metadata is stale. Run node tools/sync-projects.mjs');
} else if (result !== source) {
  writeFileSync(path, result);
}

// Keep complete project descriptions in server-delivered semantic HTML.
const projectsPath = fileURLToPath(new URL('../projects.html', import.meta.url));
const projectsSource = readFileSync(projectsPath, 'utf8');
const infoIcon = '<svg class="archive-desc-toggle__icon" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.4" stroke="currentColor" stroke-width="1.4"/><path d="M8 7.2v3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="5" r=".95" fill="currentColor"/></svg>';
const chevron = '<svg class="archive-desc-toggle__chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const cards = ARCHIVE_PROJECTS.map(project => {
  const label = project.id === 'portfolio' ? 'Details' : 'Case study';
  const facts = project.facts.map(([term, value]) => `<div><dt>${escape(term)}</dt><dd>${escape(value)}</dd></div>`).join('');
  return `<article class="archive-card" id="project/${escape(project.slug)}" role="listitem" data-category="${escape(project.categories.join(' '))}" style="--active-light:${escape(project.accent)}">
  <div class="archive-thumb"><img loading="lazy" src="assets/${escape(project.thumbnail || project.cover)}" alt="${escape(project.name)} original design artwork"></div>
  <div class="archive-info">
    <span class="archive-kind">${escape(project.categoryLabel)}</span>
    <h3>${escape(project.name)}</h3>
    <p class="archive-meta">${escape(project.year)} · ${escape(project.device.toUpperCase())} DISPLAY</p>
    <button type="button" class="archive-desc-toggle" aria-expanded="false" aria-controls="description-${escape(project.slug)}">${infoIcon}<span>Description</span>${chevron}</button>
    <div class="archive-desc" id="description-${escape(project.slug)}"><div class="archive-desc__inner">
      <p>${escape(project.description)}</p>
      <dl class="project-facts">${facts}</dl>
    </div></div>
    ${offerForProject(project.id) ? offerBlock(offerForProject(project.id)) : ''}
    <div class="archive-actions">
      <details class="project-summary" id="project-${escape(project.slug)}">
        <summary class="archive-action" data-explore="${escape(project.id)}" aria-label="${label} of ${escape(project.name)}">${label} <span aria-hidden="true">↗</span></summary>
      </details>
      <a class="archive-view" href="${project.id === 'portfolio' ? 'index.html' : 'assets/' + escape(project.cover)}">${project.id === 'portfolio' ? 'Open portfolio' : 'View artwork'}</a>
    </div>
  </div>
</article>`;
}).join('\n');
const production = 'https://giorgigiorgadze18.github.io/PortfolioWebsite/';
const itemList = {
  '@context': 'https://schema.org', '@type': 'ItemList',
  '@id': production + 'projects.html#project-list',
  itemListElement: ARCHIVE_PROJECTS.map((project, index) => ({
    '@type': 'ListItem', position: index + 1,
    item: {'@type': 'CreativeWork', name: project.name,
      description: project.description,
      url: production + 'projects.html#project/' + project.slug,
      creator: {'@id': production + '#person'}},
  })),
};
const structured = JSON.stringify(itemList).replaceAll('<', '\\u003c');
const block = '<!-- PROJECT-SUMMARIES-START -->\n<script type="application/ld+json">' + structured + '</script>\n<!-- PROJECT-SUMMARIES-END -->';
const projectsResult = projectsSource
  .replace(/<!-- PROJECT-CARDS-START -->[\s\S]*?<!-- PROJECT-CARDS-END -->/, () =>
    '<!-- PROJECT-CARDS-START -->\n' + cards + '\n<!-- PROJECT-CARDS-END -->')
  .replace(/<!-- PROJECT-SUMMARIES-START -->[\s\S]*?<!-- PROJECT-SUMMARIES-END -->/, () => block);
if (!projectsSource.includes('<!-- PROJECT-SUMMARIES-START -->')) throw new Error('Project summary boundary missing');
if (process.argv.includes('--check')) {
  if (projectsResult !== projectsSource) throw new Error('Project descriptions are stale. Run node tools/sync-projects.mjs');
} else if (projectsResult !== projectsSource) {
  writeFileSync(projectsPath, projectsResult);
}
