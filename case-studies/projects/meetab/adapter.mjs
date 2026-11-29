// The guided iframe is a fresh copy of the real, offline portfolio demo.
const routes = new Set(['home', 'cal', 'book']);
const weather = ['wx-date', 'wx-time', 'wx-icon', 'wx-temp', 'wx-text', 'wx-precip', 'wx-wind', 'wx-hour'];
const cornerKeys = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'];

export async function createAdapter(iframe, signal) {
  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  const frame = () => new Promise(resolve => win.requestAnimationFrame(resolve));
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  while (!win.meetabPresentation) {
    signal.throwIfAborted();
    if (performance.now() - start > 4000) throw Error('MeeTab presentation adapter unavailable');
    await frame();
  }
  const app = win.meetabPresentation;
  const screen = app.screen;
  const root = doc.documentElement;
  const nodes = name => [...screen.querySelectorAll(`[data-cs="${CSS.escape(name)}"]`)];
  const bounds = el => {
    const {x, y, width:w, height:h} = el.getBoundingClientRect();
    const view = screen.getBoundingClientRect();
    return {x:x-view.x, y:y-view.y, w, h};
  };
  const radius = (value, size, scale) => parseFloat(value) * (value.endsWith('%') ? size/100 : scale);
  function shape(el, target) {
    const box = bounds(el);
    const style = win.getComputedStyle(el);
    const sx = screen.getBoundingClientRect().width / screen.offsetWidth;
    const sy = screen.getBoundingClientRect().height / screen.offsetHeight;
    const corners = cornerKeys.map(key => {
      const [rx, ry = rx] = style[key].split(' ');
      return [radius(rx, box.w, sx), radius(ry, box.h, sy)];
    });
    return {...box, corners, target, background:background(el)};
  }
  function background(el) {
    for (let node = el; node; node = node.parentElement) {
      const color = win.getComputedStyle(node).backgroundColor;
      if (color !== 'transparent' && !color.startsWith('rgba(')) return color;
    }
    return null;
  }
  function geometry(names) {
    return names.flatMap(target => {
      const elements = target === 'weather-summary' ? weather.flatMap(nodes) : nodes(target);
      const pieces = elements.map(el => shape(el, target)).filter(({w, h}) => w && h);
      if (pieces.length < 2) return pieces;
      const x = Math.min(...pieces.map(r => r.x)), y = Math.min(...pieces.map(r => r.y));
      const right = Math.max(...pieces.map(r => r.x+r.w)), bottom = Math.max(...pieces.map(r => r.y+r.h));
      return [{x, y, w:right-x, h:bottom-y, corners:[[0,0],[0,0],[0,0],[0,0]], target,
        background: target === 'weather-summary' || target === 'clock-panel' ? background(doc.querySelector('#side')) : background(screen)}];
    });
  }

  async function dragWeather(signal) {
    const handle = doc.querySelector('#side');
    const {left, top, width} = handle.getBoundingClientRect();
    const send = (type, completion, buttons) => handle.dispatchEvent(new win.PointerEvent(type, {
      bubbles:true, pointerId:1, pointerType:'touch', isPrimary:true, button:0, buttons,
      clientX:left+width/2-170*completion, clientY:top+142
    }));
    send('pointerdown', 0, 1);
    const start = performance.now();
    const samples = 24;
    let sample = 0;
    try {
      while (sample < samples) {
        await new Promise(resolve => win.setTimeout(resolve, Math.max(0, start+(sample+1)*700/samples-performance.now())));
        signal.throwIfAborted();
        send('pointermove', ++sample/samples, 1);
      }
      send('pointerup', 1, 0);
    } catch (error) {
      send('pointercancel', sample/samples, 0);
      throw error;
    }
  }
  async function settle(names, signal) {
    const start = performance.now();
    let last, stable = 0;
    do {
      await frame();
      signal.throwIfAborted();
      const rects = JSON.stringify(geometry(names));
      const moving = screen.getAnimations({subtree:true}).some(animation =>
        animation.playState === 'running' && Number.isFinite(animation.effect.getComputedTiming().endTime));
      stable = !moving && rects === last ? stable+1 : 0;
      last = rects;
    } while (stable < 2 && performance.now()-start < 1200);
  }
  async function apply(step, {direction = 'jump', signal:action = signal} = {}) {
    const {route, panelState, scrollTarget, highlight} = step;
    if (!routes.has(route) || !['open', 'closed'].includes(panelState)) throw Error('Invalid MeeTab tour state');
    const instant = motion.matches || direction === 'jump';
    const current = app.state();
    root.classList.toggle('cs-instant', instant);
    try {
      if (current.route !== route || instant && !doc.querySelector('#p-'+route).classList.contains('on')) app.navigate(route);
      if (route !== 'home' && app.state().panelState !== panelState) {
        if (panelState === 'closed') app.closeWeather();
        else if (instant || direction === 'previous') app.setOpen(true);
        else await dragWeather(action);
      }
      if (instant) screen.getBoundingClientRect();
    } finally {
      if (instant) root.classList.remove('cs-instant');
    }
    await settle(highlight.targets, action);
    if (route === 'cal' && (current.route !== route || current.panelState !== panelState)) {
      // The app's motion has ended. Use its renderer to commit the same
      // calendar cards after either direction of travel.
      app.renderCalendar();
    }
    if (scrollTarget) {
      nodes(scrollTarget)[0]?.scrollIntoView({block:'nearest', behavior:instant?'instant':'smooth'});
      await settle(highlight.targets, action);
    }
    const actual = app.state();
    if (actual.route !== route || actual.panelState !== panelState ||
        new Set(geometry(highlight.targets).map(rect => rect.target)).size !== highlight.targets.length) {
      throw Error('MeeTab could not reach the requested tour state');
    }
  }

  return {version:1, interruptible:true, apply, geometry, screen, scrollSource:screen};
}
