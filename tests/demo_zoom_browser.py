"""Try a demo opens the showroom in demo mode (no new window), and the showroom zooms further.

Run: python3 tests/demo_zoom_browser.py [base-url]   (default http://127.0.0.1:8765/)
Chromium emulation only: touch is emulated, no physical iPad or iPhone was used.
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import expect as _expect, sync_playwright


expect = _expect
_expect.set_options(timeout=60000)

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/').rstrip('/') + '/'
OUT = Path(__file__).parent / 'artifacts' / 'demo-zoom'
OUT.mkdir(parents=True, exist_ok=True)
results = {}


def zoom_percent(page):
    return int(page.locator('#zoom-controls [data-zoom=reset]').inner_text().rstrip('%'))


def portal_width(page):
    return page.evaluate("document.querySelector('#screen-portal').getBoundingClientRect().width")


def settle(page, ms=900):
    page.wait_for_timeout(ms)


def stable(page, read, tries=120):
    """Software rendering is slow (a few frames a second), so wait until the eased zoom stops changing."""
    last, still = None, 0
    for _ in range(tries):
        value = read()
        still = still + 1 if last is not None and abs(value - last) < .08 else 0
        if still >= 4:
            return value
        last = value
        page.wait_for_timeout(250)
    return last


def until(page, read, ok, timeout=40000):
    """Poll a measurement until it satisfies ok(); the eased zoom needs a few seconds under software rendering."""
    waited, value = 0, read()
    while not ok(value) and waited < timeout:
        page.wait_for_timeout(250)
        waited += 250
        value = read()
    assert ok(value), value
    return value


def launch(p):
    return p.chromium.launch(executable_path='/usr/bin/chromium',
                             args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])


def desktop(browser):
    context = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = context.new_page()
    page.set_default_timeout(60000)
    errors, popups = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    context.on('page', lambda new: popups.append(new.url))

    # A Try a demo link from the Home page goes to the showroom, in the same tab, with the demo on.
    page.goto(BASE + 'index.html', wait_until='load')
    link = page.locator('[data-offer-demo=tsero]')
    expect(link).to_have_attribute('href', 'projects.html?view=3d&demo=tsero')
    assert link.get_attribute('target') is None, 'the demo link must not open a new window'
    link.scroll_into_view_if_needed()
    link.click()
    page.wait_for_url('**/projects.html**')
    expect(page.locator('#inspector-title')).to_have_text('Tsero App')
    expect(page.locator('#try-preview')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#demo-status')).to_have_text('DEMO ACTIVE')
    assert 'demo=' not in page.url, page.url
    assert len(context.pages) == 1 and not popups, 'no new window may open'
    base_width = stable(page, lambda: portal_width(page))
    page.screenshot(path=OUT / 'desktop-demo-1x.png')

    # Zoom: wheel over the stage, keyboard, buttons. Past the old 165% limit and up to 300%.
    stage = page.locator('#museum-frame').bounding_box()
    # Outside the live app: the Tsero demo is a plain same-origin frame and keeps its own wheel scrolling.
    page.mouse.move(stage['x'] + 60, stage['y'] + stage['height'] * .5)
    for _ in range(30):
        page.mouse.wheel(0, -120)
    assert zoom_percent(page) == 300, zoom_percent(page)
    zoomed = until(page, lambda: portal_width(page), lambda w: w > base_width * 2.5)
    expect(page.locator('#zoom-controls [data-zoom=in]')).to_be_disabled()
    page.wait_for_timeout(6000)  # let the eased zoom and the live frame finish painting
    page.screenshot(path=OUT / 'desktop-demo-300.png')
    page.locator('#zoom-controls [data-zoom=out]').click()
    settle(page, 300)
    assert 200 <= zoom_percent(page) <= 230, zoom_percent(page)
    page.keyboard.press('0')
    settle(page, 300)
    assert zoom_percent(page) == 100
    page.keyboard.press('+')
    page.keyboard.press('+')
    settle(page, 300)
    assert zoom_percent(page) == 182, zoom_percent(page)
    page.locator('#zoom-controls [data-zoom=reset]').click()
    # (the device leans a little towards the pointer, so allow a few percent)
    until(page, lambda: portal_width(page), lambda w: abs(w - base_width) < base_width * .08)

    # The demo can still be used while zoomed in (the live app is inside the frame).
    page.locator('#zoom-controls [data-zoom=in]').click()
    settle(page)
    assert page.locator('#screen-portal iframe:visible').count() == 1

    # A second Try a demo (MeeTab) clicked inside the showroom page switches without reloading.
    page.evaluate("document.querySelector('[data-offer-demo=meetab]').click()")
    expect(page.locator('#inspector-title')).to_have_text('MeeTab', timeout=30000)
    expect(page.locator('#try-preview')).to_have_attribute('aria-pressed', 'true', timeout=30000)
    assert len(context.pages) == 1 and not popups
    settle(page, 1200)
    page.screenshot(path=OUT / 'desktop-meetab-demo.png')
    assert not errors, errors
    results['desktop'] = {'max_zoom_percent': 300, 'portal_growth': round(zoomed / base_width, 2)}
    context.close()


def tablet(browser):
    context = browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True, is_mobile=True,
                                  device_scale_factor=2)
    page = context.new_page()
    page.set_default_timeout(60000)
    requests, errors = [], []
    page.on('request', lambda request: requests.append(request.url))
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + 'projects.html?view=3d&demo=meetab', wait_until='load')
    expect(page.locator('#inspector-title')).to_have_text('MeeTab')
    expect(page.locator('#try-preview')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#desktop-demo-notice')).to_be_visible()
    assert not any('meetab-demo.html' in url or '/showroom/tsero/' in url for url in requests), 'a tablet must not load the live app'
    assert page.locator('#screen-portal iframe').count() == 0
    settle(page, 1200)
    base_width = page.evaluate("document.querySelector('#desktop-demo-notice').getBoundingClientRect().width")
    page.screenshot(path=OUT / 'tablet-preview-1x.png')

    # Buttons work with a finger.
    for _ in range(3):
        page.locator('#zoom-controls [data-zoom=in]').tap()
    settle(page)
    percent = zoom_percent(page)
    assert percent > 240, percent
    notice_width = lambda: page.evaluate("document.querySelector('#desktop-demo-notice').getBoundingClientRect().width")
    zoomed_width = until(page, notice_width, lambda w: w > base_width * 2)
    page.screenshot(path=OUT / 'tablet-preview-zoomed.png')

    # A real two-finger pinch (touch events from the browser's own input layer).
    page.locator('#zoom-controls [data-zoom=reset]').tap()
    until(page, notice_width, lambda w: abs(w - base_width) < base_width * .05)
    cdp = context.new_cdp_session(page)
    box = page.locator('#museum-frame').bounding_box()
    cx, cy = box['x'] + box['width'] * .4, box['y'] + box['height'] * .45

    def touch(kind, points):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    touch('touchStart', [{'x': cx - 40, 'y': cy, 'id': 1}, {'x': cx + 40, 'y': cy, 'id': 2}])
    for step in range(1, 9):
        spread = 40 + step * 22
        touch('touchMove', [{'x': cx - spread, 'y': cy, 'id': 1}, {'x': cx + spread, 'y': cy, 'id': 2}])
        page.wait_for_timeout(30)
    touch('touchEnd', [])
    pinched = zoom_percent(page)
    assert pinched > 200, pinched
    until(page, notice_width, lambda w: w > base_width * 1.8)

    # A one-finger drag moves a zoomed still preview.
    before = page.evaluate("document.querySelector('#desktop-demo-notice').getBoundingClientRect().x")
    touch('touchStart', [{'x': cx, 'y': cy, 'id': 1}])
    for step in range(1, 7):
        touch('touchMove', [{'x': cx - step * 15, 'y': cy, 'id': 1}])
        page.wait_for_timeout(30)
    touch('touchEnd', [])
    page.wait_for_timeout(4000)
    after = page.evaluate("document.querySelector('#desktop-demo-notice').getBoundingClientRect().x")
    assert after < before - 40, (before, after)
    page.screenshot(path=OUT / 'tablet-pinch-pan.png')
    assert not errors, errors
    results['tablet'] = {'buttons_percent': percent, 'pinch_percent': pinched, 'drag_px': round(before - after)}
    context.close()


def phone(browser):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True,
                                  device_scale_factor=2)
    page = context.new_page()
    page.set_default_timeout(60000)
    requests, errors = [], []
    page.on('request', lambda request: requests.append(request.url))
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + 'projects.html?view=3d&demo=tsero', wait_until='load')
    expect(page.locator('#try-preview')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#desktop-demo-notice')).to_be_visible()
    settle(page, 1200)
    assert not any('/showroom/tsero/' in url or 'meetab-demo.html' in url for url in requests)
    page.screenshot(path=OUT / 'phone-portrait.png')
    page.set_viewport_size({'width': 844, 'height': 390})
    settle(page, 900)
    expect(page.locator('#desktop-demo-notice')).to_be_visible()
    page.screenshot(path=OUT / 'phone-landscape.png')
    assert not errors, errors
    results['phone'] = {'live_app_requests': 0}
    context.close()


with sync_playwright() as p:
    browser = launch(p)
    for name, run in (('desktop', desktop), ('tablet', tablet), ('phone', phone)):
        run(browser)
        print(name, 'PASS', flush=True)
    browser.close()
(OUT / 'results.json').write_text(json.dumps({'engine': 'chromium (emulation)', 'physical_device_testing': False, **results}, indent=2))
print(json.dumps(results))
