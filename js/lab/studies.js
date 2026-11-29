const scrollDistance = 240;
const constrain = (value, min, max) => Math.min(max, Math.max(min, value));

function scrollStudy({stage, listen, invalidate}, label, markup, paint) {
  const scroller = document.createElement('div');
  scroller.className = 'study-scroll';
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', label);
  scroller.style.setProperty('--study-distance', scrollDistance + 'px');
  scroller.innerHTML = `<div class="study-track"><div class="study-pin">${markup}</div></div>`;
  stage.append(scroller);
  listen(scroller, 'scroll', invalidate);
  let previous;
  return {
    resize({height}) {
      scroller.style.setProperty('--study-height', height + 'px');
    },
    reset() { scroller.scrollTop = 0; },
    draw(_dt, reduced) {
      const progress = reduced ? 1 : constrain(scroller.scrollTop / scrollDistance, 0, 1);
      scroller.tabIndex = reduced ? -1 : 0;
      if (progress !== previous) {
        paint(scroller, progress);
        previous = progress;
      }
      return false;
    }
  };
}

export function mountStack(api) {
  return scrollStudy(api, 'Stacking cards scroll area', `
    <div class="study-stack" aria-hidden="true">
      <div><span>Color</span></div>
      <div><span>Type</span></div>
      <div><span>Layout</span></div>
    </div>`, (scroller, progress) => {
      scroller.style.setProperty('--study-spread', (1 - progress).toFixed(3));
    });
}

export function mountLine(api) {
  let path, drawn, dot, length;
  return scrollStudy(api, 'Line drawing scroll area', `
    <svg class="study-line" viewBox="0 0 360 156" aria-hidden="true">
      <path class="study-line-guide" d="M24 123 C 76 123 76 39 135 39 S 197 113 245 113 S 290 35 336 35"/>
      <path class="study-line-drawn" pathLength="1" stroke-dasharray="1"
        d="M24 123 C 76 123 76 39 135 39 S 197 113 245 113 S 290 35 336 35"/>
      <circle r="5" cx="24" cy="123"/>
    </svg>`, (scroller, progress) => {
      if (!path) {
        path = scroller.querySelector('.study-line-guide');
        drawn = scroller.querySelector('.study-line-drawn');
        dot = scroller.querySelector('circle');
        length = path.getTotalLength();
      }
      const {x, y} = path.getPointAtLength(progress * length);
      drawn.setAttribute('stroke-dashoffset', 1 - progress);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
    });
}

export function mountType({stage, listen, invalidate, cleanup}) {
  const surface = document.createElement('div');
  surface.className = 'study-type';
  surface.tabIndex = 0;
  surface.setAttribute('role', 'group');
  surface.setAttribute('aria-label', 'Responsive lettering: Move');
  const line = document.createElement('div');
  line.className = 'study-glyphs';
  line.setAttribute('aria-hidden', 'true');
  const glyphs = Array.from('MOVE', letter => {
    const element = document.createElement('span');
    element.textContent = letter;
    line.append(element);
    return {element, center: 0, x: 0, y: 0};
  });
  surface.append(line);
  stage.append(surface);

  let pointer, keyIndex = -1, reduced = false, touchTimer;
  const clear = () => {
    clearTimeout(touchTimer);
    pointer = undefined;
    keyIndex = -1;
    invalidate();
  };
  cleanup(() => clearTimeout(touchTimer));
  function move(event) {
    if (reduced || !event.isPrimary) return;
    clearTimeout(touchTimer);
    pointer = [event.clientX, event.clientY];
    keyIndex = -1;
    invalidate();
  }
  listen(surface, 'pointerdown', move);
  listen(surface, 'pointermove', move);
  listen(surface, 'pointerleave', event => { if (event.pointerType !== 'touch') clear(); });
  listen(surface, 'pointercancel', clear);
  listen(surface, 'pointerup', event => {
    if (event.pointerType === 'touch') touchTimer = setTimeout(clear, 230);
  });
  listen(surface, 'blur', clear);
  listen(surface, 'keydown', event => {
    if (reduced || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    clearTimeout(touchTimer);
    pointer = undefined;
    keyIndex = keyIndex < 0 ? (event.key === 'ArrowRight' ? 0 : glyphs.length - 1) :
      (keyIndex + (event.key === 'ArrowRight' ? 1 : glyphs.length - 1)) % glyphs.length;
    invalidate();
  });

  return {
    resize() {
      glyphs.forEach(g => { g.center = g.element.offsetLeft + g.element.offsetWidth / 2; });
    },
    reset: clear,
    draw(dt, still) {
      reduced = still;
      surface.tabIndex = still ? -1 : 0;
      const box = pointer && !still ? line.getBoundingClientRect() : null;
      const px = box ? pointer[0] - box.left : glyphs[keyIndex]?.center;
      const py = box ? pointer[1] - box.top - box.height / 2 : 1;
      const factor = still ? 1 : 1 - Math.exp(-dt * 13);
      let moving = false;

      for (const g of glyphs) {
        const dx = g.center - px;
        const distance = Math.hypot(dx, py);
        const strength = !still && Number.isFinite(distance) ? Math.max(0, 1 - distance / 82) * 12 : 0;
        const x = distance > 0 ? dx / distance * strength || 0 : 0;
        const y = distance > 0 ? -py / distance * strength : -strength;
        g.x += (x - g.x) * factor;
        g.y += (y - g.y) * factor;
        const unsettled = Math.abs(x - g.x) + Math.abs(y - g.y) > .08;
        if (!unsettled) { g.x = x; g.y = y; }
        moving ||= unsettled;
      }
      glyphs.forEach(g => {
        g.element.style.transform = `translate(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px)`;
      });
      return moving;
    }
  };
}
