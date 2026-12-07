import {PROJECTS_PAGE_ASSETS, PROJECTS_PAGE_BYTES} from '../data/projects-preload.mjs';

// Downloads the Projects archive and the files it needs into the browser cache,
// and reports real progress by bytes. The destination then loads from cache.
// Nothing here requests a live application: the manifest lists static files only.

const LABELS = {
  page: 'Opening projects',
  styles: 'Loading styles',
  fonts: 'Loading fonts',
  scripts: 'Loading showroom',
  data: 'Loading project data',
  artwork: 'Loading artwork',
};
const ORDER = ['page', 'styles', 'fonts', 'scripts', 'data', 'artwork'];
const CONCURRENCY = 8;
const instances = new Map(); // one preloader per destination, shared by hover warm-up and the loader

function makeTask(url, estimate, group) {
  return {url, group, estimate, expected: 0, loaded: 0, state: 'idle', promise: null};
}

async function run(task) {
  task.state = 'loading';
  try {
    // A retry must reach the network: a failed answer may itself have been stored.
    const response = await fetch(task.url, {credentials: 'same-origin', cache: task.retried ? 'reload' : 'default'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const length = Number(response.headers.get('content-length')) || 0;
    // Compressed text reports its encoded size; allow for the decoded stream being larger.
    task.expected = length * (response.headers.get('content-encoding') ? 3.5 : 1);
    const reader = response.body?.getReader();
    if (reader) {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        task.loaded += value.byteLength;
      }
    } else {
      task.loaded = (await response.arrayBuffer()).byteLength;
    }
    task.state = 'done';
  } catch (error) {
    task.state = 'error';
    task.error = error;
  }
}

/**
 * @param {string} pageUrl absolute URL of the archive page, without a hash
 * @param {string} firstArtwork file name fragment of the project's own artwork, fetched first
 */
export function getPreloader(pageUrl, firstArtwork = '') {
  const key = pageUrl + '|' + firstArtwork;
  if (instances.has(key)) return instances.get(key);
  const preloader = build(pageUrl, firstArtwork);
  instances.set(key, preloader);
  return preloader;
}

function build(pageUrl, firstArtwork) {
  const here = import.meta.url;
  const priority = ['styles', 'fonts', 'scripts', 'data', 'artwork'];
  const assets = PROJECTS_PAGE_ASSETS.map(([path, bytes, group]) => ({path, bytes, group}));
  assets.sort((a, b) => priority.indexOf(a.group) - priority.indexOf(b.group));
  const own = firstArtwork ? assets.findIndex(item => item.path.includes(firstArtwork)) : -1;
  if (own > 0) assets.unshift(...assets.splice(own, 1)); // the project's own card art goes first
  const mine = [
    makeTask(pageUrl, PROJECTS_PAGE_BYTES, 'page'),
    ...assets.map(item => makeTask(new URL('../' + item.path, here).href, item.bytes, item.group)),
  ];

  let started = false;
  let settle;
  const finished = new Promise(resolve => { settle = resolve; });

  function pump() {
    const running = mine.filter(task => task.state === 'loading').length;
    let slots = CONCURRENCY - running;
    for (const task of mine) {
      if (slots <= 0) break;
      if (task.state !== 'idle') continue;
      slots -= 1;
      task.promise = run(task).then(() => { pump(); });
    }
    if (mine.every(task => task.state === 'done' || task.state === 'error')) settle();
  }

  return {
    finished,
    start() {
      if (started) return finished;
      started = true;
      pump();
      return finished;
    },
    /** Re-run files that failed, keeping the ones already stored. */
    retry() {
      for (const task of mine) {
        if (task.state !== 'error') continue;
        Object.assign(task, {state: 'idle', loaded: 0, expected: 0, error: undefined, retried: true});
      }
      started = false;
      return this.start();
    },
    snapshot() {
      let loaded = 0, total = 0, complete = 0;
      const groups = {};
      for (const task of mine) {
        const settled = task.state === 'done' || task.state === 'error';
        const size = settled ? (task.loaded || task.estimate) : Math.max(task.expected || task.estimate, task.loaded);
        total += size;
        loaded += settled ? size : Math.min(task.loaded, size * 0.98);
        if (settled) complete += 1;
        const g = groups[task.group] ??= {done: 0, count: 0};
        g.count += 1;
        if (settled) g.done += 1;
      }
      const stage = ORDER.find(name => groups[name] && groups[name].done < groups[name].count);
      const group = stage && groups[stage];
      return {
        ratio: total ? loaded / total : 0,
        complete: complete === mine.length,
        pageFailed: mine[0].state === 'error',
        label: stage ? LABELS[stage] + (group.count > 3 && stage !== 'page' ? ` · ${group.done}/${group.count}` : '') : 'Ready',
      };
    },
  };
}

/** Start fetching early, e.g. when the pointer rests on a project link. */
export function warmProjectsPage(pageUrl, firstArtwork) {
  const preloader = getPreloader(pageUrl, firstArtwork);
  preloader.start();
  return preloader;
}
