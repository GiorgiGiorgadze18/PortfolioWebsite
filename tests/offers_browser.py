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
            expect(block.locator('[data-offer-open]')).to_be_visible()
            expect(block.get_by_role('link', name='Try a demo')).to_be_visible()
            expect(block.get_by_text('Price by agreement')).to_be_visible()
        assert page.locator('text=/fiverr/i').count() == 0 and 'TODO_EDIT_ME' not in page.content()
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
    for fact in ('Google Calendar', 'PostgreSQL', 'Hosted on Render', 'Android tablets', 'Tested with 12 rooms', 'Georgian UI'):
        expect(dialog.locator('.offer-trust').get_by_text(fact, exact=True)).to_be_visible()
    assert dialog.locator('input[name=package]').count() == 2
    for text in ('Price by agreement', 'bank transfer', 'What happens next', 'Formspree'):
        expect(dialog.get_by_text(re.compile(text, re.I)).first).to_be_visible()
    assert dialog.locator('.offer-steps li').count() == 4
    assert 'fiverr' not in dialog.inner_text().lower() and 'TODO_EDIT_ME' not in dialog.inner_html()
    page.wait_for_timeout(450)  # let the fade-in finish
    page.screenshot(path=str(OUT / 'panel-meetab-desktop.png'))
    dialog.get_by_text('Installation + monthly support').click()
    assert dialog.locator('input[name=_subject]').input_value() == 'Inquiry: MeeTab — Installation + monthly support'
    assert 'Installation + monthly support' in dialog.locator('textarea').input_value()
    # Language switch keeps typed details and the chosen option; the subject stays English for the inbox.
    dialog.locator('input[name=name]').fill('Test Visitor')
    dialog.locator('[data-offer-lang=ka]').click()
    expect(dialog.get_by_role('heading', name=re.compile('თქვენი ოფისისთვის'))).to_be_visible()
    assert dialog.locator('input[name=name]').input_value() == 'Test Visitor'
    assert dialog.locator('input[data-id=support]').is_checked()
    assert dialog.locator('input[name=_subject]').input_value() == 'Inquiry: MeeTab — Installation + monthly support'
    assert dialog.locator('input[name=language]').input_value() == 'Georgian'
    expect(page.locator('#featured .offer[data-offer=tsero] [data-offer-open]')).to_have_text('Tsero-ს შეძენა')
    page.wait_for_timeout(450)
    page.screenshot(path=str(OUT / 'panel-meetab-ka.png'))
    dialog.locator('[data-offer-lang=en]').click()
    expect(dialog.get_by_role('heading', name=re.compile('For your office'))).to_be_visible()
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
    expect(dialog.locator('.offer-status')).to_contain_text('Thank you. Your message was sent.')
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(trigger).to_be_focused()
    results['panel_desktop'] = 'open, facts, package subject, mailto fallback, success, Escape + focus return'
    assert not [e for e in errors if 'ERR_FAILED' not in e], errors  # the aborted inquiry request is intentional

    # 4. Try a demo on a computer: both open the interactive demo already on this site, in a new tab.
    for slug, path in (('meetab', 'showroom/meetab-demo.html'), ('tsero', 'showroom/tsero/index.html?start=home')):
        with ctx.expect_page() as popup:
            page.locator(f'.offer[data-offer={slug}] [data-offer-demo]').click()
        demo = popup.value
        demo.wait_for_load_state('domcontentloaded')
        assert demo.url.endswith(path), demo.url
        demo.close()
    expect(dialog).not_to_be_visible()
    results['demo_desktop'] = 'Try a demo opens the MeeTab and Tsero demos in a new tab'
    ctx.close()

    # 5. Projects page: the same panel opens from the archive, and the case study still opens.
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}); page = ctx.new_page(); errors = []; watch(page, errors)
    go_projects(page)
    page.locator('.offer[data-offer=tsero] [data-offer-open]').click()
    expect(page.locator('dialog.offer-dialog')).to_be_visible()
    expect(page.locator('#offer-title')).to_have_text('Tsero · Exclusive sale')
    assert page.locator('dialog.offer-dialog input[name=package]').count() == 0
    for text in ('Front-end code', 'Vector', 'brand guide', 'UI kit', 'placeholder restaurant photos', 'rare exception'):
        expect(page.locator('dialog.offer-dialog').get_by_text(re.compile(text, re.I)).first).to_be_visible()
    page.wait_for_timeout(450)  # let the fade-in finish
    page.screenshot(path=str(OUT / 'panel-tsero-desktop.png'))
    page.keyboard.press('Escape')
    page.locator('[data-explore=tsero]').click()
    expect(page.locator('.app-study[open]')).to_have_count(1, timeout=15000)
    assert not errors, errors
    results['projects_page'] = 'panel opens; Tsero case study still opens'
    ctx.close()

    # 5b. 3D showroom: one quiet link in the inspector of Tsero and MeeTab only; Escape closes the panel, not the project.
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); page = ctx.new_page(); errors = []; watch(page, errors)
    page.goto(base + 'projects.html?view=3d', timeout=90000)
    stage = page.locator('#museum-frame')
    link = page.locator('#inspector-offer')
    stage.locator('.device-label[data-id="tsero"]').click()
    expect(link).to_have_text('Exclusive sale · ask about buying →')
    link.click()
    expect(page.locator('#offer-title')).to_have_text('Tsero · Exclusive sale')
    page.keyboard.press('Escape')
    expect(page.locator('dialog.offer-dialog')).not_to_be_visible()
    expect(page.locator('#project-inspector')).to_have_attribute('aria-hidden', 'false')
    expect(link).to_be_focused()
    page.wait_for_timeout(600)
    stage.screenshot(path=str(OUT / 'showroom-inspector-tsero.png'))
    page.locator('#reset-view').click()
    stage.locator('.device-label[data-id="jbl"]').click()
    expect(link).to_have_text('Available for your office →')
    page.locator('#reset-view').click()
    page.get_by_role('button', name='Graphic Design', exact=True).click()
    page.wait_for_timeout(1500)
    stage.locator('.device-label[data-id="tomford"]').click()
    expect(page.locator('#inspector-title')).to_have_text('Tom Ford Tobacco Vanille')
    expect(link).to_be_hidden()
    assert not [e for e in errors if 'GL_' not in e], errors
    results['showroom'] = 'inspector link on Tsero and MeeTab only; Escape closes the panel and keeps the project open'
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
        assert dialog.locator('input[name=_subject]').input_value() == 'Demo question: MeeTab'
        assert dialog.locator('.offer-packages').count() == 0 or dialog.locator('.offer-packages').is_hidden()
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
