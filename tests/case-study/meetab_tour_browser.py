"""Playwright acceptance tests for the real offline MeeTab tour and its showroom entry."""
import io
import json
import os
import subprocess
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright
from tsero_tour_browser import (
    QuietHandler, STEPS as TSERO_STEPS, measure as measure_tsero, measure_joined, screen_pixels, stable as stable_tsero,
)

OUT = Path(os.environ.get('MEETAB_EVIDENCE', '/tmp/meetab-evidence'))
STEPS = json.loads(Path('case-studies/projects/meetab/steps.json').read_text())
COUNT = len(STEPS)
ORIGINAL = subprocess.check_output(['git','show','f5dbe24:showroom/meetab-demo.html'])
WEATHER = ['wx-date','wx-time','wx-icon','wx-temp','wx-text','wx-precip','wx-wind','wx-hour']


class DemoServer(QuietHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/baseline-meetab.html':
            return self.serve(ORIGINAL)
        if path == '/standalone-test.html':
            src = self.path.split('?',1)[1]
            return self.serve(f'''<!doctype html><iframe sandbox="allow-scripts" src="{src}"
              style="border:0;width:1280px;height:800px"></iframe>
              <script>addEventListener('message',e=>{{const f=document.querySelector('iframe');
              if(e.source===f.contentWindow && e.data?.kind==='ready')
                f.contentWindow.postMessage({{showroom:true,kind:'interactive',enabled:true}},'*');
              }});</script>'''.encode())
        return super().do_GET()

    def serve(self, content):
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        self.wfile.write(content)


def stable(dialog, number):
    expect(dialog.locator('.app-study-number')).to_have_text(f'{number:02} / {COUNT}', timeout=12000)
    expect(dialog).not_to_have_attribute('aria-busy','true')
    expect(dialog.locator('.app-study-spotlight')).to_have_attribute('data-motion','idle')


def open_page(browser, base, viewport, mesh=False, reduced=False):
    page = browser.new_page(viewport=viewport, device_scale_factor=1, has_touch=viewport['width'] < 700,
                            reduced_motion='reduce' if reduced else 'no-preference')
    errors, network, external = [], [], []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
    def guard(route):
        request=route.request
        try:
            tour_frame='/showroom/meetab-demo.html?presentation=1' in request.frame.url
        except Exception:
            tour_frame=False
        if tour_frame and request.url.startswith(('http://','https://')) and not (
            request.is_navigation_request() and request.url.startswith(base+'showroom/meetab-demo.html?presentation=1')
        ):
            network.append({'url':request.url,'method':request.method})
            return route.abort()
        if request.url == 'https://giorgigiorgadze18.github.io/PortfolioWebsite/assets/icon-code.svg':
            # Use the checkout's identical favicon when Pages is unreachable
            # from the isolated test runner.
            return route.fulfill(path='assets/icon-code.svg',content_type='image/svg+xml')
        if not request.url.startswith((base,'data:','blob:')):
            external.append(request.url)
        route.continue_()
    page.route('**/*',guard)
    page.goto(base+'projects.html?view='+('3d' if mesh else 'grid'))
    return page, errors, network, external


def paths(screen):
    return screen.locator('.app-study-glows g:not([display=none]) > .app-study-glow-border')


def measure(screen, demo, step):
    layer=screen.locator('.app-study-spotlight')
    shapes=paths(screen).evaluate_all('''elements=>elements.map(e=>({...e.dataset,
        stroke:Number(e.getAttribute('stroke-width'))}))''')
    dims=screen.evaluate('e=>[e.clientWidth,e.clientHeight,parseFloat(getComputedStyle(e).borderRadius)]')
    mode=step['highlight']['mode']
    expect(layer).to_have_attribute('data-mode',mode)
    if mode=='device':
        assert not shapes
        return 0
    if mode=='page':
        assert len(shapes)==1 and shapes[0]['target']=='screen'
        s=shapes[0]
        inset=s['stroke']/2
        expected=[inset,inset,dims[0]-2*inset,dims[1]-2*inset]
        assert max(abs(a-float(s[k])) for a,k in zip(expected,('x','y','w','h')))<=2
        for rx,ry in json.loads(s['corners']):
            assert max(abs(rx-(dims[2]-inset)),abs(ry-(dims[2]-inset)))<=2
        return 1
    assert layer.locator(':scope > rect[mask]').get_attribute('opacity')=='0.8'
    expected=demo.locator('#stage').evaluate('''(stage,{names,weather,width,height})=>{
      const viewport=stage.getBoundingClientRect(), sx=width/viewport.width, sy=height/viewport.height;
      return names.map(name=>{
        const parts=(name==='weather-summary'?weather:[name]).flatMap(key=>
          [...stage.querySelectorAll('[data-cs="'+key+'"]')])
          .map(element=>({r:element.getBoundingClientRect(),style:getComputedStyle(element)}))
          .filter(({r})=>r.width>0&&r.height>0);
        const left=Math.min(...parts.map(({r})=>r.left)), top=Math.min(...parts.map(({r})=>r.top));
        const right=Math.max(...parts.map(({r})=>r.right)), bottom=Math.max(...parts.map(({r})=>r.bottom));
        const rect=[(left-viewport.left)*sx-4,(top-viewport.top)*sy-4,(right-left)*sx+8,(bottom-top)*sy+8];
        const radii=['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']
          .map(key=>{
            if(parts.length>1)return [4,4];
            const {r,style}=parts[0], [a,b=a]=style[key].split(' ');
            const px=(v,size,scale)=>parseFloat(v)*(v.endsWith('%')?size/100:scale)+4;
            return [px(a,r.width,sx),px(b,r.height,sy)];
          });
        const [[a,b],[c,d],[e,f],[g,h]]=radii;
        const scale=Math.min(1,rect[2]/(a+c),rect[2]/(e+g),rect[3]/(b+h),rect[3]/(d+f));
        return {name,rect,radius:radii.flat().map(r=>scale*r)};
      });
    }''',{'names':step['highlight']['targets'],'weather':WEATHER,'width':dims[0],'height':dims[1]})
    if step['highlight'].get('join')=='stepped':
        return measure_joined(screen,shapes,[data['rect'] for data in expected],stepped=True)
    assert len(expected)==len(shapes)>0, (step['id'],shapes)
    holes=layer.locator('mask[maskContentUnits] path:not([display=none])').evaluate_all('''holes=>holes.map(h=>{const r=h.getBBox();return [r.x,r.y,r.width,r.height]})''')
    assert len(holes)==len(shapes)
    for shape, hole, data in zip(shapes,holes,expected):
        assert shape['target']==data['name']
        rect=[float(shape[k]) for k in ('x','y','w','h')]
        assert max(abs(a-b) for a,b in zip(data['rect'],rect))<=2, (step['id'],rect,data)
        inset=shape['stroke']/2
        assert max(abs(a-b) for a,b in zip(hole,[rect[0]+inset,rect[1]+inset,rect[2]-2*inset,rect[3]-2*inset]))<=2, (hole,rect,inset)
        actual=[value for pair in json.loads(shape['corners']) for value in pair]
        assert max(abs(a-b) for a,b in zip(data['radius'],actual))<=2, (step['id'],actual,data)
    return len(shapes)


def luminance(rgb):
    c=[v/255 for v in rgb]
    c=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
    return c[0]*.2126+c[1]*.7152+c[2]*.0722


def ratio(a,b):
    return (max(a,b)+.05)/(min(a,b)+.05)


def contrast(screen):
    borders=paths(screen).evaluate_all(r'''paths=>paths.map(e=>{
      const len=e.getTotalLength(), color=getComputedStyle(e).stroke.match(/[\d.]+/g).map(Number);
      return {target:e.dataset.target,color,points:Array.from({length:100},(_,i)=>{
        const p=e.getPointAtLength(len*(i+.5)/100);return [p.x,p.y];
      })};
    })''')
    if not borders:
        return [], screen_pixels(screen)
    image=Image.open(io.BytesIO(screen.screenshot(animations='disabled'))).convert('RGB')
    svg=screen.locator('.app-study-spotlight')
    svg.evaluate("e=>e.style.visibility='hidden'")
    background=Image.open(io.BytesIO(screen.screenshot(animations='disabled'))).convert('RGB')
    svg.evaluate("e=>e.style.visibility=''")
    output=[]
    for border in borders:
        keyed,raw=[],[]
        accent=border['color'][:3]
        ink=luminance(accent)
        for x,y in border['points']:
            x,y=int(x),int(y)
            if not (1<=x<image.width-1 and 1<=y<image.height-1):
                continue
            area=[image.getpixel((i,j)) for i in range(max(0,x-3),min(image.width,x+4))
                                        for j in range(max(0,y-3),min(image.height,y+4))]
            if not any(max(abs(a-b) for a,b in zip(pixel,accent))<=9 for pixel in area):
                continue
            raw.append(ratio(ink,luminance(background.getpixel((x,y)))))
            keyed.append(max(raw[-1],ratio(ink,min(map(luminance,area)))))
        assert keyed, border['target']
        output.append({'target':border['target'],'min':round(min(keyed),2),
                       'rawMin':round(min(raw),2),'samples':len(keyed)})
    return output,image.crop((2,2,image.width-2,image.height-2))


def install_motion_trace(demo):
    demo.locator('html').evaluate('''root=>{
      window.trace=[];
      for(const name of ['animationstart','transitionrun','pointerdown','pointermove','pointerup','pointercancel']){
        root.addEventListener(name,event=>{
          const id=event.target.id;
          if(id==='side'||id==='p-cal'||id==='p-book'||id==='p-home')
            trace.push({name,id,at:performance.now(),property:event.propertyName,animation:event.animationName});
        },true);
      }
      window.submitted=false;
      root.querySelector('#bOk').addEventListener('click',()=>submitted=true);
    }''')


def verify_motion(demo):
    trace=demo.locator('html').evaluate('()=>window.trace')
    for id in ('p-cal','p-book'):
        assert any(e['id']==id and e.get('animation')=='pgin' for e in trace), (id,trace)
    drag=[e for e in trace if e['id']=='side' and e['name'].startswith('pointer')]
    assert drag[0]['name']=='pointerdown' and drag[-1]['name']=='pointerup', drag
    assert sum(e['name']=='pointermove' for e in drag)>=8
    duration=drag[-1]['at']-drag[0]['at']
    assert 680<=duration<1050, duration
    assert any(e['name']=='transitionrun' and e.get('property')=='width' for e in trace), trace
    return {'dragMs':round(duration),'pointerMoves':len(drag)-2,'events':trace}


def check_layout(dialog, screen, viewport):
    box,panel=screen.bounding_box(),dialog.locator('.app-study-panel').bounding_box()
    if viewport['width'] < 700 and viewport['height'] > 580:
        assert box['y']+box['height']<=panel['y']+1 and box['height']<=viewport['height']*.55, (box,panel)
    else:
        assert box['x']+box['width']<=panel['x']+1, (box,panel)
    assert box['width']>box['height'] and box['x']>=-1 and box['x']+box['width']<=viewport['width']+1,box


def run(browser, base, label, viewport):
    page,errors,network,external=open_page(browser,base,viewport)
    trigger=page.locator('[data-explore=jbl]')
    trigger.evaluate("e=>e.focus({preventScroll:true})")
    page.keyboard.press('Enter')
    dialog=page.locator('.app-study[open]')
    expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
    demo=page.frame_locator('.app-study iframe')
    screen=dialog.locator('.app-study-screen')
    open_ms=page.evaluate("performance.getEntriesByName('meetab-tour-open').at(-1).duration")
    assert screen.locator('iframe').evaluate("e=>e.inert && getComputedStyle(e).pointerEvents==='none'")
    assert demo.locator('html').evaluate("e=>getComputedStyle(e).getPropertyValue('--coral').trim()")=='#FA6E5F'
    expect(demo.locator('#hTitle')).to_have_text('IT Meeting')
    expect(demo.locator('#hStat b')).to_have_text('დაკავებულია')
    expect(demo.locator('#hAuthor')).to_have_text('ავტორი: სახელი გვარი')
    expect(demo.locator('#hTime')).to_have_text('09:30 - 11:00')
    install_motion_trace(demo)
    results,pictures=[],[]
    folder=OUT/label
    folder.mkdir(parents=True,exist_ok=True)
    for number,step in enumerate(STEPS,1):
        if number>1:
            page.keyboard.press('ArrowRight')
        stable(dialog,number)
        expect(dialog.locator('.app-study-error')).to_be_empty()
        expect(dialog.locator('.app-study-next')).to_be_focused()
        assert demo.locator('html').evaluate('()=>meetabPresentation.state()')=={
            k:step[k] for k in ('route','panelState')
        }
        check_layout(dialog,screen,viewport)
        count=measure(screen,demo,step)
        screenshot=f'{number:02}.png'
        page.screenshot(path=str(folder/screenshot),animations='disabled')
        values,picture=contrast(screen)
        if any(item['min']<3 for item in values):
            print(label,number,'LOW CONTRAST',values,flush=True)
        pictures.append(picture)
        results.append({'step':number,'id':step['id'],'geometry':'PASS','frames':count,
                        'contrast':values,'screenshot':screenshot})
        print(label,'step',number,'frames',count,'contrast',min((a['min'] for a in values),default=None),flush=True)
    motion=verify_motion(demo)
    assert not demo.locator('html').evaluate('()=>window.submitted')
    for number in range(COUNT-1,0,-1):
        page.keyboard.press('ArrowLeft')
        stable(dialog,number)
        actual=screen_pixels(screen)
        compare=ImageChops.difference(pictures[number-1],actual)
        results[number-1]['backPixels']='FAIL' if compare.getbbox() else 'PASS'
        if compare.getbbox():
            compare.save(folder/f'{number:02}-diff.png')
            print(label,'DIFF',number,compare.getbbox(),flush=True)
    results[-1]['backPixels']='N/A'
    for number in (13,20,1,12,14,15,3):
        dialog.locator('.app-study-dots button').nth(number-1).click()
        stable(dialog,number)
        step=STEPS[number-1]
        assert demo.locator('html').evaluate('()=>meetabPresentation.state()')=={
            key:step[key] for key in ('route','panelState')
        }
        measure(screen,demo,step)
    dialog.locator('.app-study-dots button').nth(11).click()
    stable(dialog,12)
    demo.locator('html').evaluate('()=>trace.length=0')
    page.keyboard.press('ArrowRight')
    page.wait_for_function("document.querySelector('.app-study iframe').contentWindow.trace.some(e=>e.name==='pointerdown')")
    dialog.locator('.app-study-dots button').nth(14).click()
    stable(dialog,15)
    assert demo.locator('html').evaluate("()=>trace.some(e=>e.name==='pointercancel')")
    dialog.locator('.app-study-dots button').first.click()
    stable(dialog,1)
    dialog.locator('.app-study-next').evaluate('button=>{for(let i=0;i<5;i++)button.click()}')
    stable(dialog,2)
    page.keyboard.press('ArrowRight')
    expect(screen.locator('.app-study-spotlight')).to_have_attribute('data-motion','acquire')
    page.keyboard.press('ArrowRight')
    stable(dialog,4)
    dialog.locator('.app-study-dots button').last.click()
    stable(dialog,COUNT)
    expect(dialog.locator('.app-study-next')).to_have_text('Finish')
    page.keyboard.press('Enter')
    expect(dialog).to_have_count(0)
    expect(trigger).to_be_focused()
    trigger.click()
    expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    expect(trigger).to_be_focused()
    result={'openMs':round(open_ms),'viewport':viewport,'steps':results,'animation':motion,
            'consoleErrors':errors,'presentationRequests':network,'externalSiteRequests':external,
            'keyboard':'PASS','rapidNext':'PASS','interruption':'PASS','finishAndEscape':'PASS'}
    (folder/'results.json').write_text(json.dumps(result,indent=2)+'\n')
    assert not errors and not network, (errors,network)
    assert all(item['backPixels']!='FAIL' and all(x['min']>=3 for x in item['contrast']) for item in results)
    page.close()


def showroom(browser,base,label,viewport):
    print(label,'opening showroom',flush=True)
    page,errors,network,_=open_page(browser,base,viewport,mesh=True)
    page.locator('#museum-frame').evaluate('e=>e.scrollIntoView({block:"center"})')
    page.locator('.device-label[data-id=jbl]').wait_for(timeout=90000)
    print(label,'showroom ready',flush=True)
    if viewport['width']<700:
        assert not page.locator('iframe[src*="meetab-demo"]').count()
    page.locator('.device-label[data-id=jbl]').evaluate('e=>e.click()')
    trigger=page.locator('#project-inspector.is-open [data-case-scene]')
    trigger.wait_for(timeout=90000)
    page.evaluate("async()=>window.bridge=(await import('./case-studies/shared/showroom-bridge.mjs')).showroomBridge")
    before=page.evaluate('()=>({pose:bridge.inspect(),scroll:scrollY, hash:location.hash})')
    print(label,'tablet selected',flush=True)
    trigger.evaluate("e=>e.focus({preventScroll:true})")
    page.keyboard.press('Enter')
    dialog=page.locator('.app-study[open]')
    try:
        expect(dialog.locator('.app-study-next')).to_be_focused(timeout=60000)
    except AssertionError:
        print('Showroom diagnostics',errors,page.evaluate('''()=>({
          bridge:bridge.inspect(), root:{...document.documentElement.dataset}, active:document.activeElement?.className,
          dialogs:[...document.querySelectorAll('dialog')].map(d=>[d.className,d.open,d.querySelector('.app-study-panel')?.inert]),
          loader:document.querySelector('.case-loader-status')?.textContent
        })'''),flush=True)
        raise
    screen=dialog.locator('.app-study-screen')
    expect(screen).to_have_attribute('data-projected','true')
    assert before['pose']['pose']!=page.evaluate('()=>bridge.inspect().pose')
    check_layout(dialog,screen,viewport)
    open_ms=page.evaluate("performance.getEntriesByName('meetab-tour-open').at(-1).duration")
    page.screenshot(path=str(OUT/f'{label}-intro.png'))
    dialog.locator('.app-study-dots button').nth(12).click()
    stable(dialog,13)
    page.screenshot(path=str(OUT/f'{label}-weather.png'))
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0,timeout=30000)
    page.wait_for_function("bridge.status==='idle'",timeout=30000)
    expect(trigger).to_be_focused(timeout=30000)
    after=page.evaluate('()=>({pose:bridge.inspect(),scroll:scrollY, hash:location.hash})')
    assert after==before, (before,after)
    assert page.locator('#museum-frame').get_attribute('data-shelf')=='apps'
    expect(page.locator('html')).not_to_have_attribute('data-case-study-scene','true')
    assert not errors and not network, (errors,network)
    print(label,'restoration PASS',round(open_ms),'ms',flush=True)
    page.close()
    return round(open_ms)


def standalone(browser,base):
    images={}
    for label,src in [('baseline','/baseline-meetab.html'),('current','/showroom/meetab-demo.html')]:
        page=browser.new_page(viewport={'width':1300,'height':820},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.clock.set_fixed_time(1795586400000)
        page.goto(base+'standalone-test.html?'+src)
        iframe=page.locator('iframe')
        demo=page.frame_locator('iframe')
        assert demo.locator('html').evaluate("()=>typeof window.meetabPresentation")=='undefined'
        expect(demo.locator('#hTitle')).to_have_text('IT Meeting')
        demo.locator('html').evaluate('()=>document.fonts.ready')
        for name in ('home','cal','book'):
            if name!='home':
                demo.locator(f'#nav [data-go={name}]').click()
            expect(demo.locator(f'#p-{name}')).to_have_class('page on')
            page.wait_for_timeout(525)
            images[(label,name)]=Image.open(io.BytesIO(iframe.screenshot(animations='disabled'))).convert('RGB')
        demo.locator('#gPlus').click()
        expect(demo.locator('#gNum')).to_have_text('2')
        assert not errors,errors
        page.close()
    pixel_counts={}
    for name in ('home','cal','book'):
        diff=ImageChops.difference(images[('baseline',name)],images[('current',name)])
        maximum=max(channel[1] for channel in diff.getextrema())
        pixel_counts[name]={'changedPixels':sum(diff.convert('L').histogram()[1:]),'maxChannelDelta':maximum}
        # Chromium's transparent icon antialiasing can move a few color levels
        # between frames even when the same baseline exhaustively redraws.
        if maximum>5:
            diff.save(OUT/f'standalone-{name}-diff.png')
            for label in ('baseline','current'):
                images[(label,name)].save(OUT/f'standalone-{label}-{name}.png')
        assert maximum<=5, (name,pixel_counts)
    return pixel_counts


def reduced_motion(browser,base):
    page,errors,network,_=open_page(browser,base,{'width':390,'height':844},reduced=True)
    page.locator('[data-explore=jbl]').click()
    dialog=page.locator('.app-study[open]')
    expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
    dialog.locator('.app-study-dots button').nth(12).click()
    stable(dialog,13)
    screen=dialog.locator('.app-study-screen')
    demo=page.frame_locator('.app-study iframe')
    assert measure(screen,demo,STEPS[12])
    # Rotate while the tour is open, then remeasure the real target geometry.
    page.set_viewport_size({'width':844,'height':390})
    page.wait_for_function('''()=>{
      const screen=document.querySelector('.app-study-screen'), svg=screen.querySelector('svg');
      return screen.clientWidth>390&&svg.viewBox.baseVal.width===screen.clientWidth&&
        svg.viewBox.baseVal.height===screen.clientHeight;
    }''')
    check_layout(dialog,screen,{'width':844,'height':390})
    assert measure(screen,demo,STEPS[12])
    page.screenshot(path=str(OUT/'reduced-landscape.png'))
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    assert not errors and not network, (errors,network)
    page.close()


def tsero_regression(browser,base):
    results={}
    for width,height in [(390,844),(1440,900)]:
        page,errors,network,_=open_page(browser,base,{'width':width,'height':height},reduced=True)
        trigger=page.locator('[data-explore=tsero]')
        trigger.click()
        dialog=page.locator('.app-study[open]')
        expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
        demo=page.frame_locator('.app-study iframe')
        results[width]=[]
        for number in (1,2,4,8,14,19):
            dialog.locator('.app-study-dots button').nth(number-1).click()
            stable_tsero(dialog,number)
            frames=measure_tsero(page,dialog,demo,TSERO_STEPS[number-1])
            results[width].append({'step':number,'frames':frames})
        page.keyboard.press('Enter')
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()
        assert not errors and not network, (errors,network)
        page.close()
    return results


if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),DemoServer)
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    filters=os.environ.get('MEETAB_TESTS','desktop,mobile,showroom,standalone,reduced,tsero').split(',')
    with sync_playwright() as playwright:
        gpu_args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if any(name.startswith('showroom') for name in filters) else ['--disable-gpu']
        browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox',*gpu_args])
        summary={}
        for label, viewport in [('desktop',{'width':1440,'height':900}),('mobile',{'width':390,'height':844})]:
            if label in filters:
                run(browser,base,label,viewport)
        if any(name.startswith('showroom') for name in filters):
            summary['showroomOpenMs']={}
            for name,viewport in [('desktop',{'width':1440,'height':900}),('mobile',{'width':390,'height':844})]:
                if 'showroom' in filters or 'showroom-'+name in filters:
                    summary['showroomOpenMs'][name]=showroom(browser,base,'showroom-'+name,viewport)
        if 'standalone' in filters:
            summary['standaloneChangedPixels']=standalone(browser,base)
        if 'reduced' in filters:
            reduced_motion(browser,base)
            summary['reducedAndRotate']='PASS'
        if 'tsero' in filters:
            summary['tsero']=tsero_regression(browser,base)
        (OUT/'other-results.json').write_text(json.dumps(summary,indent=2)+'\n')
        browser.close()
    server.shutdown()
