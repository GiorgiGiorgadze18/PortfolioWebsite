"""Verify the Home project transitions without changing production Pages."""
import os
import re
import sys
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import monotonic
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class PagesHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/PortfolioWebsite'))

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            # A navigation can close the previous page's asset requests.
            pass

    def log_message(self, *args):
        pass


if len(sys.argv) > 1:
    BASE = sys.argv[1]
else:
    server = ThreadingHTTPServer(('127.0.0.1', 0), PagesHandler)
    Thread(target=server.serve_forever, daemon=True).start()
    BASE = f'http://127.0.0.1:{server.server_port}/PortfolioWebsite/'


OUT = Path(os.environ.get('PORTFOLIO_LOADER_EVIDENCE', '/tmp/portfolio-home-loaders'))
OUT.mkdir(parents=True, exist_ok=True)

PROJECTS = ['tsero', 'meetab', 'tomford', 'jbl-artwork', 'earthhour']
PAGES = ['index.html', 'projects.html?view=grid', 'lab.html', 'about.html', 'contact.html', '404.html']
WIDTHS = [320, 360, 768, 1280, 1920]
OVERLAY = '.pl-overlay'
LINKS = '#featured .card-actions a'


class LocalLinks(HTMLParser):
    def handle_starttag(self, tag, attributes):
        for attribute, value in attributes:
            if attribute not in ('src', 'href') or not value:
                continue
            url = urlsplit(value)
            if url.netloc or url.scheme or not url.path:
                continue
            path = unquote(url.path).removeprefix('/PortfolioWebsite/')
            assert (ROOT / path).exists(), (self.get_starttag_text(), path)


def monitor(page):
    problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))
    page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
    page.on('response', lambda response: problems.append(f'{response.status} {response.url}')
            if response.url.startswith(BASE) and response.status >= 400 else None)
    return problems


def verify_pages(browser):
    page = browser.new_page(reduced_motion='reduce')
    problems = monitor(page)
    for path in PAGES:
        assert page.goto(BASE + path).ok
        if path.startswith('index'):
            expect(page.locator(LINKS)).to_have_count(5)
        for width in WIDTHS:
            page.set_viewport_size({'width': width, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (path, width)
        expect(page.locator(OVERLAY)).to_have_count(0)
        LocalLinks().feed((ROOT / urlsplit(path).path).read_text())
    assert not problems, problems
    page.close()


def verify_projects(browser, engine, width):
    page = browser.new_page(viewport={'width': width, 'height': 844}, has_touch=width < 400)
    problems = monitor(page)
    for index, project in enumerate([*PROJECTS, 'exhibition']):
        page.goto(BASE + 'index.html')
        link = page.locator(LINKS).nth(index) if project != 'exhibition' else page.get_by_role('link', name='See All')
        assert link.count() == 1
        dest = link.evaluate('link => link.href')
        start = monotonic()
        link.press('Enter')
        card = page.locator(f'.pl-card[data-pl="{project}"]')
        expect(card).to_be_visible()
        expect(card.get_by_role('status')).to_have_text(re.compile('^Loading '))
        assert page.evaluate("""() => {
          const main = getComputedStyle(document.querySelector('main'));
          return main.display !== 'none' && main.visibility === 'visible' && +main.opacity === 1;
        }""")
        bounds = card.bounding_box()
        assert abs(bounds['x'] + bounds['width'] / 2 - width / 2) < 2
        assert abs(bounds['y'] + bounds['height'] / 2 - 422) < 2
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if engine == 'chromium':
            page.wait_for_timeout(1000)
            page.screenshot(path=OUT / f'{project}-{width}.png')
        page.wait_for_url(dest, wait_until='domcontentloaded')
        assert monotonic() - start >= 1.8
        if project != 'exhibition':
            card_id = urlsplit(dest).fragment
            expect(page.locator(f'[id="{card_id}"]')).to_be_focused()
            expect(page.locator('.mobile-project-dialog[open]')).to_have_count(0)
        expect(page.locator(OVERLAY)).to_have_count(0)
    assert not problems, problems
    page.close()


def verify_back_and_cancel(browser):
    page = browser.new_page(viewport={'width': 320, 'height': 570})
    problems = monitor(page)
    page.add_init_script("""addEventListener('pageshow', event => {
      document.documentElement.dataset.plTestPersisted = String(event.persisted);
    });""")
    page.goto(BASE + 'index.html')
    link = page.locator(LINKS).first
    link.press('Enter')
    page.evaluate("""() => {
      const link = document.querySelector('#featured .card-actions a');
      link.click();
      document.querySelector('.pl-overlay').click();
    }""")
    expect(page.locator(OVERLAY)).to_have_count(1)
    assert page.locator('.pl-card').bounding_box()['width'] == 288
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.keyboard.press('Escape')
    expect(link).to_be_focused()
    expect(page.locator(OVERLAY)).to_have_count(0)
    page.wait_for_timeout(3050)
    assert page.url.endswith('/index.html')

    dest = link.evaluate('link => link.href')
    link.press('Enter')
    page.wait_for_url(dest)
    page.evaluate('history.back()')
    expect(page).to_have_url(BASE + 'index.html')
    expect(page.locator('html')).to_have_attribute('data-pl-test-persisted', re.compile('true|false'))
    expect(page.locator(OVERLAY)).to_have_count(0)
    persisted = page.locator('html').get_attribute('data-pl-test-persisted')
    if persisted != 'true':
        # Also exercise the persisted handler when the runner reloads on Back.
        link.press('Enter')
        expect(page.locator(OVERLAY)).to_have_count(1)
        page.evaluate("""dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}))""")
        expect(page.locator(OVERLAY)).to_have_count(0)

    for options in ({'modifiers': ['Control']}, {'button': 'middle'}):
        with page.context.expect_page() as opened:
            link.click(**options)
        tab = opened.value
        tab.wait_for_url(dest)
        expect(page.locator(OVERLAY)).to_have_count(0)
        tab.close()
    link.evaluate("link => link.target = '_blank'")
    with page.context.expect_page() as opened:
        link.click()
    opened.value.wait_for_url(dest)
    expect(page.locator(OVERLAY)).to_have_count(0)
    page.evaluate("""() => {
      const link = document.querySelector('#featured .card-actions a');
      link.target = '';
      link.hash = '#project/not-themed';
      link.click();
    }""")
    expect(page.locator('.pl-card[data-pl="exhibition"]')).to_be_visible()
    page.keyboard.press('Escape')
    assert not problems, problems
    print(f'Back passed, actual bfcache restore: {persisted}', flush=True)
    page.close()


def verify_reduced_and_no_script(browser):
    page = browser.new_page(reduced_motion='reduce')
    problems = monitor(page)
    page.goto(BASE + 'index.html')
    link = page.locator(LINKS).first
    dest = link.evaluate('link => link.href')
    start = monotonic()
    link.press('Enter')
    expect(page.locator(OVERLAY)).to_be_visible()
    assert page.locator('.pl-card').evaluate("card => card.getAnimations({subtree:true}).length === 0")
    assert page.locator('.pl-progress-fill').evaluate("fill => getComputedStyle(fill).transform === 'none'")
    page.wait_for_url(dest, wait_until='commit')
    assert .62 <= monotonic() - start < 1.3
    assert not problems, problems
    page.close()
    page = browser.new_page(java_script_enabled=False)
    page.goto(BASE + 'index.html')
    page.locator(LINKS).first.click()
    page.wait_for_url(dest)
    expect(page.locator(OVERLAY)).to_have_count(0)
    page.close()


def verify_slow_network(browser):
    page = browser.new_page()
    page.goto(BASE + 'index.html')
    session = page.context.new_cdp_session(page)
    session.send('Network.enable')
    session.send('Network.emulateNetworkConditions', {
        'offline': False, 'latency': 500, 'downloadThroughput': 50_000,
        'uploadThroughput': 50_000, 'connectionType': 'cellular3g',
    })
    start = monotonic()
    with page.expect_request(lambda request: request.is_navigation_request() and 'projects.html?' in request.url):
        page.locator(LINKS).first.press('Enter')
    regular = monotonic() - start
    assert 2.30 <= regular <= 3.2, regular
    page.wait_for_url('**#project/tsero')
    session.send('Network.disable')

    page.goto(BASE + 'index.html')
    session.send('Network.enable')
    session.send('Network.setCacheDisabled', {'cacheDisabled': True})
    session.send('Network.emulateNetworkConditions', {
        'offline': False, 'latency': 4500, 'downloadThroughput': 50_000,
        'uploadThroughput': 50_000, 'connectionType': 'cellular3g',
    })
    deadlines = []
    def record_deadline(message):
        if message.text.startswith('pl-test-deadline-ms='):
            deadlines.append(float(message.text.split('=', 1)[1]))

    page.on('console', record_deadline)
    with page.expect_request(lambda request: request.is_navigation_request() and 'projects.html?' in request.url):
        page.locator(LINKS).first.evaluate("""link => {
          const startedAt = performance.now();
          const setTimer = window.setTimeout;
          window.setTimeout = (callback, delay, ...args) => {
            if (delay < 2900 || delay > 3000) return setTimer(callback, delay, ...args);
            return setTimer(() => {
              console.debug('pl-test-deadline-ms=' + (performance.now() - startedAt));
              callback(...args);
            }, delay);
          };
          link.click();
          window.setTimeout = setTimer;
        }""")
    assert len(deadlines) == 1, deadlines
    capped = deadlines[0] / 1000
    assert 2.95 <= capped <= 3.03, capped
    session.send('Network.disable')
    page.wait_for_url('**#project/tsero', wait_until='commit')
    print(f'Slow 3G navigation at {regular:.2f}s, prefetch delayed beyond deadline at {capped:.2f}s', flush=True)
    page.close()


with sync_playwright() as playwright:
    options = [(playwright.chromium, '/usr/bin/chromium'), (playwright.webkit, '/workspace/portfolio-work/webkit-launch.sh')]
    for engine, executable in options:
        launch = {'executable_path': executable}
        if engine.name == 'chromium':
            launch['ignore_default_args'] = ['--disable-back-forward-cache']
        browser = engine.launch(**launch)
        verify_pages(browser)
        print(f'{engine.name}: page and link checks passed', flush=True)
        for width in [360, 1280]:
            verify_projects(browser, engine.name, width)
            print(f'{engine.name}: all six loaders passed at {width}px', flush=True)
        verify_reduced_and_no_script(browser)
        if engine.name == 'chromium':
            verify_back_and_cancel(browser)
            verify_slow_network(browser)
        print(f'{engine.name}: 6 pages, 5 viewport widths, 6 loaders on desktop and phone, Reduced Motion, and no-JS links passed', flush=True)
        browser.close()
