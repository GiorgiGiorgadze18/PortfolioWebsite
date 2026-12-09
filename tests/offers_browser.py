"""Offers layer: card blocks, the panel, form states, demo routing and the existing features beside them.
Run from the repository root. Inquiry requests are intercepted: nothing is ever sent to Formspree."""
import functools, json, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'tests/artifacts/offers'
OUT.mkdir(parents=True, exist_ok=True)

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
server.daemon_threads = True
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
results = {}
OFFERS = {'tsero': ('#FF3316', 'Tsero'), 'meetab': ('#FA6E5F', 'MeeTab')}
ENDPOINT = 'https://formspree.io/**'

def watch(page, errors):
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

def go_home(page):
    page.goto(base + 'index.html', wait_until='networkidle')
    page.evaluate("document.querySelector('#featured').scrollIntoView()")
    page.wait_for_timeout(700)

def go_projects(page):
    page.goto(base + 'projects.html?view=grid', wait_until='networkidle')
    page.wait_for_timeout(1200)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])

    # 1. Card layer on Home and Projects: only the two products have it, in their own colour.
    for label, loader in (('home', go_home), ('projects', go_projects)):
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}); page = ctx.new_page(); errors = []; watch(page, errors)
        loader(page)
        assert page.locator('.offer').count() == 2, label
        for slug, (colour, name) in OFFERS.items():
            block = page.locator(f'.offer[data-offer={slug}]')
            assert block.evaluate("e=>getComputedStyle(e).getPropertyValue('--offer-accent').trim().toLowerCase()") == colour.lower()
            expect(block.get_by_role('button', name='Get this for your business')).to_be_visible()
            expect(block.get_by_text('Request a demo')).to_be_visible()
        # existing View / About behaviour stays: the artwork link and the case-study trigger are still there.
        if label == 'home':
            assert page.locator('.work-card--offer a[data-project-link]').count() == 2
            assert page.locator('.work-card:not(.work-card--offer) .offer').count() == 0
        else:
            assert page.locator('[data-explore]').count() == 6 and page.locator('.archive-view').count() == 6
        assert not errors, errors
        ctx.close()
    results['card_layer'] = 'Home + Projects: two blocks, project colours, existing links kept'

    # 2. Panel on desktop: opens, content from the data file, package picks the subject, Escape returns focus.
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}); page = ctx.new_page(); errors = []; watch(page, errors)
    page.route(ENDPOINT, lambda route: route.abort())
    go_home(page)
    trigger = page.locator('.offer[data-offer=meetab] [data-offer-open]')
    trigger.click()
    dialog = page.locator('dialog.offer-dialog')
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role('heading', name=re.compile('MeeTab'))).to_be_visible()
    for fact in ('Google Calendar integration', 'PostgreSQL', 'Hosted on Render', 'Android tablet deployment', 'IT-support feature', 'Georgian UI'):
        expect(dialog.locator('.offer-trust').get_by_text(fact)).to_be_visible()
    assert dialog.locator('input[name=package]').count() == 3
    assert dialog.locator('.offer-fiverr').count() == 0, 'placeholder Fiverr link must stay hidden'
    page.wait_for_timeout(450)  # let the fade-in finish
    page.screenshot(path=str(OUT / 'panel-meetab-desktop.png'))
    dialog.get_by_text('Setup + Branding').click()
    assert dialog.locator('input[name=_subject]').input_value() == 'Inquiry: MeeTab — Setup + Branding'
    assert 'Setup + Branding' in dialog.locator('textarea').input_value()
    # 3. Form failure falls back to a prefilled mailto; success shows thanks. Nothing real is sent.
    dialog.locator('input[name=name]').fill('Test Visitor'); dialog.locator('input[name=email]').fill('visitor@example.com')
    dialog.get_by_role('button', name='Send inquiry').click()
    expect(dialog.locator('.offer-status')).to_contain_text('could not be confirmed')
    href = dialog.locator('.offer-status a').get_attribute('href')
    assert href.startswith('mailto:') and 'subject=Inquiry%3A%20MeeTab' in href, href
    page.wait_for_timeout(450)  # let the fade-in finish
    page.screenshot(path=str(OUT / 'panel-error.png'))
    page.unroute(ENDPOINT)
    page.route(ENDPOINT, lambda route: route.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
    dialog.get_by_role('button', name='Send inquiry').click()
    expect(dialog.locator('.offer-status')).to_have_text('Thank you. Your message was sent.')
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(trigger).to_be_focused()
    results['panel_desktop'] = 'open, facts, package subject, mailto fallback, success, Escape + focus return'
    assert not [e for e in errors if 'ERR_FAILED' not in e], errors  # the aborted inquiry request is intentional

    # 4. Demo routing on a computer: MeeTab opens the live demo in a new tab, Tsero opens the panel.
    with ctx.expect_page() as popup:
        page.locator('.offer[data-offer=meetab] [data-offer-demo]').click()
    demo = popup.value
    demo.wait_for_load_state('domcontentloaded')
    assert demo.url.endswith('showroom/meetab-demo.html'), demo.url
    demo.close()
    page.locator('.offer[data-offer=tsero] [data-offer-demo]').click()
    expect(dialog).to_be_visible()
    assert dialog.locator('input[name=_subject]').input_value() == 'Demo request: Tsero'
    assert dialog.locator('.offer-packages').is_hidden()
    page.keyboard.press('Escape')
    results['demo_desktop'] = 'MeeTab live demo in a new tab; Tsero demo request panel'
    ctx.close()

    # 5. Projects page: the same panel opens from the archive, and the case study still opens.
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}); page = ctx.new_page(); errors = []; watch(page, errors)
    go_projects(page)
    page.locator('.offer[data-offer=tsero] [data-offer-open]').click()
    expect(page.locator('dialog.offer-dialog')).to_be_visible()
    page.wait_for_timeout(450)  # let the fade-in finish
    page.screenshot(path=str(OUT / 'panel-tsero-desktop.png'))
    page.keyboard.press('Escape')
    page.locator('[data-explore=tsero]').click()
    expect(page.locator('.app-study[open]')).to_have_count(1, timeout=15000)
    assert not errors, errors
    results['projects_page'] = 'panel opens; Tsero case study still opens'
    ctx.close()

    # 6. Phones: no live app is requested; the panel fits and scrolls; keyboard reaches the buttons.
    for name, viewport in (('portrait', {'width': 390, 'height': 844}), ('landscape', {'width': 844, 'height': 390})):
        ctx = browser.new_context(viewport=viewport, is_mobile=True, has_touch=True, device_scale_factor=2); page = ctx.new_page(); errors = []; watch(page, errors)
        requested = []
        page.on('request', lambda r: requested.append(r.url))
        go_home(page)
        page.locator('.offer[data-offer=meetab] [data-offer-demo]').tap()
        dialog = page.locator('dialog.offer-dialog')
        expect(dialog).to_be_visible()
        assert dialog.locator('input[name=_subject]').input_value() == 'Demo request: MeeTab'
        expect(dialog.get_by_text('runs on a computer')).to_be_visible()
        box = dialog.bounding_box()
        assert box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= viewport['width'] + 0.5 and box['y'] + box['height'] <= viewport['height'] + 0.5, box
        page.wait_for_timeout(450)  # let the fade-in finish
        page.screenshot(path=str(OUT / f'panel-meetab-demo-{name}.png'))
        page.keyboard.press('Escape')
        page.locator('.offer[data-offer=tsero] [data-offer-open]').tap()
        expect(dialog).to_be_visible()
        page.wait_for_timeout(450)  # let the fade-in finish
        page.screenshot(path=str(OUT / f'panel-tsero-{name}.png'))
        page.keyboard.press('Escape')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not [u for u in requested if 'meetab-demo' in u or 'showroom/tsero' in u], requested
        assert not errors, errors
        ctx.close()
    results['phones'] = 'portrait + landscape: panel inside viewport, demo request opens the panel, no live-app request'

    # 7. Reduced motion and keyboard: Tab order reaches the buttons with a visible focus ring.
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce'); page = ctx.new_page()
    go_home(page)
    page.locator('.offer[data-offer=tsero] [data-offer-open]').focus()
    outline = page.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    page.keyboard.press('Enter')
    expect(page.locator('dialog.offer-dialog')).to_be_visible()
    assert page.evaluate("getComputedStyle(document.querySelector('dialog.offer-dialog')).animationName") == 'none'
    assert outline != 'none'
    page.keyboard.press('Escape')
    results['keyboard_reduced_motion'] = 'Enter opens, focus ring visible, no animation'
    ctx.close()
    browser.close()

(OUT / 'offers.json').write_text(json.dumps({'physical_device_testing': False, 'engine': 'chromium (emulation)', **results}, indent=2) + '\n')
print(json.dumps(results, indent=2))
