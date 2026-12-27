"""Offline remote layout regression test. No Beam server, YouTube, account or LAN required."""
import json
import re
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SIZES = [
    (320, 568), (360, 640), (384, 720), (390, 844), (430, 932),
    (568, 320), (640, 360), (667, 375), (740, 360), (844, 390),
    (600, 960), (720, 1024), (768, 1024), (820, 1180), (912, 1368),
    (960, 600), (1024, 768), (1180, 820), (1280, 800), (1366, 1024), (1440, 900),
]
TABS = ('discover', 'line', 'controls', 'library')
ORIGIN = 'http://beam.test/'
DATA = json.loads(subprocess.check_output(
    ['node', '-e', "console.log(JSON.stringify(require('./library').recommend('mix',0)))"],
    cwd=ROOT,
))

# Serve assets directly in Chromium and record each remote command without sending it.
def route(request):
    url = request.request.url
    if url.startswith(ORIGIN):
        asset = ROOT / 'public' / (url[len(ORIGIN):] or 'index.html')
        if asset.parent == ROOT / 'public' and asset.is_file():
            return request.fulfill(path=asset)
    return request.abort()


def client(browser, ua, online, errors):
    p = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                         has_touch=True, user_agent=ua, reduced_motion='reduce')
    p.set_default_timeout(8000)
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('**/*', route)
    p.add_init_script("""
        window.ops = []
        window.WebSocket = class {
          constructor() { this.readyState = 1; setTimeout(() => this.onopen(), 0) }
          send(value) { ops.push(JSON.parse(value)) }
        }
        window.receive = data => socket.onmessage({ data: JSON.stringify(data) })
    """)
    p.goto(ORIGIN)
    p.wait_for_selector('#join')
    p.fill('#code', '123456')
    p.tap('#pinForm button')
    assert p.evaluate('ops.at(-1).op') == 'join'
    p.evaluate("""([items, online]) => {
        window.tracks = items
        receive({type:'joined', secret:'test'})
        receive({type:'state', volume:75, player:true, repeat:'off', search:online,
          queue:items.slice(1,6).map((x,i)=>({...x,uid:i+1})), now:items[0],
          phase:'playing', playing:true, position:75, duration:244})
        receive({type:'recommended', items, topic:'mix', round:0})
        receive({type:'handoff', ticket:'b'.repeat(48)})
    }""", [DATA, online])
    return p


def matrix(p):
    for language in ('th', 'en'):
        if language == 'en':
            p.evaluate("$('lang').click()")
        for width, height in SIZES:
            p.set_viewport_size({'width': width, 'height': height})
            for tab in TABS:
                issues = p.evaluate("""tab => {
                  page(tab)
                  if (tab === 'library') {
                    results = tracks
                    source = 'youtube'
                    $('query').value = 'music'
                    drawResults()
                  }
                  const problems = []
                  if (document.documentElement.scrollWidth > innerWidth) problems.push('overflow')
                  for (const el of document.querySelectorAll('button, summary, a[href], input')) {
                    if (!el.getClientRects().length) continue
                    const box = el.getBoundingClientRect()
                    if (box.width < 44 || box.height < 44) problems.push(el.id || el.outerHTML.slice(0,60))
                  }
                  if (tab === 'controls') {
                    for (const el of document.querySelectorAll('.deck button, .deck input')) {
                      const box = el.getBoundingClientRect()
                      const target = document.elementFromPoint(box.x+box.width/2, box.y+box.height/2)
                      if (box.bottom > innerHeight || !el.contains(target)) problems.push(el.outerHTML.slice(0,60))
                    }
                  }
                  return problems
                }""", tab)
                assert not issues, (language, width, height, tab, issues)
    print(f'PASS {len(SIZES)*2*len(TABS)} layout checks')


def flows(p):
    p.tap('#miniPlay')
    p.tap('#miniNext')
    assert p.evaluate('ops.slice(-2).map(o=>o.op)') == ['pause', 'next']
    p.tap('#expand')
    expect(p.locator('#play')).to_be_focused()
    p.keyboard.press('Space')
    assert p.evaluate('ops.at(-1).op') == 'pause'
    p.tap('[data-page=library]')
    p.fill('#query', 'คลิปทดสอบ')
    p.press('#query', 'Enter')
    p.evaluate("receive({type:'results', seq, items:tracks, source:'youtube', total:tracks.length})")
    p.set_viewport_size({'width': 1024, 'height': 768})
    expect(p.locator('#controls')).to_be_visible()
    expect(p.locator('#query')).to_have_value('คลิปทดสอบ')
    expect(p.locator('#results .song')).to_have_count(len(DATA))
    p.tap('#results .addSong >> nth=0')
    assert p.evaluate('ops.at(-1).op') == 'add'
    p.evaluate("receive({type:'added'})")
    p.set_viewport_size({'width': 390, 'height': 844})
    expect(p.locator('#controls')).to_be_hidden()
    expect(p.locator('#mini')).to_be_visible()
    p.locator('#items .actions button').nth(2).press('Enter')
    assert p.evaluate('ops.at(-1).op') == 'move'
    p.evaluate("receive({...st, queue:[st.queue[1],st.queue[0],...st.queue.slice(2)]})")
    expect(p.locator('#items article').nth(1).locator('.actions button').nth(2)).to_be_focused()
    p.tap('[data-page=discover]')
    p.locator('#picks .selectItem').first.press('Enter')
    assert p.evaluate('ops.at(-1).op') == 'load'
    p.evaluate("receive({...st, phase:'error', error:150, canOpen:true, skipIn:10000})")
    expect(p.locator('#openOfficial')).to_be_visible()
    p.tap('#holdSkip')
    assert p.evaluate('ops.at(-1).op') == 'holdSkip'
    p.evaluate("receive({...st, phase:'playing', error:0, skipIn:0})")
    print('PASS pin, mini player, keyboard, online results, rotation, queue focus, load, error actions')


if __name__ == '__main__':
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None)
        phone = client(browser, 'iPhone Safari', True, errors)
        flows(phone)
        matrix(phone)
        app = client(browser, 'Android BeamAndroid/1.7', False, errors)
        app.tap('#personal summary')
        expect(app.locator('#personal a')).to_have_count(2)
        expect(app.locator('#personal a').last).to_be_visible()
        qr = client(browser, 'Android Chrome', False, errors)
        qr.tap('#help summary')
        expect(qr.locator('#qrHelp')).to_be_visible()
        expect(qr.locator('#openBeam')).to_have_attribute('href', re.compile('^intent:'))
        expect(qr.locator('#help')).to_be_visible()
        print('PASS Android WebView and QR browser disclosures')
        browser.close()
    assert not errors, errors
