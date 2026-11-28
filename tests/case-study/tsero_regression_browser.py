"""Compare the unmodified demo's own actions with the standalone path on this branch."""
import io
import json
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import monotonic
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


def saved_source(path):
    return subprocess.check_output(['git','show',f'2c899e1:{path}'])


class BaselineHandler(Quiet):
    def do_GET(self):
        path=urlsplit(self.path).path.lstrip('/')
        kinds={'case-studies/shared/entry.mjs':'application/javascript','case-studies/config.json':'application/json',
            'showroom/tsero/index.html':'text/html','showroom/tsero/demo.js':'application/javascript'}
        if path not in kinds:
            return super().do_GET()
        body=saved_source(path)
        self.send_response(200)
        self.send_header('Content-Type',kinds[path]+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)


root=Path('docs/case-study/evidence/tsero')
root.mkdir(parents=True,exist_ok=True)
servers={revision:ThreadingHTTPServer(('127.0.0.1',0),handler)
         for revision,handler in [('baseline',BaselineHandler),('tour',Quiet)]}
for server in servers.values():Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    images={}
    latency={}
    for revision in ['baseline','tour']:
        page=browser.new_page(viewport={'width':1440,'height':900})
        page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
        base=f'http://127.0.0.1:{servers[revision].server_port}/'
        page.goto(base+'projects.html?view=grid&appStudy=tsero')
        about=page.locator('[data-explore=tsero]')
        about.scroll_into_view_if_needed()
        start=monotonic()
        about.click()
        page.locator('.mobile-project-dialog[open] h2' if revision=='baseline' else '.app-study-next:visible').wait_for()
        latency[revision]=round((monotonic()-start)*1000)
        page.screenshot(path=str(root/f'about-{revision}.png'),animations='disabled')
        page.close()

        page=browser.new_page(viewport={'width':375,'height':811})
        page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
        page.goto(base+'showroom/tsero/index.html?start=home')
        page.locator('#search').wait_for()
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(260)
        images[(revision,'home')]=page.screenshot(animations='disabled')
        restaurant=page.get_by_role('button',name='Open Restaurant Ori Tona menu')
        restaurant.click()
        page.get_by_role('button',name='Select quantity for Acharuli Khachapuri').evaluate('button=>button.click()')
        page.locator('.shelf.products').first.evaluate('shelf=>{shelf.scrollLeft=0;}')
        expect(page.get_by_role('dialog')).to_be_visible()
        page.evaluate('document.fonts.ready')
        page.evaluate("Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))")
        page.wait_for_timeout(350)
        images[(revision,'quantity')]=page.screenshot(animations='disabled')
        page.get_by_role('button',name='Save',exact=True).click()
        page.get_by_role('button',name='Cart',exact=True).click()
        track=page.locator('.checkout-slider').bounding_box()
        thumb=page.locator('.slider-thumb').bounding_box()
        x=thumb['x']+thumb['width']/2
        y=thumb['y']+thumb['height']/2
        page.mouse.move(x,y);page.mouse.down()
        page.mouse.move(x+track['width']-thumb['width'],y,steps=24)
        page.mouse.up()
        page.get_by_label('Delivery address').wait_for()
        page.wait_for_timeout(300)
        images[(revision,'checkout')]=page.screenshot(animations='disabled')
        assert page.evaluate("typeof window.caseStudyPresentation")=='undefined'
        page.close()
    pixels={}
    for name in ['home','quantity','checkout']:
        a,b=(Image.open(io.BytesIO(images[(revision,name)])).convert('RGB') for revision in ['baseline','tour'])
        delta=ImageChops.difference(a,b)
        maximum=max(channel[1] for channel in delta.getextrema())
        pixels[name]={'maxChannelDifference':maximum,'pixelIdentical':maximum==0}
        if maximum>1:
            a.save('/tmp/tsero-native-before-'+name+'.png')
            b.save('/tmp/tsero-native-after-'+name+'.png')
            delta.save('/tmp/tsero-native-diff-'+name+'.png')
        assert maximum<=1, f'{name} standalone rendering changed ({maximum})'
        (root/f'standalone-{name}.png').write_bytes(images[('tour',name)])
    assert not errors,errors
    browser.close()
for server in servers.values():server.shutdown()
(root/'baseline.json').write_text(json.dumps({'test':'Chromium, fresh local desktop page, elapsed from About click to content; old About dialogue versus new live 19-step tour. One run each.',
    'openMs':latency,'standalonePixels':pixels,'errors':errors},indent=2)+'\n')
print('PASS local baseline, native quantity and swipe, pixels',latency,flush=True)
