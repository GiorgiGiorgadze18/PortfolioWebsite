"""Exercise the joined tour frames, cart transition, and Home-to-Archive flow."""
import json
import os
import sys
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).parent / 'case-study'))
from meetab_tour_browser import STEPS as MEETAB_STEPS, measure as measure_meetab
from tsero_tour_browser import STEPS as TSERO_STEPS, measure as measure_tsero

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8093/'
OUT = Path(os.environ.get('PORTFOLIO_INTERACTION_EVIDENCE', '/tmp/portfolio-refinements'))
OUT.mkdir(parents=True, exist_ok=True)


def step(dialog, number, count, jump=True):
    if jump:
        dialog.locator('.app-study-dots button').nth(number-1).click()
    expect(dialog.locator('.app-study-number')).to_have_text(f'{number:02} / {count}')
    expect(dialog.locator('.app-study-spotlight')).to_have_attribute('data-motion', 'idle')


def study(page, slug):
    page.goto(BASE + 'projects.html?view=grid')
    page.locator(f'[data-explore={slug}]').click()
    dialog = page.locator('.app-study[open]')
    expect(dialog.locator('.app-study-next')).to_be_focused(timeout=20000)
    return dialog, dialog.locator('iframe').content_frame


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--disable-gpu'])
    for width, height in [(390,844),(1280,860)]:
        page = browser.new_page(viewport={'width':width, 'height':height}, reduced_motion='no-preference')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type=='error' else None)
        dialog, demo = study(page, 'jbl')
        screen = dialog.locator('.app-study-screen')
        for number in (6, 14):
            step(dialog, number, 20)
            assert measure_meetab(screen, demo, MEETAB_STEPS[number-1]) == 1
            dialog.screenshot(path=OUT/f'after-meetab-{number}-{width}.png')

        dial, demo = study(page, 'tsero')
        step(dial, 7, 19)
        demo.locator('html').evaluate("""root => {
          window.pickerSeen=false;
          new MutationObserver(records => {
            for (const entry of records) {
              for (const node of entry.addedNodes) {
                if (node.nodeType===1 && node.querySelector('.save-quantity')) window.pickerSeen=true;
              }
            }
          }).observe(root, {childList:true, subtree:true});
        }""")
        dial.locator('.app-study-next').click()
        step(dial, 8, 19, jump=False)
        assert demo.locator('html').evaluate('() => !window.pickerSeen')
        assert demo.locator('html').evaluate('() => caseStudyPresentation.inspect().cart') == [['ori-acharuli', 1]]
        expect(demo.get_by_text('My Cart', exact=True)).to_be_visible()
        step(dial, 18, 19)
        assert measure_tsero(page, dial, demo, TSERO_STEPS[17]) == 1
        dial.screenshot(path=OUT/f'after-tsero-18-{width}.png')

        page.goto(BASE+'index.html')
        links=page.locator('#featured a[data-project-link]')
        destinations=links.evaluate_all('els=>els.map(a=>a.href)')
        assert len(destinations)==5
        for index, destination in enumerate(destinations):
            started=monotonic()
            links.nth(index).press('Enter')
            expect(page.get_by_role('dialog', name='Redirecting to projects')).to_be_visible()
            page.wait_for_url(destination)
            assert monotonic()-started>=1
            expect(page.locator('.mobile-project-dialog[open]')).to_have_count(0)
            expect(page.locator(f'[id="{destination.split("#")[1]}"]')).to_be_focused()
            page.goto(BASE+'index.html')
        links.first.press('Enter')
        expect(page.get_by_role('dialog', name='Redirecting to projects')).to_be_visible()
        page.keyboard.press('Escape')
        expect(links.first).to_be_focused()
        page.wait_for_timeout(1500)
        assert page.url.endswith('/index.html')
        assert not errors, errors
        page.goto(BASE+'projects.html?view=grid#project/meetab')
        expect(page.locator('.mobile-project-dialog h2')).to_have_text('MeeTab')
        page.close()
        print(json.dumps({'viewport':width,'frames':'PASS','cart':'PASS','redirects':'5/5','cancel':'PASS'}),flush=True)
    page = browser.new_page(viewport={'width':390, 'height':844})
    page.goto(BASE+'showroom/tsero/index.html?start=home')
    page.get_by_role('button', name='Open Restaurant Ori Tona menu').click()
    page.get_by_role('button', name='Select quantity for Acharuli Khachapuri').evaluate('button=>button.click()')
    expect(page.locator('dialog[open] .save-quantity')).to_be_visible()
    page.close()
    print('PASS standalone Tsero quantity picker',flush=True)
    browser.close()
