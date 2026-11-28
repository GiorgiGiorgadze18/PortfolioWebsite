"""Capture real tour states and deterministic acquire/release frames."""
import io
import json
import sys
from functools import partial
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer

from PIL import Image
from playwright.sync_api import expect, sync_playwright
from tsero_tour_browser import QuietHandler, STEPS, measure, stable

OUT=Path(sys.argv[2])
OUT.mkdir(parents=True,exist_ok=True)
BASELINE=Path(sys.argv[1])
CURRENT=Path(__file__).resolve().parents[2]


def open_tour(browser, root, width=390, reduced=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=root))
    Thread(target=server.serve_forever,daemon=True).start()
    page=browser.new_page(viewport={'width':width,'height':844},
                          reduced_motion='reduce' if reduced else 'no-preference')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
    page.goto(f'http://127.0.0.1:{server.server_port}/projects.html?view=grid')
    page.locator('[data-explore=tsero]').click()
    expect(page.locator('.app-study-next')).to_be_focused(timeout=20000)
    return page,server,errors


def jump(page, number, baseline=False):
    dialog=page.locator('.app-study')
    if number>1:
        dialog.locator('.app-study-dots button').nth(number-1).click()
    if baseline:
        expect(dialog.locator('.app-study-number')).to_have_text(f'{number:02} / 19')
        page.wait_for_timeout(550)
    else:
        stable(dialog,number)
    return dialog


def lum(rgb):
    c=[v/255 for v in rgb]
    c=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
    return c[0]*.2126+c[1]*.7152+c[2]*.0722


def ratio(a,b):
    a,b=sorted((lum(a),lum(b)))
    return (b+.05)/(a+.05)


def samples(screen, step, output):
    paths=screen.locator('.app-study-glows g:not([display=none]) > .app-study-glow-border')
    if not paths.count():
        return {'raw':None,'keyed':None,'widths':[],'sampleCount':0}
    points=paths.evaluate_all('''paths=>paths.map(el=>{
      const p=el.getTotalLength(), color=getComputedStyle(el).stroke.match(/[\\d.]+/g).map(Number);
      return {color,width:Number(el.getAttribute('stroke-width')),points:Array.from({length:72},(_,i)=>{
        const point=el.getPointAtLength(p*(i+.5)/72);
        return [point.x,point.y];
      })};
    })''')
    foreground=Image.open(io.BytesIO(screen.screenshot())).convert('RGB')
    if output:
        foreground.save(output)
    svg=screen.locator('.app-study-spotlight')
    svg.evaluate("e=>e.style.visibility='hidden'")
    background=Image.open(io.BytesIO(screen.screenshot())).convert('RGB')
    svg.evaluate("e=>e.style.visibility=''")
    raw,keyed=[],[]
    for path in points:
        a=tuple(path['color'][:3])
        for x,y in path['points']:
            x,y=int(x),int(y)
            if not (1<=x<foreground.width-1 and 1<=y<foreground.height-1):
                continue
            # Check the opaque accent core and nearby dark rail in the actual
            # screenshot. Keep bare-background contrast as a separate result.
            area=[(i,j) for i in range(max(0,x-3),min(foreground.width,x+4))
                        for j in range(max(0,y-3),min(foreground.height,y+4))]
            if not any(max(abs(u-v) for u,v in zip(foreground.getpixel(p),a))<=9 for p in area):
                continue
            raw.append(ratio(a,background.getpixel((x,y))))
            edge=min((foreground.getpixel(p) for p in area),key=lum)
            keyed.append(max(raw[-1],ratio(a,edge)))
    assert raw, step
    return {'raw':round(min(raw),2),'keyed':round(min(keyed),2),
            'widths':sorted({p['width'] for p in points}),'sampleCount':len(raw)}


def filmstrip(page):
    dialog=jump(page,4)
    page.clock.install()
    page.clock.pause_at(page.evaluate('Date.now()')+30)
    screen=dialog.locator('.app-study-screen')
    screen.evaluate('''async e=>{
      e.querySelector('.app-study-spotlight').style.display='none';
      const { createSpotlight }=await import('./case-studies/app/spotlight.mjs?v=20261128-highlight-lock');
      const iframe=e.querySelector('iframe'), adapter=iframe.contentWindow.caseStudyPresentation;
      const bounds=adapter.screen.getBoundingClientRect();
      window.film=createSpotlight(e,e.closest('dialog'));
      void film.set({mode:'targets'},adapter.geometry(['search-region']),bounds.width,bounds.height,28,true);
    }''')
    layer=screen.locator('.app-study-spotlight').last

    def grab(name):
        data=layer.evaluate('''svg=>{
          const border=svg.querySelector('.app-study-glow-border'), box=border.getBBox();
          const hole=svg.querySelector('mask[maskContentUnits] path').getBBox();
          return {box:[box.x,box.y,box.width,box.height],hole:[hole.x,hole.y,hole.width,hole.height],
                  width:Number(border.getAttribute('stroke-width'))};
        }''')
        x,y,w,h=data['box']
        a,b,c,d=data['hole']
        inset=data['width']/2
        assert max(abs(v-k) for v,k in zip([x+inset,y+inset,w-2*inset,h-2*inset],[a,b,c,d]))<.1,data
        screen.screenshot(path=str(OUT/(name+'.png')))
        return data

    results=[]
    for duration,name in [(0,'acquire-000'),(192,'acquire-033'),(176,'acquire-066'),(208,'acquire-100')]:
        if duration:
            page.clock.run_for(duration)
        results.append({'frame':name,**grab(name)})
    page.clock.run_for(320)
    page.evaluate('()=>{void film.clear();}')
    for duration,name in [(0,'release-start'),(144,'release-middle'),(128,'release-end')]:
        if duration:
            page.clock.run_for(duration)
        results.append({'frame':name,**grab(name)})
    page.clock.run_for(40)
    assert layer.locator('rect[mask]').get_attribute('opacity')=='0'
    assert abs(results[3]['box'][2]-results[4]['box'][2])<2
    return results


with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page,server,errors=open_tour(browser,BASELINE)
    for step,name in [(2,'home'),(10,'checkout')]:
        jump(page,step,baseline=True).locator('.app-study-screen').screenshot(path=str(OUT/f'before-{name}.png'))
    page.close()
    server.shutdown()

    results={}
    for width in (390,1440):
        page,server,errors=open_tour(browser,CURRENT,width,reduced=True)
        rows=[]
        for step,model in enumerate(STEPS,1):
            d=jump(page,step)
            frame=page.frame_locator('.app-study iframe')
            measured=measure(page,d,frame,model)
            filename={2:'home',10:'checkout'}.get(step) if width==390 else None
            result=samples(d.locator('.app-study-screen'),step,OUT/f'after-{filename}.png' if filename else None)
            rows.append({'step':step,'mode':model['highlight']['mode'],'frameCount':measured,**result})
        if width==390:
            d=jump(page,2)
            page.frame_locator('.app-study iframe').locator('#app').evaluate("""e=>{
              const shade=e.ownerDocument.createElement('div');
              shade.style.cssText='position:fixed;inset:0;background:#101522;z-index:999999';
              e.append(shade);
            }""")
            results['darkReference']=samples(d.locator('.app-study-screen'),2,OUT/'dark-reference.png')
        assert not errors,errors
        results[str(width)]=rows
        print(width, 'all 19 DOM geometry and pixel samples captured',flush=True)
        page.close()
        server.shutdown()

    page,server,errors=open_tour(browser,CURRENT)
    dialog=jump(page,7)
    dialog.evaluate('''async e=>{
     for(let i=0;i<8;i++){
       e.querySelector(i%2?'.app-study-prev':'.app-study-next').click();
       await new Promise(resolve=>setTimeout(resolve,24));
     }
    }''')
    expect(dialog).not_to_have_attribute('aria-busy','true')
    expect(dialog.locator('.app-study-spotlight')).to_have_attribute('data-motion','idle')
    assert not errors,errors
    number=int(dialog.locator('.app-study-number').inner_text().split('/')[0])
    measure(page,dialog,page.frame_locator('.app-study iframe'),STEPS[number-1])
    results['filmstrip']=filmstrip(page)
    page.close()
    server.shutdown()
    browser.close()
(OUT/'verification.json').write_text(json.dumps(results,indent=2)+'\n')
