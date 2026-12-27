"""Touch UI + two separate web clients, no key. Only the iframe and external images are simulated."""
import io,os,sys,subprocess,json,time,shutil,tempfile
from pathlib import Path
import zxingcpp
from PIL import Image
from playwright.sync_api import sync_playwright,expect
root=Path.cwd()
def scenario(folder):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=sys.argv[1],args=['--no-proxy-server'])
  port=json.loads((folder/'.running.json').read_text())['port']
  errors=[]
  m=b.new_page(viewport={'width':1366,'height':900})
  m.on('pageerror',lambda err:errors.append(str(err)))
  m.route('https://www.youtube.com/iframe_api',lambda r:r.fulfill(path=str(root/'tests/fake-player.js'),content_type='text/javascript'))
  m.goto('http://127.0.0.1:'+str(port)+'/player')
  m.wait_for_selector('#qr')
  qr=zxingcpp.read_barcode(Image.open(io.BytesIO(m.locator('#qr').screenshot())))
  assert qr.text.startswith('http://') and '#pair=' in qr.text
  print('QR decoded from actual player. Network',qr.text.split('#')[0],flush=True)
  for width,height,label in [(384,854,'Android'),(390,844,'iPhone'),(320,640,'small')]:
   ctx=b.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 13; SM-A525F) AppleWebKit/537.36 Chrome/134.0.0.0 Mobile Safari/537.36' if label=='Android' else p.devices['iPhone 13']['user_agent'])
   ctx.set_default_timeout(8000)
   ctx.route('https://i.ytimg.com/**',lambda r:r.abort())
   a=ctx.new_page()
   a.on('pageerror',lambda err:errors.append(str(err)))
   a.goto(qr.text)
   a.wait_for_selector('#picks .song')
   assert not a.evaluate('st.search')
   assert a.locator('#picks .song').count()==14
   assert a.evaluate('document.documentElement.scrollWidth <= innerWidth')
   a.wait_for_timeout(250)
   if label=='Android' and os.getenv('SHOTS'):a.screenshot(path=os.environ['SHOTS']+'/discover.png')
   old=a.locator('#picks .song').first.get_attribute('data-id')
   a.tap('#refresh')
   expect(a.locator('#picks .song').first).not_to_have_attribute('data-id',old)
   a.locator('#topics button').nth(1).tap()
   expect(a.locator('#topics button').nth(1)).to_have_attribute('aria-pressed','true')
   song=a.locator('#picks .song').first
   expected=song.get_attribute('data-id')
   song.locator('.thumb').tap()
   expect(a.locator('#controls')).to_be_visible()
   expect(a.locator('#phase')).to_have_text('กำลังเล่น')
   assert m.evaluate('yt.id')==expected
   a.locator('#query').fill('ยอมถอย')
   expect(a.locator('#results .song').first).to_contain_text('Three Man Down')
   if label=='Android' and os.getenv('SHOTS'):a.screenshot(path=os.environ['SHOTS']+'/search.png')
   a.locator('#results .song .meta').first.tap()
   expect(a.locator('#title')).to_contain_text('ยอมถอย')
   expect(a.locator('#phase')).to_have_text('กำลังเล่น')
   assert m.evaluate("yt.id==='ZVA_RJJTNOo' && yt.state===1")
   a.fill('#query','coldplay')
   a.press('#query','Enter')
   expect(a.locator('#results .song').first).to_contain_text('Coldplay')
   a.tap('#results .addSong')
   expect(a.locator('#items article').last).to_contain_text('Coldplay')
   assert m.evaluate("yt.id==='ZVA_RJJTNOo'")
   a.fill('#query','zzthissongdoesnotexist000')
   expect(a.locator('#results')).to_contain_text('ไม่พบในคลัง')
   a.tap('#clear')
   expect(a.locator('#discover')).to_be_visible()
   print('PASS',label,width,'x',height,'recommend, refresh, Thai filter, thumbnail → player, live local search, tap title → player ID, artist search, queue and empty state',flush=True)
   ctx.close()
  b.close()
  assert not errors,errors
with tempfile.TemporaryDirectory(dir=root) as tmp:
 folder=Path(tmp)
 shutil.copytree(root/'public',folder/'public')
 shutil.copy(root/'beam.cjs',folder)
 proc=subprocess.Popen(['node','beam.cjs'],cwd=folder,env={**os.environ,'YOUTUBE_API_KEY':'','BEAM_PORT':'44110'})
 try:
  for _ in range(100):
   if (folder/'.running.json').exists():break
   time.sleep(.1)
  scenario(folder)
 finally:
  proc.terminate();proc.wait()
