"""Exercise the real Tsero app and DOM-measured spotlight on desktop and mobile."""
import io
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from time import monotonic

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

ROOT = Path(os.environ.get('TSERO_EVIDENCE','docs/case-study/evidence/tsero'))
ROOT.mkdir(parents=True, exist_ok=True)
STEPS = json.loads(Path('case-studies/projects/tsero/steps.json').read_text())


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def measure_joined(screen, shapes, rects, stepped=False):
    assert len(shapes)==1
    x=min(rect[0] for rect in rects)
    y=rects[0][1]
    right=max(rect[0]+rect[2] for rect in rects)
    bottom=rects[-1][1]+rects[-1][3]
    if stepped:
        x=max(3,x)
        right=min(screen.evaluate('e=>e.clientWidth')-3,right)
    shape=shapes[0]
    expected=(x,y,right-x,bottom-y)
    actual=tuple(float(shape[key]) for key in ('x','y','w','h'))
    assert all(abs(a-b)<=2 for a,b in zip(actual,expected)), (actual,expected)
    border=screen.locator('.app-study-glows g:not([display=none]) > .app-study-glow-border')
    hole=screen.locator('mask[maskContentUnits] path:not([display=none])')
    for path in (border,hole):
        d=path.get_attribute('d')
        assert d.count('M')==d.count('Z')==1
    if stepped:
        seam=[(max(r[0] for r in rects)+min(r[0]+r[2] for r in rects))/2,
              (rects[0][1]+rects[0][3]+rects[1][1])/2]
    else:
        seam=[(x+right)/2,(y+bottom)/2]
    assert hole.evaluate('(e,p)=>e.isPointInFill(new DOMPoint(...p))',seam)
    assert not border.evaluate('(e,p)=>e.isPointInStroke(new DOMPoint(...p))',seam)
    return 1


def measure(page, dialog, frame, step):
    screen = dialog.locator('.app-study-screen')
    panel = dialog.locator('.app-study-panel')
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    assert screen.bounding_box()['y'] + screen.bounding_box()['height'] <= panel.bounding_box()['y'] + 1 or (
        screen.bounding_box()['x'] + screen.bounding_box()['width'] <= panel.bounding_box()['x'] + 1)
    mode = step['highlight']['mode']
    expect(screen.locator('.app-study-spotlight')).to_have_attribute('data-mode', mode)
    shapes = screen.locator('.app-study-glows g:not([display=none]) > .app-study-glow-border').evaluate_all(
        'paths=>paths.map(el=>Object.assign({},el.dataset))')
    assert screen.locator('mask[maskContentUnits]').get_attribute('x') == '0'
    assert screen.locator('mask[maskContentUnits]').get_attribute('y') == '0'
    if mode == 'device':
        assert not shapes
        return 0
    if mode == 'page':
        assert len(shapes) == 1 and shapes[0]['target'] == 'screen'
        assert screen.locator('.app-study-spotlight > rect[mask]').get_attribute('opacity') == '0'
        return 1
    target_names = step['highlight']['targets']
    targets = frame.locator('html').evaluate('''(root,names)=>names.flatMap(name=>
      [...root.querySelectorAll('[data-cs="'+name+'"]')].map(el=>{
        let {x,y,width,height}=el.getBoundingClientRect();
        if(name==='restaurant-list'){
          const a=root.querySelector('[data-cs=first-restaurant-photo]').getBoundingClientRect();
          const b=[...root.querySelectorAll('[data-cs=restaurant-card]')].at(-1).getBoundingClientRect();
          x=a.x;y=a.y;width=a.width;height=b.bottom-a.top;
        }
        const screen=el.ownerDocument.querySelector('#app').getBoundingClientRect();
        const style=el.ownerDocument.defaultView.getComputedStyle(el);
        const corners=['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius'].map(key=>{
          const [rx,ry=rx]=style[key].split(' ');
          return [rx.endsWith('%')?parseFloat(rx)*width/100:parseFloat(rx),ry.endsWith('%')?parseFloat(ry)*height/100:parseFloat(ry)];
        });
        return {x:x-screen.x,y:y-screen.y,w:width,h:height,corners,name};
      }))''', target_names)[:step['highlight'].get('limit')]
    bounds = screen.bounding_box()
    local=screen.evaluate('e=>[e.clientWidth,e.clientHeight]')
    sx, sy = local[0]/375, local[1]/811
    if step['highlight'].get('join')=='frame':
        return measure_joined(screen,shapes,[(t['x']*sx-4,t['y']*sy-4,t['w']*sx+8,t['h']*sy+8) for t in targets])
    assert len(shapes) == len(targets) > 0, (shapes, targets)
    for shape, target in zip(shapes, targets):
        assert target['name'] == shape['target']
        x,y,w,h = (float(shape[k]) for k in ('x','y','w','h'))
        assert max(abs(a-b) for a,b in zip((x,y,w,h),(target['x']*sx-4,target['y']*sy-4,target['w']*sx+8,target['h']*sy+8))) <= 2
        radii = [[a*sx+4,b*sy+4] for a,b in target['corners']]
        (ax,ay),(bx,by),(cx,cy),(dx,dy) = radii
        factor=min(1,w/max(1,ax+bx),w/max(1,cx+dx),h/max(1,ay+dy),h/max(1,by+cy))
        expected = [value*factor for pair in radii for value in pair]
        actual = [value for pair in json.loads(shape['corners']) for value in pair]
        assert max(abs(a-b) for a,b in zip(expected,actual)) <= 2
    if step['id'] == 5:
        assert abs(frame.locator('[data-cs=first-restaurant-photo]').bounding_box()['y'] - bounds['y']) <= 2
    if step['id'] == 7:
        target=frame.locator('[data-cs=dish-add-button]').first.bounding_box()
        dialog_pos=dialog.bounding_box()
        arrow=dialog.locator('.app-study-arrow > path[marker-end]')
        endpoint=arrow.evaluate("e=>{const point=e.getPointAtLength(e.getTotalLength());return [point.x,point.y]}")
        assert abs(endpoint[0]+dialog_pos['x']-target['x']-target['width']-7) <= 2
        assert abs(endpoint[1]+dialog_pos['y']-target['y']-target['height']/2) <= 2
        assert abs(endpoint[1]+dialog_pos['y']-target['y']-target['height']/2) <= 2
    return len(shapes)


def screen_pixels(screen):
    # Compare the app and spotlight inside the bezel. Browser clip rounding can
    # include a partially covered outer pixel from the page behind the device.
    image=Image.open(io.BytesIO(screen.screenshot(animations='disabled'))).convert('RGB')
    return image.crop((2,2,image.width-2,image.height-2))


def stable(dialog, number):
    expect(dialog.locator('.app-study-number')).to_have_text(f'{number:02} / 19', timeout=10000)
    expect(dialog).not_to_have_attribute('aria-busy','true')
    expect(dialog.locator('.app-study-spotlight')).to_have_attribute('data-motion','idle')


def dot_pairs(dialog):
    jumps=dialog.evaluate('''async (el,steps)=>{
          const dots=[...el.querySelectorAll('.app-study-dots button')], number=el.querySelector('.app-study-number');
          const visited=()=>Number(number.textContent.split('/')[0])-1;
          async function jump(index){
            if(index!==visited()){
              dots[index].click();
              await new Promise((resolve,reject)=>{
                const timer=setTimeout(()=>{watch.disconnect();reject(Error('Jump timed out '+index+' from '+visited()+' busy '+el.getAttribute('aria-busy')));},10000);
                const watch=new MutationObserver(()=>{
                  if(el.hasAttribute('aria-busy'))return;
                  watch.disconnect();clearTimeout(timer);
                  if(visited()===index)resolve();else reject(Error('Wrong step '+index+' '+visited()));
                });
                watch.observe(el,{attributes:true,attributeFilter:['aria-busy']});
              });
            }
            const state=el.querySelector('iframe').contentWindow.caseStudyPresentation.inspect(), step=steps[index];
            if(state.route!==step.route||state.sheet!==(step.sheetState==='open')||
              JSON.stringify(state.cart)!==JSON.stringify(step.cartState.map(({id,quantity})=>[id,quantity])))
              throw Error('Incorrect state for '+index);
          }
          let count=0;
          for(let i=0;i<steps.length;i++)for(let j=0;j<steps.length;j++){
            if(i===j)continue;
            await jump(i);await jump(j);count++;
          }
          return count;
        }''',STEPS)
    assert jumps==342
    return jumps


def run(browser, base, label, viewport, model=False):
    pair_only=os.environ.get('TSERO_ONLY_PAIRS')=='1'
    page=browser.new_page(viewport=viewport,has_touch=viewport['width']<700,
                          reduced_motion='reduce' if pair_only else 'no-preference')
    errors, unsafe = [], []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)

    def guard(route):
        request=route.request
        try:
            tour='presentation=1' in request.frame.url or 'presentation=1' in request.url
        except Exception:
            tour=False
        if tour and (request.method!='GET' or not request.url.startswith(base+'showroom/tsero/')):
            unsafe.append({'url':request.url,'method':request.method})
            return route.abort()
        return route.continue_()

    page.route('**/*',guard)
    page.goto(base+'projects.html?view='+('3d' if model else 'grid')+'&appStudy=tsero')
    if model:
        page.locator('#museum-frame').evaluate('e=>e.scrollIntoView({block:"center"})')
        page.locator('.device-label[data-id=tsero]').wait_for(timeout=90000)
        page.locator('.device-label[data-id=tsero]').evaluate('e=>e.click()')
        trigger=page.locator('#project-inspector.is-open [data-case-scene]')
        trigger.wait_for(timeout=90000)
        page.evaluate("async()=>window.bridge=(await import('./case-studies/shared/showroom-bridge.mjs')).showroomBridge")
        before=page.evaluate('()=>bridge.inspect()')
        gallery=page.locator('#museum-frame').get_attribute('data-shelf')
    else:
        trigger=page.locator('[data-explore=tsero]')
    trigger.scroll_into_view_if_needed()
    began=monotonic()
    trigger.click()
    dialog=page.locator('.app-study')
    expect(dialog.locator('.app-study-number')).to_have_text('01 / 19',timeout=20000)
    elapsed=round((monotonic()-began)*1000)
    expect(dialog.locator('.app-study-prev')).to_be_disabled()
    expect(dialog.locator('.app-study-next')).to_be_focused()
    if model:
        expect(dialog.locator('[data-showroom-model]')).to_be_visible()
        expect(dialog.locator('.app-study-screen')).to_have_attribute('data-projected','true')
        assert dialog.locator('.app-study-model').count()==0
    frame=page.frame_locator('.app-study iframe')
    screen=dialog.locator('.app-study-screen')
    before_states, results = [], []
    folder=ROOT/label
    folder.mkdir(exist_ok=True)

    if pair_only:
        count=dot_pairs(dialog)
        result={'dotPairs':count,'unsafeRequests':unsafe,'errors':errors}
        assert not unsafe and not errors, result
        (ROOT/'dot-pairs.json').write_text(json.dumps(result,indent=2)+'\n')
        print('All',count,'directed dot pairs passed',flush=True)
        page.close()
        return

    for i, step in enumerate(STEPS,1):
        if i>1: page.keyboard.press('ArrowRight')
        stable(dialog,i)
        photo=folder/f'{i:02}.png'
        dialog.screenshot(path=str(photo),animations='disabled')
        measured=measure(page,dialog,frame,step)
        state=frame.locator('html').evaluate('()=>caseStudyPresentation.inspect()')
        assert state['route']==step['route'] and state['sheet']==(step['sheetState']=='open')
        assert state['cart']==[[line['id'],line['quantity']] for line in step['cartState']], state
        before_states.append((state,screen_pixels(screen)))
        expect(dialog.locator('.app-study-next')).to_be_focused()
        results.append({'step':i,'geometry':'PASS','visibleFrames':measured,'backPixels':'NOT RUN','image':str(photo)})
    # Reverse every transition and compare only the screen so keyboard focus does not affect pixels.
    for i in range(18,0,-1):
        page.keyboard.press('ArrowLeft')
        stable(dialog,i)
        state,picture=before_states[i-1]
        actual=frame.locator('html').evaluate('()=>caseStudyPresentation.inspect()')
        assert state==actual, (i,state,actual)
        after=screen_pixels(screen)
        delta=ImageChops.difference(picture,after)
        if delta.getbbox():
            after.save(folder/f'{i:02}-back.png')
            delta.save(folder/f'{i:02}-diff.png')
        if not delta.getbbox():
            (folder/f'{i:02}-back.png').unlink(missing_ok=True)
            (folder/f'{i:02}-diff.png').unlink(missing_ok=True)
        results[i-1]['backPixels']='FAIL' if delta.getbbox() else 'PASS'
        if delta.getbbox():
            histogram=delta.convert('L').histogram()
            results[i-1]['reverseMeanPixelDelta']=round(sum(i*n for i,n in enumerate(histogram))/(delta.width*delta.height),4)
        results[i-1]['backState']='PASS'

    if label=='desktop' and os.environ.get('TSERO_PAIR_MATRIX')!='0':
        page.emulate_media(reduced_motion='reduce')
        # Every ordered pair, in a single in-page loop instead of 361 browser round trips.
        jumps=dot_pairs(dialog)
    else:
        jumps='NOT RUN'
    dialog.locator('.app-study-dots button').first.click()
    stable(dialog,1)
    dialog.locator('.app-study-next').evaluate('button=>{for(let i=0;i<5;i++)button.click()}')
    stable(dialog,2)
    dialog.locator('.app-study-dots button').last.click()
    stable(dialog,19)
    page.keyboard.press('Enter')
    expect(dialog).not_to_be_visible()
    expect(trigger).to_be_focused()
    if model:
        assert page.evaluate('()=>bridge.inspect()')==before
        assert page.locator('#museum-frame').get_attribute('data-shelf')==gallery
        expect(page.locator('html')).not_to_have_attribute('data-case-study-scene','true')
    trigger.click()
    expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(trigger).to_be_focused()
    assert not unsafe and not errors,(unsafe,errors)
    result={'openMs':elapsed,'geometry':results,'dotPairs':jumps,'unsafeRequests':unsafe,'errors':errors,
            'deviceModel':model,'viewport':viewport,'finishAndEscape':'PASS','keyboard':'PASS','fastClicks':'PASS'}
    (folder/'results.json').write_text(json.dumps(result,indent=2)+'\n')
    print(label, 'geometry and state PASS', elapsed, 'ms',
          'pixel differences:',[(row['step'],row.get('reverseMeanPixelDelta')) for row in results if row['backPixels']=='FAIL'],flush=True)
    page.close()


if __name__ == '__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),QuietHandler)
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        filters=os.environ.get('TSERO_TESTS','desktop,mobile,showroom').split(',')
        for label, viewport, model in [
            ('desktop',{'width':1440,'height':900},False),
            ('mobile',{'width':390,'height':844},False),
            ('showroom',{'width':390,'height':844},True),
        ]:
            if label not in filters:
                continue
            args=['--no-sandbox']
            if model:
                args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
            browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',args=args)
            try:
                run(browser,base,label,viewport,model)
            finally:
                browser.close()
    server.shutdown()
