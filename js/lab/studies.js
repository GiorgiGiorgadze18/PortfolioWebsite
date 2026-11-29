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
