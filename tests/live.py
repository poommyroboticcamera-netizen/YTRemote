"""Optional smoke test with YouTube's IFrame documentation video. Use a fresh Beam process."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(**({'executable_path':sys.argv[1]} if len(sys.argv)>1 else {}))
 m=b.new_page()
 m.on('pageerror',lambda e:print('page error',e))
 m.on('requestfailed',lambda r:print('failed',r.url.split('?')[0][:80],r.failure) if 'iframe_api' in r.url or '/embed/' in r.url else None)
 m.on('console',lambda c:print('CSP',c.text[:200]) if 'security policy' in c.text.lower() else None)
 m.goto('http://127.0.0.1:43880/player')
 m.wait_for_selector('#qr')
 a=b.new_page()
 a.goto('http://127.0.0.1:43880/')
 a.fill('#code',m.locator('#pin').text_content())
 a.click('#pinForm button')
 a.fill('#query','https://www.youtube.com/watch?v=M7lc1UVf-VE')
 a.click('#find button')
 a.click('#results .song>.row')
 for i in range(8):
  m.wait_for_timeout(3000)
  print(m.locator('#hostInfo').text_content(),m.locator('#notice span').text_content(),[f.url.split('?')[0] for f in m.frames],flush=True)
  if m.locator('#resume').is_visible():m.click('#resume')
  if m.locator('#watch').is_visible():break
 b.close()
