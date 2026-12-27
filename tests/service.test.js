const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const { execFileSync } = require('node:child_process')
const net = require('node:net')
const WebSocket = require('ws')
const { once } = require('node:events')
test('service start, port conflict, unauthorized requests, idempotent start, stop and fresh restart', async () => {
  const folder = fs.mkdtempSync(path.resolve('test-run-'))
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  const read = () => JSON.parse(fs.readFileSync(path.join(folder, '.running.json')))
  const launch = (arg) =>
    execFileSync(process.execPath, ['service.cjs', arg], {
      cwd: folder,
      env: { ...process.env, BEAM_NO_OPEN: '1', BEAM_PORT: String(port) },
      timeout: 15000,
    })
  try {
    fs.cpSync('public', path.join(folder, 'public'), { recursive: true })
    fs.copyFileSync('mac/service.cjs', path.join(folder, 'service.cjs'))
    fs.copyFileSync('beam.cjs', path.join(folder, 'beam.cjs'))
    launch('start')
    const info = read()
    assert(info.port > port)
    const url = 'http://127.0.0.1:' + info.port
    assert.equal((await fetch(url + '/stop', { method: 'POST' })).status, 403)
    assert.equal((await fetch(url + '/.running.json')).status, 403)
    const bad = new WebSocket(url.replace('http', 'ws') + '/socket', { origin: 'https://other.example' })
    await new Promise((resolve) => bad.on('error', resolve))
    const guest = new WebSocket(url.replace('http', 'ws') + '/socket', { origin: url })
    await once(guest, 'open')
    guest.send(JSON.stringify({ op: 'load', link: 'AAAAAAAAAAA' }))
    const [reply] = await once(guest, 'message')
    assert.equal(JSON.parse(reply).code, 'denied')
    guest.close()
    launch('start')
    assert.equal(read().pid, info.pid)
    launch('stop')
    assert(!fs.existsSync(path.join(folder, '.running.json')))
    launch('start')
    assert.notEqual(read().stopKey, info.stopKey)
  } finally {
    server.close()
    if (fs.existsSync(path.join(folder, '.running.json'))) launch('stop')
    fs.rmSync(folder, { recursive: true, force: true })
  }
})
