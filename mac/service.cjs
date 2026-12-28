'use strict'
const fs = require('node:fs')
const { spawn, spawnSync } = require('node:child_process')
const path = require('node:path')
process.chdir(__dirname)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function active(stop = false) {
  try {
    const { port, stopKey } = JSON.parse(fs.readFileSync('.running.json'))
    if (!Number.isInteger(port) || typeof stopKey !== 'string') return
    const base = 'http://127.0.0.1:' + port
    const response = await fetch(base + (stop ? '/stop' : '/health'), {
      method: stop ? 'POST' : 'GET',
      headers: { 'x-beam-stop': stopKey },
      redirect: 'error',
      signal: AbortSignal.timeout(1200),
    })
    if (response.ok && (await response.text()) === 'ok') return base + '/player'
  } catch {}
}
async function run() {
  if (process.argv[2] === 'stop') {
    const url = await active(true)
    if (url) await sleep(450)
    console.log(url ? 'หยุด Beam แล้ว' : 'ไม่พบเซิร์ฟเวอร์ที่ทำงานอยู่')
    return
  }
  let url = await active()
  if (!url) {
    const log = fs.openSync('beam.log', 'w', 0o600)
    const child = spawn(process.execPath, [path.join(__dirname, 'beam.cjs')], {
      detached: true,
      windowsHide: true,
      stdio: ['ignore', log, log],
      cwd: __dirname,
    })
    child.unref()
    for (let n = 0; n < 60; n++) {
      await sleep(150)
      url = await active()
      if (url || child.exitCode !== null) break
    }
    if (!url)
      throw Error('เริ่มระบบไม่ได้ ตรวจพอร์ตและไฟล์ .env ใน ' + __dirname + ' ดูรายละเอียดใน beam.log')
  }
  console.log('Beam • ' + url)
  if (process.env.BEAM_NO_OPEN === '1') return
  if (process.platform === 'darwin') {
    const chrome = spawnSync('/usr/bin/open', ['-a', 'Google Chrome', url])
    if (chrome.status !== 0) spawnSync('/usr/bin/open', [url])
  } else if (process.platform === 'win32') {
    const opener = path.join(process.env.SystemRoot, 'System32', 'rundll32.exe')
    spawnSync(opener, ['url.dll,FileProtocolHandler', url], { windowsHide: true })
  } else if (process.platform === 'linux') {
    spawnSync('xdg-open', [url])
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
