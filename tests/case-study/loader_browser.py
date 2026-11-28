"""Exercise real About flows and capture deterministic loader design states."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('LOADER_EVIDENCE', '/tmp/case-loader-evidence'))
OUT.mkdir(parents=True, exist_ok=True)
PROJECTS = {
    'tsero': ('Tsero', 'spotlight', 'tsero/device.json', '.app-study-next:visible'),
    'jbl': ('MeeTab', 'spotlight', 'meetab/device.json', '#project-meetab[open]'),
    'jbl-artwork': ('JBL', 'layers', 'jbl-artwork/manifest.json', '.case-study-dialog.is-ready'),
    'tomford': ('Tom Ford', 'layers', 'tomford/manifest.json', '.case-study-dialog.is-ready'),
    'earthhour': ('Earth Hour', 'layers', 'earthhour/manifest.json', '.case-study-dialog.is-ready'),
}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


def visit(browser, base, reduced='no-preference', width=390, height=844):
    page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion=reduced)
    page.goto(base + 'projects.html?view=grid')
    page.locator('[data-case-scene]').wait_for(state='attached')
    return page


def observe(page):
    page.evaluate('''()=>{
      const visible=()=>[...document.querySelectorAll('body > header,body > main,body > footer,#museum-frame')]
       .map(node=>{const s=getComputedStyle(node);return [s.display,s.visibility,s.opacity,node.isConnected]});
      const initial=JSON.stringify(visible());
      window.loaderObservation={values:[],restyled:false,firstFrame:false};
      const result=window.loaderObservation;
      addEventListener('click',()=>{
       requestAnimationFrame(()=>{result.firstFrame=Boolean(document.querySelector('.case-loader[open]'))});
      },{capture:true,once:true});
      const watch=new MutationObserver(records=>{
       const loader=document.querySelector('.case-loader[open]');
       if(!loader)return;
       const progress=loader.querySelector('[role=progressbar]');
       result.values.push(Number(progress.getAttribute('aria-valuenow')));
       if(result.values.at(-1)<100 && JSON.stringify(visible())!==initial)result.restyled=true;
      });
      watch.observe(document.body,{attributes:true,childList:true,subtree:true,attributeFilter:['aria-valuenow','open','style','hidden']});
    }''')


def about(page, slug):
    return page.locator(f'[data-explore="{slug}"]')


def real_flows(browser, base):
    results = []
    for slug, (_, design, filename, ready) in PROJECTS.items():
        manifest = json.loads((ROOT/'case-studies/projects'/filename).read_text())
        color = manifest['accent'] if design == 'spotlight' else manifest['frame']['color']
        page = visit(browser, base)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        observe(page)
        about(page, slug).click()
        overlay = page.locator('.case-loader')
        expect(overlay).to_be_visible()
        expect(overlay.locator('.case-loader-'+design)).to_have_count(1)
        assert overlay.evaluate("el=>el.style.getPropertyValue('--cs-accent')").lower() == color.lower()
        assert overlay.locator('.case-loader-layer').count() == len(manifest.get('layers', []))
        expect(overlay).to_have_count(0, timeout=30000)
        expect(page.locator(ready)).to_be_visible()
        recorded = page.evaluate('loaderObservation')
        assert recorded['firstFrame'] and not recorded['restyled'], recorded
        assert recorded['values'][-1] == 100 and recorded['values'] == sorted(recorded['values']), recorded
        assert not errors, errors
        results.append({'slug':slug,'color':color,'design':design,**recorded})
        print(slug, 'first frame, visible site, monotonic progress and destination PASS', flush=True)
        page.close()
    return results


def failure_and_cancel(browser, base):
    page = visit(browser, base, reduced='reduce')
    trigger = about(page, 'tsero')
    trigger.evaluate('e=>{e.focus();e.click();e.click();}')
    overlay = page.locator('.case-loader')
    expect(overlay).to_have_count(1)
    expect(overlay.locator('.case-loader-art')).to_be_hidden()
    page.keyboard.press('Escape')
    expect(overlay).to_have_count(0)
    expect(trigger).to_be_focused()
    expect(page.locator('.app-study')).to_have_count(0)
    print('Reduced motion, double click and Escape PASS',flush=True)
    page.route('**/projects/tsero/steps.json',lambda route:route.abort())
    trigger.click()
    expect(overlay.get_by_role('button',name='Retry')).to_be_visible()
    expect(overlay.get_by_role('button',name='Close')).to_be_visible()
    page.unroute('**/projects/tsero/steps.json')
    overlay.get_by_role('button',name='Retry').click()
    expect(overlay).to_have_count(0,timeout=20000)
    expect(page.locator('.app-study-next')).to_be_focused()
    page.close()
    print('Blocked asset and retry PASS',flush=True)

    page = visit(browser,base)
    # Hold a required request until the loader offers recovery from a stall.
    held = []
    page.route('**/projects/tsero/steps.json',lambda route:held.append(route))
    trigger = about(page,'tsero')
    trigger.click()
    overlay = page.locator('.case-loader')
    expect(overlay.get_by_text('Taking longer than usual')).to_be_visible(timeout=12000)
    overlay.get_by_role('button',name='Continue').click()
    expect(overlay.get_by_text('Still preparing…')).to_be_visible()
    assert held
    overlay.get_by_role('button',name='Cancel').click()
    expect(overlay).to_have_count(0)
    expect(trigger).to_be_focused()
    expect(page.locator('.app-study')).to_have_count(0)
    for request in held:
        request.abort()
    page.close()
    print('Eight-second stall, Continue and in-flight Cancel PASS',flush=True)


def capture_designs(browser,base):
    page=visit(browser,base,width=1100,height=760)
    for slug,(name,design,filename,_) in PROJECTS.items():
        manifest=json.loads((ROOT/'case-studies/projects'/filename).read_text())
        canvas=manifest.get('canvas')
        appearance={'name':name,'loader':design,
                    'color':manifest['accent'] if design=='spotlight' else manifest['frame']['color'],
                    'aspect':manifest['modelAspect'] if design=='spotlight' else canvas[0]/canvas[1],
                    'count':len(manifest.get('layers',[]))}
        page.evaluate('''async project=>{
         const {createLoader}=await import('./case-studies/shared/loader.mjs?v=20261128-loaders');
         window.sample=createLoader(document.querySelector('[data-explore]'),project);
        }''',appearance)
        for progress in (.25,.6,1):
            page.evaluate('p=>sample.update(p)',progress)
            page.wait_for_timeout(280)
            page.screenshot(path=str(OUT/f'{slug}-{round(progress*100):03}.jpg'),quality=86)
        page.evaluate('()=>sample.remove()')
    page.close()
    for reduced in ('no-preference','reduce'):
        page=visit(browser,base,reduced=reduced)
        page.evaluate('''async ()=>{
         const {createLoader}=await import('./case-studies/shared/loader.mjs?v=20261128-loaders');
         const loader=createLoader(document.querySelector('[data-explore="tsero"]'),
           {name:'Tsero',loader:'spotlight',color:'#FF3316',aspect:.5,count:0});
         loader.update(.6);
        }''')
        page.wait_for_timeout(280)
        page.screenshot(path=str(OUT/f'mobile-{reduced}.jpg'),quality=86)
        page.close()


if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        results=real_flows(browser,base)
        failure_and_cancel(browser,base)
        capture_designs(browser,base)
        browser.close()
    server.shutdown()
    (OUT/'browser.json').write_text(json.dumps(results,indent=2)+'\n')
