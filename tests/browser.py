"""Run from the project root. Requires Python Playwright, Pillow, zxing-cpp and Chromium."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import sys,subprocess,json,time,tempfile,os,shutil,io
import zxingcpp
from PIL import Image

root=Path.cwd()
errors=[]
def check(name):
 print('PASS',name,flush=True)
def pair(page,url):
 page.goto(url)
 page.wait_for_selector('#picks .song')
def submit(page,link,button):
 page.fill('#query',link)
 page.click('#find button')
 page.click('#results .song>.row' if button=='first' else '#results .addSong')
def until(page,condition):
 for i in range(120):
  if page.evaluate(condition):return
  page.wait_for_timeout(50)
 raise AssertionError(condition)
def run(folder):
 with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-proxy-server'],**({'executable_path':sys.argv[1]} if len(sys.argv)>1 else {}))
  def tab(mobile=False):
   ctx=b.new_context(viewport={'width':384,'height':854} if mobile else {'width':1366,'height':850},is_mobile=mobile,has_touch=mobile)
   ctx.set_default_timeout(6000)
   ctx.route('https://i.ytimg.com/**',lambda route:route.abort())
   ctx.route('https://www.youtube.com/iframe_api',lambda route:route.fulfill(path=str(root/'tests/fake-player.js'),content_type='text/javascript'))
   page=ctx.new_page()
   page.on('pageerror',lambda error: errors.append(str(error)))
   return page
  m=tab()
  port=json.loads((folder/'.running.json').read_text())['port']
  local='http://127.0.0.1:'+str(port)
  m.goto(local+'/player')
  m.wait_for_selector('#qr')
  url=m.locator('#address').text_content()
  qr=zxingcpp.read_barcode(Image.open(io.BytesIO(m.locator('#qr').screenshot())))
  assert qr and qr.text.startswith(url+'#pair=')
  a=tab(True);pair(a,qr.text)
  assert a.url==url
  check('QR decoded from screen and paired with private IPv4 address')
  assert a.request.get(url+'player').status==403
  assert a.request.get(url+'.env').status==403
  c=tab(True);c.goto(url)
  c.fill('#code','000000');c.click('#pinForm button')
  expect(c.locator('#joinMsg')).not_to_be_empty()
  c.fill('#code',m.locator('#pin').inner_text());c.click('#pinForm button')
  expect(m.locator('#count')).to_have_text('2')
  check('PIN failure, PIN success, private host and API file isolation')
  a.click('#lang')
  expect(a.locator('html')).to_have_attribute('lang','en')
  submit(a,'Example query','first')
  expect(c.locator('#title')).to_contain_text('<script>')
  assert c.locator('#title script').count()==0
  expect(a.locator('#phase')).to_have_text('Playing')
  check('mock search, safe title, playback shared on two phones, English and Thai')
  a.click('#play')
  expect(c.locator('#phase')).to_have_text('พักอยู่')
  c.click('[data-page=controls]');c.click('#play');expect(a.locator('#phase')).to_have_text('Playing')
  a.click('[data-skip="10"]')
  expect(c.locator('#elapsed')).to_have_text('0:10')
  c.click('[data-skip="-10"]')
  expect(a.locator('#elapsed')).to_have_text('0:00')
  a.locator('#vol').evaluate("e=>{e.value=33;e.dispatchEvent(new Event('change'))}")
  until(m,'yt.v===33')
  c.click('[data-op=mute]');until(m,'yt.m')
  a.click('[data-op=mute]');until(m,'!yt.m')
  check('play, pause, seek, volume and mute in player double')
  submit(c,'https://youtu.be/BBBBBBBBBBB?t=25','last')
  submit(a,'https://youtube.com/shorts/CCCCCCCCCCC','last')
  expect(a.locator('#items article')).to_have_count(2)
  a.locator('#items article').last.locator('button').nth(1).click()
  expect(c.locator('#items article').first).to_contain_text('CCCCCC')
  c.locator('#items article').first.locator('button').last.click()
  expect(a.locator('#items article')).to_have_count(1)
  m.evaluate('yt.change(0)')
  until(m,"yt.id==='BBBBBBBBBBB' && yt.t===25")
  c.click('[data-page=controls]')
  c.click('[data-op=prev]');until(m,"yt.id==='AAAAAAAAAAA'")
  c.click('[data-op=next]');until(m,"yt.id==='BBBBBBBBBBB'")
  check('paste, reorder, remove, auto advance, timestamp, previous and next')
  a.click('[data-page=controls]')
  a.click('[data-op=shuffle]');c.click('[data-op=repeat]')
  expect(a.locator('#mode')).to_have_text('Repeat all')
  expect(c.locator('[data-op=shuffle]')).to_have_class('active')
  m.click('#full');until(m,'!!document.fullscreenElement')
  m.evaluate('document.exitFullscreen()')
  check('shuffle, repeat and Chromium Fullscreen API')
  a.context.set_offline(True)
  a.evaluate('socket.close()')
  expect(a.locator('#status')).not_to_have_class('ok')
  a.context.set_offline(False)
  expect(a.locator('#status')).to_have_class('ok',timeout=12000)
  expect(m.locator('#count')).to_have_text('2')
  c.close();a.close()
  until(m,'st.online===0')
  assert m.evaluate("yt.state===1")
  check('simulated disconnect/reconnect and all phone tabs closed without pausing')
  d=tab(True);pair(d,qr.text)
  submit(d,'https://youtu.be/EEEEEEEEEEE','first')
  expect(d.locator('#notice')).to_contain_text('150')
  submit(d,'https://youtu.be/FFFFFFFFFFF','first')
  expect(m.locator('#resume')).to_be_visible()
  m.click('#resume');until(m,"yt.state===1")
  check('simulated embed refusal and autoplay recovery')
  m.click('#pairBtn')
  m.locator('#devices .device').last.locator('button').click()
  expect(d.locator('#join')).to_be_visible()
  other=tab(True);other.goto(qr.text)
  expect(other.locator('#joinMsg')).not_to_be_empty()
  check('revoke and reject old pairing QR')
  m.once('dialog',lambda dialog:dialog.accept())
  m.click('#stopBeam')
  expect(m.locator('#notice span')).to_contain_text('ปิด Beam แล้ว')
  check('confirmed Mac-only quit button')
  assert not errors,errors
  b.close()
with tempfile.TemporaryDirectory(dir=root) as tmp:
 folder=Path(tmp)
 shutil.copytree(root/'public',folder/'public')
 shutil.copy(root/'beam.cjs',folder)
 proc=subprocess.Popen(['node','--require',str(root/'tests/fake-api.cjs'),'beam.cjs'],cwd=folder,env={**os.environ,'YOUTUBE_API_KEY':'fake','BEAM_PORT':'43980'})
 try:
  for _ in range(100):
   if (folder/'.running.json').exists():break
   time.sleep(.1)
  run(folder)
 finally:
  proc.terminate();proc.wait()
