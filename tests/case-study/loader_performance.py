"""Compare cold About opens under CDP throttling and save click-window trace events."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import gzip
import json
import sys

from playwright.sync_api import expect, sync_playwright
from loader_browser import Quiet

baseline, evidence = map(Path, sys.argv[1:3])
evidence.mkdir(parents=True, exist_ok=True)
current = Path(__file__).resolve().parents[2]
results = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for version,directory in [('before',baseline),('after',current)]:
        server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=directory))
        Thread(target=server.serve_forever,daemon=True).start()
        for slug,ready in [('jbl-artwork','.case-study-dialog.is-ready'),('tsero','.app-study-next:visible')]:
            context = browser.new_context(viewport={'width':390,'height':844},has_touch=True)
            page = context.new_page()
            cdp = context.new_cdp_session(page)
            cdp.send('Network.enable')
            cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
            page.goto(f'http://127.0.0.1:{server.server_port}/projects.html?view=grid')
            page.locator('[data-case-scene]').wait_for(state='attached')
            page.wait_for_timeout(1000)
            cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
            cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,
                'downloadThroughput':200000,'uploadThroughput':96000})
            events, complete = [], []
            cdp.on('Tracing.dataCollected',lambda batch: events.extend(batch['value']))
            cdp.on('Tracing.tracingComplete',lambda _:complete.append(True))
            cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing,toplevel',
                'transferMode':'ReportEvents'})
            page.evaluate('''()=>{
              window.longTasks=[];
              new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(entry=>({
               start:entry.startTime,duration:entry.duration,attribution:entry.name
              })))).observe({type:'longtask'});
              window.addEventListener('click',()=>{
               performance.mark('case-about-click');
               window.clicked=performance.now();
               requestAnimationFrame(()=>{
                window.firstFrame=Boolean(document.querySelector('.case-loader[open]'));
               });
              },{capture:true,once:true});
            }''')
            page.locator(f'[data-explore="{slug}"]').click()
            expect(page.locator(ready)).to_be_visible(timeout=60000)
            expect(page.locator('.case-loader')).to_have_count(0,timeout=60000)
            measured=page.evaluate('''()=>{
              performance.mark('case-about-ready');
              return {openMs:Math.round(performance.now()-clicked),firstFrame,
               longTasks:longTasks.filter(task=>task.start>=clicked)};
            }''')
            cdp.send('Tracing.end')
            for _ in range(100):
                if complete:
                    break
                page.wait_for_timeout(50)
            assert complete
            start=next(event['ts'] for event in events if event['name']=='case-about-click')
            end=next(event['ts'] for event in events if event['name']=='case-about-ready')
            interesting=[event for event in events if start<=event.get('ts',0)<=end and
                         (event.get('dur',0)>=1000 or event.get('cat')=='blink.user_timing')]
            trace_name=f'{version}-{slug}.trace.json.gz'
            with gzip.open(evidence/trace_name,'wt') as file:
                json.dump({'traceEvents':interesting},file,separators=(',',':'))
            results.append({'version':version,'project':slug,'trace':trace_name,**measured})
            print(results[-1],flush=True)
            context.close()
        server.shutdown()
    browser.close()
(evidence/'performance.json').write_text(json.dumps(results,indent=2)+'\n')
