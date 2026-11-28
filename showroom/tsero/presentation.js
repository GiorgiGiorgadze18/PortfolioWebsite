// Loaded only by the same-origin showroom tour. The app remains the renderer.
export function installPresentation({app, screen, state, navigate, render, dishesById, total, delivery}) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const selectors = name => [...app.querySelectorAll(`[data-cs="${CSS.escape(name)}"]`)];
  const first = name => selectors(name)[0];
  const routes = new Set(['home', 'restaurant', 'cart', 'payment', 'order', 'profile']);
  const nativeFetch = window.fetch.bind(window);
  const mapURL = new URL('./assets/maps/tbilisi.tsv', import.meta.url).href;
  window.fetch = (input, options) => {
    const request = new Request(input, options);
    if (request.url === mapURL && request.method === 'GET') return nativeFetch(request);
    return Promise.reject(new Error('Presentation network access is disabled'));
  };
  // Only the bundled map read above is permitted. Demo actions never transmit data.
  for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource']) {
    window[name] = class { constructor() { throw new Error('Presentation network access is disabled'); } };
  }
  navigator.sendBeacon = () => false;
  app.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); }, true);

  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const until = async (condition, description) => {
    const start = performance.now();
    while (!condition()) {
      if (performance.now() - start > 1200) throw new Error(description);
      await frame();
    }
  };
  function tap(element) {
    if (!element || element.disabled) throw new Error('Presentation action is unavailable');
    const {left, top, width, height} = element.getBoundingClientRect();
    const options = {bubbles:true, cancelable:true, clientX:left + width / 2, clientY:top + height / 2};
    element.dispatchEvent(new PointerEvent('pointerdown', {...options, pointerId:1, pointerType:'mouse', buttons:1}));
    element.dispatchEvent(new MouseEvent('mousedown', {...options, buttons:1}));
    element.dispatchEvent(new PointerEvent('pointerup', {...options, pointerId:1, pointerType:'mouse'}));
    element.dispatchEvent(new MouseEvent('mouseup', options));
    element.dispatchEvent(new MouseEvent('click', {...options, detail:1}));
  }
  async function drag(element, dx, dy, duration) {
    const rect = element.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const emit = (type, fraction, buttons) => element.dispatchEvent(new PointerEvent(type, {
      bubbles:true, cancelable:true, pointerId:1, pointerType:'touch', isPrimary:true,
      clientX:x + dx * fraction, clientY:y + dy * fraction, buttons
    }));
    emit('pointerdown', 0, 1);
    const start = performance.now();
    for (let t = 0; t < 1;) {
      await frame();
      t = Math.min(1, (performance.now() - start) / duration);
      emit('pointermove', t, 1);
    }
    emit('pointerup', 1, 0);
  }
  function cart(seed) {
    return new Map((seed ?? []).map(({id, quantity}) => {
      const dish = dishesById.get(id);
      if (!dish || !Number.isInteger(quantity) || quantity < 1) throw new Error('Invalid seeded product');
      return [id, {dish, quantity, selected:true}];
    }));
  }
  function orders(step) {
    if (!step.orderState) return [];
    const lines = [...cart(step.orderState.items).values()];
    return [{id:88492, lines, total:total(lines), address:step.orderState.address}];
  }
  function restore(step, animate) {
    for (const dialog of app.querySelectorAll('dialog')) dialog.close();
    Object.assign(state, {
      venue:step.venue ?? 'ori', cart:cart(step.cartState), orders:orders(step),
      query:'', category:'All', address:'', cartBack:'restaurant',
    });
    navigate(step.route, {animate, deriveCartBack:false});
    if (step.sheetState === 'open') delivery();
  }
  async function scroll(step, animated) {
    const element = step.scrollTarget && first(step.scrollTarget);
    if (step.scrollTarget && !element) throw new Error('Scroll target is unavailable');
    const viewport = screen.getBoundingClientRect();
    const target = element
      ? screen.scrollTop + element.getBoundingClientRect().top - viewport.top - (step.scrollInset ?? 0)
      : 0;
    const top = Math.round(Math.max(0, Math.min(screen.scrollHeight - screen.clientHeight, target)));
    if (Math.abs(screen.scrollTop - top) < 1) return;
    screen.scrollTo({top, behavior:animated ? 'smooth' : 'instant'});
    await until(() => Math.abs(screen.scrollTop - top) <= 1, 'App scroll did not settle');
  }
  async function forward(step) {
    switch (step.enter) {
      case 'restaurant': tap(first('restaurant-card')); break;
      case 'add-to-cart':
        tap(app.querySelector(`[data-cs="dish-add-button"][data-value="${CSS.escape(step.cartState[0].id)}"]`));
        await settle([]);
        tap(app.querySelector('dialog[open] .save-quantity'));
        tap(app.querySelector('#dock [data-value="cart"]'));
        break;
      case 'swipe-to-buy': {
        const track = first('swipe-to-buy'), thumb = track.querySelector('button');
        const travel = track.clientWidth - thumb.offsetWidth - thumb.offsetLeft * 2;
        await drag(thumb, travel, 0, motion.matches ? 1 : 800);
        await until(() => state.page === 'payment', 'The app swipe did not reach checkout');
        break;
      }
      case 'tracking':
        state.orders = orders(step);
        state.cart.clear();
        tap(app.querySelector('#dock [data-value="order"]'));
        break;
      case 'open-sheet': tap(screen.querySelector('.map-handle')); break;
      case 'profile':
        await collapse();
        tap(app.querySelector('#dock [data-value="profile"]'));
        break;
      case 'home': tap(app.querySelector('#dock [data-value="home"]')); break;
    }
  }
  async function collapse() {
    const sheet = app.querySelector('dialog.delivery-overlay[open]');
    if (!sheet) return;
    const body = sheet.querySelector('.dialog-body');
    if (!motion.matches) {
      await body.animate([{translate:'0 0'}, {translate:'0 100%'}],
        {duration:280,easing:'cubic-bezier(.4,0,.7,1)',fill:'forwards'}).finished;
    }
    sheet.close();
  }
  async function back(step, previous) {
    if (previous.sheetState === 'open' && step.sheetState !== 'open') await collapse();
    if (state.page === step.route && step.sheetState === 'open' && !first('tracking-sheet')) {
      tap(screen.querySelector('.map-handle'));
    }
    if (state.page === step.route) {
      if (!matchesCart(step)) {
        state.cart = cart(step.cartState);
        render(false);
      }
      return true;
    }
    const button = screen.querySelector(`[data-action="go"][aria-label="Back"][data-value="${step.route}"]`);
    if (!button) return false;
    // Restore the canonical data before the native back control renders the destination.
    state.cart = cart(step.cartState);
    state.orders = orders(step);
    state.address = '';
    tap(button);
    return true;
  }
  function geometry(names) {
    const screenBounds = app.getBoundingClientRect();
    const bounds = element => {
      const rect = element.getBoundingClientRect();
      return {x:rect.x-screenBounds.x, y:rect.y-screenBounds.y, w:rect.width, h:rect.height};
    };
    return names.flatMap(name => selectors(name).map(element => {
      let box = bounds(element);
      if (name === 'restaurant-list') {
        const cards = selectors('restaurant-card');
        const top = bounds(first('first-restaurant-photo'));
        const last = bounds(cards.at(-1));
        box = {x:top.x,y:top.y,w:top.w,h:last.y+last.h-top.y};
      }
      const style = getComputedStyle(element);
      const corners = ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']
        .map(key => {
          const [x, y = x] = style[key].split(' ');
          const size = (value, edge) => parseFloat(value) * (value.endsWith('%') ? edge / 100 : 1);
          return [size(x, box.w), size(y, box.h)];
        });
      const container = element.closest('.screen');
      const clip = container ? bounds(container) : null;
      return {...box, corners, clip, target:name};
    })).filter(rect => rect.w > 0 && rect.h > 0);
  }
  async function settle(names = []) {
    const start = performance.now();
    let stable = 0, last = '';
    do {
      await frame();
      const sample = JSON.stringify(geometry(names));
      const moving = app.getAnimations({subtree:true}).some(animation =>
        animation.playState === 'running' && Number.isFinite(animation.effect.getComputedTiming().endTime));
      stable = !moving && sample === last ? stable + 1 : 0;
      last = sample;
    } while (stable < 2 && performance.now() - start < 1200);
  }

  function matchesCart(step) {
    return state.cart.size === step.cartState.length &&
      step.cartState.every(({id, quantity}) => state.cart.get(id)?.quantity === quantity);
  }

  async function apply(step, {direction = 'jump', previous} = {}) {
    if (!routes.has(step.route)) throw new Error('Unsupported presentation route');
    const instant = motion.matches || direction === 'jump';
    document.documentElement.classList.toggle('cs-instant', instant);
    try {
      if (instant) restore(step, false);
      else if (direction === 'next') {
        await forward(step);
        if (state.page !== step.route) restore(step, true);
        else if (step.route === 'restaurant' && !matchesCart(step)) {
          state.cart = cart(step.cartState);
          render(true);
        }
      } else if (!await back(step, previous)) {
        if (document.startViewTransition) {
          const transition = document.startViewTransition(() => restore(step, false));
          // A skipped transition rejects ready even though its state update still completes.
          transition.ready.catch(() => {});
          const deadline = setTimeout(() => transition.skipTransition(), 600);
          try { await transition.finished; }
          finally { clearTimeout(deadline); }
        } else {
          restore(step, false);
          await app.animate([{opacity:.55}, {opacity:1}], {duration:200, easing:'ease-in-out'}).finished;
        }
      }
      if (step.scrollTarget && !instant) await settle([step.scrollTarget]);
      await scroll(step, !instant);
      await settle([...(step.highlight.targets ?? []), step.highlight.arrow].filter(Boolean));
    } finally {
      document.documentElement.classList.remove('cs-instant');
    }
  }
  const style = document.createElement('style');
  style.textContent = `
    .cs-instant *, .cs-instant *::before, .cs-instant *::after { animation-duration:0s!important; transition-duration:0s!important; }
    .cs-instant .delivery-status i, .cs-instant .courier-call { animation:none!important; }
    .cs-tour .screen { will-change:transform; }
    .cs-tour .payment-actions [data-cs] { border-radius:999px; }
    .cs-tour ::view-transition-group(root), .cs-tour ::view-transition-old(root),
    .cs-tour ::view-transition-new(root) { animation-duration:200ms; }
  `;
  document.head.append(style);
  document.documentElement.classList.add('cs-tour');
  if(!new URLSearchParams(location.search).has('deferInitialScreen'))navigate('home', {animate:false});
  window.caseStudyPresentation = {version:1, apply, geometry, settle, screen:app,
    scrollSource:screen, inspect:()=>({route:state.page, cart:[...state.cart].map(([id, line])=>[id,line.quantity]),
      sheet:Boolean(app.querySelector('dialog.delivery-overlay[open]')), scrollTop:screen.scrollTop,
      venue:state.venue, cartBack:state.cartBack, address:state.address,
      orders:state.orders.map(({id,total,address})=>({id,total,address}))})};
}
