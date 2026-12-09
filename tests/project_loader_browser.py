"""Home → Projects loaders: timing, real progress, cache hand-off, mobile policy and keyboard.

Serves the site like GitHub Pages (Cache-Control: max-age=600) with an adjustable
bandwidth limit, so slow connections are real rather than faked. Chromium emulation only;
no physical iPhone or Android device was used.

    python3 tests/project_loader_browser.py [evidence-dir]
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread, Lock
from urllib.parse import urlsplit
import functools, json, os, re, sys, time
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/project-loader-evidence')
OUT.mkdir(parents=True, exist_ok=True)
PAGE = 'projects.html?view=grid&archive=1'
LIVE_APPS = ('meetab-demo.html', 'showroom/tsero')
PROJECTS = {  # data-project id: (loader key, colour from the approved previews)
    'tsero': ('tsero', '#FF3316'),
    'jbl': ('meetab', '#FA6E5F'),
    'tomford': ('tomford', '#f0b45a'),
    'jbl-artwork': ('jbl', '#ff8a3d'),
    'earthhour': ('earthhour', '#AD94D9'),
}

class State:
    bytes_per_second = 0       # 0 = unlimited
    fail_projects_html = False
    stall = False              # hold every response open (never finishes)
    log = []
    lock = Lock()
    clock = 0.0                # when the shared link is next free

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'public, max-age=600')
        super().end_headers()
    def do_GET(self):
        path = urlsplit(self.path)
        with State.lock: State.log.append((time.time(), self.path))
        if State.fail_projects_html and path.path.endswith('projects.html'):
            self.send_error(503); return
        if State.stall and not path.path.endswith(('index.html', '/')) and 'project-loader' not in path.path:
            time.sleep(60); return
        super().do_GET()
    def copyfile(self, source, outputfile):
        limit = State.bytes_per_second
        while True:
            chunk = source.read(8192)
            if not chunk: break
            outputfile.write(chunk)
            if limit:  # one shared link: parallel downloads divide the bandwidth
                outputfile.flush()
                with State.lock:
                    State.clock = max(State.clock, time.time()) + len(chunk) / limit
                    wait = State.clock - time.time()
                time.sleep(max(0, wait))

server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
server.daemon_threads = True
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
results = {}

def reset(**kw):
    State.bytes_per_second = kw.get('bps', 0)
    State.fail_projects_html = kw.get('fail', False)
    State.stall = kw.get('stall', False)
    with State.lock: State.log.clear()

def hits(prefix=None):
    with State.lock: return [p for _, p in State.log if prefix is None or prefix in p]

def open_home(browser, **ctx):
    context = browser.new_context(ignore_https_errors=True, **ctx)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + 'index.html', wait_until='networkidle')
    page.evaluate("document.querySelector('#featured').scrollIntoView()")
    page.wait_for_timeout(600)
    return context, page, errors

def progress_samples(page, seconds, step=0.25):
    values = []
    end = time.time() + seconds
    while time.time() < end:
        try:
            values.append(float(page.evaluate("document.querySelector('dialog.pl')?.style.getPropertyValue('--p')||'-1'")))
        except Exception:
            break
        page.wait_for_timeout(int(step * 1000))
    return values

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])

    # 1. The manifest covers what a fresh visit downloads, and never a live application.
    reset()
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(base + PAGE + '#project/tsero', wait_until='networkidle')
    page.wait_for_timeout(1500)
    manifest = (root / 'data/projects-preload.mjs').read_text()
    fetched = {urlsplit(u).path.lstrip('/') + (('?' + urlsplit(u).query) if urlsplit(u).query else '') for u in hits()}
    missing = sorted(u for u in fetched if u != PAGE and f'"{u}"' not in manifest)
    assert not missing, f'run tools/build_preload_manifest.py; not in manifest: {missing}'
    assert not any(app in manifest for app in LIVE_APPS)
    results['manifest_covers_fresh_visit'] = len(fetched)
    ctx.close()

    # 2. Good connection: every project, about 1–2 s, own colour, then cached hand-off.
    timings = {}
    for pid, (key, colour) in PROJECTS.items():
        reset()
        ctx, page, errors = open_home(browser, viewport={'width': 1280, 'height': 800})
        link = page.locator(f'#featured [data-project="{pid}"] a[data-project-link]')
        with State.lock: State.log.clear()
        started = time.time()
        page.evaluate("id=>document.querySelector(`#featured [data-project=\"${id}\"] a[data-project-link]`).click()", pid)  # no actionability wait: time the loader itself
        dialog = page.get_by_role('dialog', name='Redirecting to projects')
        expect(dialog).to_be_visible()
        assert dialog.get_attribute('data-loader') == key
        assert dialog.evaluate("e=>getComputedStyle(e).getPropertyValue('--c').trim().toLowerCase()") == colour.lower(), (pid, 'colour')
        page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=15000)
        elapsed = time.time() - started
        timings[pid] = round(elapsed, 2)
        assert 1.2 <= elapsed <= 2.0, (pid, elapsed)
        page.wait_for_load_state('networkidle')
        assert not errors, errors
        ctx.close()
    results['fast_connection_seconds'] = timings

    # 3. Cache hand-off: after the loader, projects.html makes no repeat requests for manifest files.
    reset()
    ctx, page, _ = open_home(browser, viewport={'width': 1280, 'height': 800})
    page.locator('#featured [data-project="tsero"] a[data-project-link]').click()
    page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=15000)
    page.wait_for_load_state('networkidle')
    seen = {}
    for path in hits():
        seen[path] = seen.get(path, 0) + 1
    repeats = {k: v for k, v in seen.items() if v > 1 and k.lstrip('/').split('?')[0].endswith(('.css', '.woff2', '.webp', '.mjs', '.json'))}
    results['repeat_requests_after_loader'] = repeats
    assert not repeats, repeats
    ctx.close()

    # 4. Slow connection: progress follows the real download and lasts longer.
    reset()
    ctx, page, _ = open_home(browser, viewport={'width': 1280, 'height': 800})
    reset(bps=40_000)  # home already cached the shared files; the rest takes several seconds at this rate
    started = time.time()
    page.evaluate("document.querySelector('#featured [data-project=\"jbl-artwork\"] a[data-project-link]').click()")
    expect(page.get_by_role('dialog', name='Redirecting to projects')).to_be_visible()
    samples = progress_samples(page, 2.5)
    page.screenshot(path=str(OUT / 'loader-jbl-slow.png'))
    status_mid = page.locator('dialog.pl .pl-status').inner_text()
    page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=60000)
    slow_elapsed = time.time() - started
    assert slow_elapsed > 2.5, slow_elapsed
    assert samples[-1] < 0.97 and all(b >= a - 1e-6 for a, b in zip(samples, samples[1:])), samples
    results['slow_connection'] = {'seconds': round(slow_elapsed, 1), 'mid_status': status_mid, 'progress_samples': samples[:10]}
    ctx.close()

    # 5. Stalled connection: honest message, Open anyway, Cancel returns focus.
    reset()
    ctx, page, _ = open_home(browser, viewport={'width': 1280, 'height': 800})
    reset(stall=True)
    link = page.locator('#featured [data-project="earthhour"] a[data-project-link]')
    link.click()
    dialog = page.get_by_role('dialog', name='Redirecting to projects')
    expect(dialog).to_be_visible()
    page.wait_for_timeout(2500)
    assert page.locator('dialog.pl [data-act=open]').is_hidden()
    page.wait_for_timeout(6500)
    expect(page.locator('dialog.pl .pl-status')).to_have_text('Taking longer than usual')
    expect(page.locator('dialog.pl [data-act=open]')).to_be_visible()
    page.screenshot(path=str(OUT / 'loader-earthhour-stalled.png'))
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    expect(link).to_be_focused()
    page.wait_for_timeout(800)
    assert page.url.endswith('/index.html'), page.url
    results['stalled_connection'] = 'status, Open anyway, Escape and focus restore PASS'
    ctx.close()

    # 6. projects.html unreachable: error state with Retry, then success.
    reset()
    ctx, page, _ = open_home(browser, viewport={'width': 1280, 'height': 800})
    reset(fail=True)
    page.locator('#featured [data-project="tomford"] a[data-project-link]').click()
    expect(page.locator('dialog.pl .pl-status')).to_have_text('Connection problem', timeout=10000)
    page.screenshot(path=str(OUT / 'loader-tomford-error.png'))
    reset()
    page.locator('dialog.pl [data-act=retry]').click()
    page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=20000)
    results['offline_retry'] = 'PASS'
    ctx.close()

    # 7. Phones: portrait and landscape, no request for a live application, no overflow.
    for name, viewport in (('portrait', {'width': 390, 'height': 844}), ('landscape', {'width': 844, 'height': 390})):
        for pid, (key, colour) in PROJECTS.items():
            reset()
            ctx, page, errors = open_home(browser, viewport=viewport, is_mobile=True, has_touch=True)
            with State.lock: State.log.clear()
            page.locator(f'#featured [data-project="{pid}"] a[data-project-link]').tap()
            expect(page.get_by_role('dialog', name='Redirecting to projects')).to_be_visible()
            page.wait_for_timeout(500)
            box = page.locator('dialog.pl .pl-panel').bounding_box()
            assert box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= viewport['width'] and box['y'] + box['height'] <= viewport['height'], (name, pid, box)
            page.screenshot(path=str(OUT / f'mobile-{name}-{key}.png'))
            page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=15000)
            page.wait_for_load_state('networkidle')
            page.wait_for_timeout(1500)
            assert not [h for h in hits() if any(app in h for app in LIVE_APPS)], hits()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors, errors
            ctx.close()
    results['phones'] = 'portrait + landscape, 5 projects: panel inside viewport, no live-app request'

    # 8. Reduced motion still shows real progress and navigates.
    reset()
    ctx, page, _ = open_home(browser, viewport={'width': 1280, 'height': 800}, reduced_motion='reduce')
    page.locator('#featured [data-project="jbl"] a[data-project-link]').click()
    expect(page.get_by_role('dialog', name='Redirecting to projects')).to_be_visible()
    page.wait_for_url(re.compile(r'projects\.html\?view=grid&archive=1#project/'), timeout=15000)
    results['reduced_motion'] = 'PASS'
    ctx.close()
    browser.close()

(OUT / 'project-loader.json').write_text(json.dumps({'physical_device_testing': False, 'engine': 'chromium (emulation)', **results}, indent=2) + '\n')
print(json.dumps(results, indent=2))
