'use strict'
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path')
const http = require('node:http'),
  { randomBytes, randomInt, createHash } = require('node:crypto')
const { spawn } = require('node:child_process')
const { WebSocketServer } = require('ws'),
  QR = require('qrcode')
const { engine } = require('./core')
const root = __dirname,
  local = '127.0.0.1'
const infoFile = path.join(root, '.running.json')
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))
let key = (process.env.YOUTUBE_API_KEY || '').trim()
const makeCatalog = require('./youtube')
let catalog = makeCatalog(key)
const settings = require('./search-settings')(
  root,
  () => !!key,
  async (value, persist) => {
    const replacement = makeCatalog(value)
    if (value) await replacement.checkKey()
    persist(value)
    key = value
    catalog = replacement
    broadcast()
  },
)
const transfers = require('./handoff')()
const library = require('./library')
const { s, dispatch, report, restricted, skipRestricted, holdRestricted } = engine()
let skipTimer,
  skipAt = 0,
  skipRev = -1,
  lastOpen = 0
const blockedIds = new Set()
function markBlocked(items) {
  return items.map((v) => (blockedIds.has(v.id) ? { ...v, external: true } : v))
}
function scheduleSkip() {
  if (skipTimer && (skipRev !== s.rev || !player || !restricted() || !s.queue.length || s.skipHeld)) {
    clearTimeout(skipTimer)
    skipTimer = null
    skipAt = 0
  }
  if (skipTimer || !player || !restricted() || !s.queue.length || s.skipHeld) return
  const rev = (skipRev = s.rev)
  skipAt = Date.now() + 10000
  skipTimer = setTimeout(() => {
    skipTimer = null
    skipAt = 0
    const action = player && skipRestricted(rev)
    broadcast(action || 'sync')
  }, 10000)
}
const token = () => randomBytes(24).toString('hex')
const stopKey = token()
let pair,
  pin,
  port,
  player = null,
  awake,
  closing = false
const listeners = new Map(),
  devices = new Map(),
  attempts = new Map()
const devicePath = path.join(root, '.paired.json')
const retention = 30 * 86400000
function deviceKey(secret) {
  return typeof secret === 'string' && /^[a-f0-9]{48}$/.test(secret)
    ? createHash('sha256').update(secret).digest('hex')
    : ''
}
function saveDevices() {
  const items = Array.from(devices, ([hash, { id, name, until }]) => ({ hash, id, name, until }))
  try {
    fs.writeFileSync(devicePath + '.tmp', JSON.stringify(items), { mode: 0o600 })
    fs.renameSync(devicePath + '.tmp', devicePath)
  } catch {
    // Avoid restoring a revoked device from stale state after a failed write.
    try {
      fs.unlinkSync(devicePath)
    } catch {}
    console.warn('Could not save paired phones')
  }
}
if (fs.existsSync(devicePath)) {
  try {
    for (const { hash, id, name, until } of JSON.parse(fs.readFileSync(devicePath, 'utf8')).slice(
      0,
      24,
    )) {
      if (
        /^[a-f0-9]{64}$/.test(hash) &&
        /^[a-f0-9]{16}$/.test(id) &&
        typeof name === 'string' &&
        Number.isFinite(until) &&
        until > Date.now()
      )
        devices.set(hash, { id, name: name.slice(0, 36), until })
    }
  } catch {
    console.warn('Could not load paired phones')
  }
}
const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false })
function privateIP(ip) {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
}
function addresses() {
  return Object.entries(os.networkInterfaces())
    .filter(([name]) => !/^(utun|tun|tap|docker|veth|br-|vmnet|awdl|llw|bridge)/.test(name))
    .sort(([a], [b]) => Number(!a.startsWith('en')) - Number(!b.startsWith('en')))
    .flatMap(([, rows]) =>
      rows
        .filter((r) => !r.internal && r.family === 'IPv4' && privateIP(r.address))
        .map((r) => r.address),
    )
}
const send = (ws, obj) => {
  if (ws?.readyState === 1 && ws.bufferedAmount < 250000) ws.send(JSON.stringify(obj))
}
const online = () => [...devices.values()].filter((d) => d.ws?.readyState === 1).length
function state(action = 'sync') {
  const { history, ...publicState } = s
  return {
    type: 'state',
    action,
    ...publicState,
    previous: !!history.length,
    skipIn: skipAt ? Math.max(0, skipAt - Date.now()) : 0,
    canOpen: process.platform === 'darwin' && restricted(),
    player: !!player,
    online: online(),
    search: !!key,
    librarySize: library.size,
  }
}
function broadcast(action = 'sync') {
  if (!action) return
  scheduleSkip()
  const msg = state()
  for (const d of devices.values()) send(d.ws, msg)
  send(player, { ...msg, action })
  if (process.platform === 'darwin') {
    if (player && s.phase === 'playing') {
      if (!awake) {
        awake = spawn('/usr/bin/caffeinate', ['-di', '-w', String(process.pid)], { stdio: 'ignore' })
        awake.on('error', () => console.warn('caffeinate unavailable'))
        awake.once('exit', () => {
          awake = null
        })
      }
    } else if (awake) awake.kill()
  }
}
function deviceList() {
  send(player, {
    type: 'devices',
    items: [...devices.values()].map((d) => ({
      id: d.id,
      name: d.name,
      online: d.ws?.readyState === 1,
    })),
  })
}
async function pairing() {
  const current = pair
  const links = await Promise.all(
    [...listeners.keys()]
      .filter((ip) => ip !== local)
      .map(async (ip) => {
        const url = 'http://' + ip + ':' + port + '/'
        return {
          url,
          qr: await QR.toDataURL(url + '#pair=' + current, {
            width: 480,
            margin: 3,
            errorCorrectionLevel: 'M',
          }),
        }
      }),
  )
  if (current === pair) send(player, { type: 'pair', pin, links })
}
function rotate() {
  transfers.reset()
  pair = token()
  pin = String(randomInt(100000, 1000000))
  attempts.clear()
  pairing().catch(() => send(player, { type: 'error', code: 'unavailable' }))
}
function join(ws, c) {
  const ip = ws.ip,
    now = Date.now()
  let a = attempts.get(ip)
  if (!a || now - a.start > 60000) attempts.set(ip, (a = { start: now, n: 0 }))
  for (const [hash, device] of devices) {
    if (!device.ws && device.until <= now) devices.delete(hash)
  }
  let secret = c.secret,
    d = devices.get(deviceKey(secret))
  const transferred = transfers.accept(c.transfer, ws)
  if (!d) {
    if (!transferred && c.pair !== pair && (a.n >= 6 || c.pin !== pin)) {
      a.n++
      send(ws, { type: 'denied', code: a.n > 6 ? 'slow' : 'denied' })
      return
    }
    if (devices.size >= 24) return send(ws, { type: 'denied', code: 'full' })
    secret = token()
    const name =
      typeof c.name === 'string'
        ? c.name
            .replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '')
            .trim()
            .slice(0, 36)
        : ''
    d = { id: token().slice(0, 16), name: name || 'Mobile' }
    devices.set(deviceKey(secret), d)
  }
  if (d.ws && d.ws !== ws) {
    d.ws.authed = false
    d.ws.close(4002)
  }
  d.until = now + retention
  saveDevices()
  d.ws = ws
  ws.authed = true
  ws.device = d
  send(ws, { type: 'joined', secret, transferred })
  deviceList()
  broadcast()
}
function command(c) {
  const action = dispatch(c)
  if (['load', 'add'].includes(c.op)) {
    const item = c.op === 'load' ? s.now : s.queue.at(-1)
    const apply = (meta) => {
      Object.assign(item, meta, { duration: item.duration || meta.duration })
      if (item === s.now && !s.duration) s.duration = item.duration
    }
    if (catalog.cache.has(item.id)) apply(catalog.cache.get(item.id))
    else if (library.info(item.id)) apply(library.info(item.id))
    else
      catalog
        .info(item.id)
        .then((meta) => {
          apply(meta)
          broadcast()
        })
        .catch(() => {})
  }
  broadcast(action)
}

async function handle(ws, c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw Error('invalid')
  if (!ws.authed) {
    if (ws.readyState !== 1) return
    if (c.op === 'host' && ws.local) {
      if (player && player !== ws) {
        player.authed = false
        player.close(4002)
      }
      player = ws
      ws.authed = true
      deviceList()
      broadcast('restore')
      await pairing()
    } else if (c.op === 'join') join(ws, c)
    else throw Error('denied')
    return
  }
  if (ws === player) {
    if (c.op === 'report') {
      const effect = report(c)
      if (effect && restricted()) {
        if (blockedIds.size >= 500) blockedIds.delete(blockedIds.values().next().value)
        blockedIds.add(s.now.id)
      } else if (effect && s.phase === 'playing') blockedIds.delete(s.now.id)
      if (effect) broadcast(effect)
      return
    }
    if (c.op === 'shutdown') return shutdown()
    if (c.op === 'rotate') return rotate()
    if (c.op === 'revoke') {
      for (const [k, d] of devices) {
        if (d.id !== c.uid) continue
        devices.delete(k)
        saveDevices()
        if (d.ws) {
          d.ws.authed = false
          d.ws.close(4003)
        }
        rotate()
        deviceList()
        broadcast()
        return
      }
      throw Error('invalid')
    }
  }
  if (c.op === 'holdSkip' || c.op === 'openOfficial') {
    if (!player || (c.op === 'openOfficial' && process.platform !== 'darwin')) throw Error('invalid')
    const url = holdRestricted(c.rev)
    broadcast()
    if (c.op === 'openOfficial') {
      if (Date.now() - lastOpen < 4000) throw Error('slow')
      lastOpen = Date.now()
      const child = spawn('/usr/bin/open', [url], { stdio: 'ignore' })
      child.once('error', () => send(ws, { type: 'error', code: 'unavailable' }))
      child.once('exit', (code) =>
        send(ws, code === 0 ? { type: 'official' } : { type: 'error', code: 'unavailable' }),
      )
    }
    return
  }
  if (c.op === 'handoff') {
    if (!ws.device || ws.device.ws !== ws || !ws.authed) throw Error('denied')
    send(ws, { type: 'handoff', ticket: transfers.issue(ws.device, ws) })
    return
  }
  if (c.op === 'recommend') {
    const items = library.recommend(c.topic, c.round, s.now?.id)
    const checked = await catalog.checkCards(items)
    if (ws.authed)
      send(ws, { type: 'recommended', topic: c.topic, round: c.round, items: markBlocked(checked) })
    return
  }
  if (c.op === 'search') {
    const { seq, online, cursor = '', order = 'relevance' } = c
    if (
      typeof c.q !== 'string' ||
      !c.q.trim() ||
      c.q.length > 500 ||
      !Number.isSafeInteger(seq) ||
      seq < 0 ||
      typeof online !== 'boolean' ||
      !['relevance', 'date'].includes(order) ||
      typeof cursor !== 'string' ||
      cursor.length > 1024 ||
      (!online && cursor && !/^\d{1,6}$/.test(cursor))
    )
      throw Error('invalid')
    const q = c.q.trim()
    const reply = (data, source) =>
      send(ws, {
        type: 'results',
        seq,
        source,
        append: !!cursor,
        ...data,
        items: markBlocked(data.items),
      })
    if (!online) return reply(library.searchPage(q, Number(cursor)), 'local')
    const service = catalog
    try {
      const data = await service.searchPage(q, cursor, order)
      if (service !== catalog) throw Error('unavailable')
      return reply(data, 'youtube')
    } catch (e) {
      const warning = ['quota', 'noKey', 'slow', 'apiKey', 'channelMissing'].includes(e.message)
        ? e.message
        : 'unavailable'
      return reply({ items: [], next: cursor, warning, failed: true }, 'youtube')
    }
  }
  command(c)
  if (c.op === 'add') send(ws, { type: 'added' })
}
wss.on('connection', (ws, req) => {
  ws.ip = req.socket.remoteAddress
  ws.address = req.socket.localAddress
  ws.local = req.socket.localAddress === local
  ws.alive = true
  ws.on('pong', () => {
    ws.alive = true
  })
  ws.on('error', () => ws.terminate())
  const timer = setTimeout(() => {
    if (!ws.authed) ws.close(4000)
  }, 90000)
  let start = Date.now(),
    n = 0
  ws.on('message', (buf, binary) => {
    if (Date.now() - start >= 1000) {
      n = 0
      start = Date.now()
    }
    if (binary || ++n > 40) return ws.close(1008)
    let c
    try {
      c = JSON.parse(buf.toString())
    } catch {
      return ws.close(1007)
    }
    handle(ws, c).catch((e) =>
      send(ws, {
        type: 'error',
        code: ['quota', 'noKey', 'slow', 'badLink', 'invalid', 'denied', 'full'].includes(e.message)
          ? e.message
          : 'unavailable',
      }),
    )
  })
  ws.on('close', () => {
    clearTimeout(timer)
    if (player === ws) {
      player = null
      broadcast()
    }
    if (ws.device?.ws === ws) {
      ws.device.ws = null
      deviceList()
      broadcast()
    }
  })
})
const files = {
  '/': 'index.html',
  '/player': 'index.html',
  '/app.js': 'app.js',
  '/style.css': 'style.css',
  '/sky.svg': 'sky.svg',
  '/beam.png': 'beam.png',
  '/icon.svg': 'icon.svg',
  '/manifest.webmanifest': 'manifest.webmanifest',
}
function allowed(req) {
  const sock = req.socket
  return (
    req.headers.host === sock.localAddress + ':' + port &&
    (sock.remoteAddress === local || privateIP(sock.remoteAddress))
  )
}
function serve(req, res) {
  const isLocal = req.socket.localAddress === local
  const fail = () => {
    res.writeHead(403)
    res.end()
  }
  if (!allowed(req)) return fail()
  if (req.url === '/search-settings') {
    if (!isLocal || req.socket.remoteAddress !== local) return fail()
    return settings(req, res)
  }
  if (isLocal && req.headers['x-beam-stop'] === stopKey) {
    if (req.url === '/health') {
      res.end('ok')
      return
    }
    if (req.method === 'POST' && req.url === '/stop') {
      res.end('ok')
      return shutdown()
    }
  }
  if (req.method !== 'GET' || !Object.hasOwn(files, req.url) || (!isLocal && req.url === '/player'))
    return fail()
  const file = files[req.url]
  const mime = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    png: 'image/png',
    svg: 'image/svg+xml',
    webmanifest: 'application/manifest+json',
  }
  const data = fs.readFileSync(path.join(root, 'public', file))
  res.writeHead(200, {
    'Content-Type': mime[path.extname(file).slice(1)] + '; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self' https://www.youtube.com https://s.ytimg.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; connect-src 'self' ws://" +
      req.headers.host +
      "; frame-src https://www.youtube.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'",
  })
  res.end(data)
}
async function listen(ip, p) {
  const server = http.createServer(serve)
  server.on('upgrade', (req, socket, head) => {
    if (
      !allowed(req) ||
      req.url !== '/socket' ||
      req.headers.origin !== 'http://' + req.headers.host ||
      wss.clients.size >= 64
    )
      return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(p, ip, () => {
      listeners.set(ip, server)
      resolve()
    })
  })
}
let discovery
function advertise() {
  if (process.platform !== 'darwin' || closing) return
  if (listeners.size <= 1) {
    discovery?.kill()
    return
  }
  if (discovery) return
  discovery = spawn(
    '/usr/bin/dns-sd',
    ['-R', 'Beam Remote', '_beamremote._tcp', 'local.', String(port)],
    { stdio: 'ignore' },
  )
  discovery.once('error', () => console.warn('Enter the Mac address manually on the phone'))
  discovery.once('close', () => {
    discovery = null
  })
}
let refreshing = false
async function refresh() {
  if (refreshing) return
  refreshing = true
  const ips = addresses()
  let changed = false
  for (const [ip, server] of listeners) {
    if (ip === local || ips.includes(ip)) continue
    for (const ws of wss.clients) if (ws.address === ip) ws.terminate()
    server.close()
    listeners.delete(ip)
    changed = true
  }
  for (const ip of ips) {
    if (listeners.has(ip)) continue
    try {
      await listen(ip, port)
      changed = true
    } catch {
      console.warn('Cannot bind ' + ip)
    }
  }
  refreshing = false
  advertise()
  if (changed) await pairing()
}
function shutdown() {
  if (closing) return
  closing = true
  discovery?.kill()
  if (awake) awake.kill()
  for (const ws of wss.clients) ws.close(4001)
  for (const srv of listeners.values()) srv.close()
  try {
    if (JSON.parse(fs.readFileSync(infoFile)).stopKey === stopKey) fs.unlinkSync(infoFile)
  } catch {}
  setTimeout(() => process.exit(), 150)
}
async function main() {
  port = Number(process.env.BEAM_PORT || 43880)
  if (!Number.isInteger(port) || port < 1024 || port > 65515)
    throw Error('Invalid BEAM_PORT (1024–65515)')
  for (let i = 0; ; i++, port++) {
    try {
      await listen(local, port)
      break
    } catch (e) {
      if (i >= 19 || e.code !== 'EADDRINUSE') throw e
    }
  }
  rotate()
  await refresh()
  fs.writeFileSync(infoFile, JSON.stringify({ port, stopKey, pid: process.pid }), { mode: 0o600 })
  console.log('Mac → http://127.0.0.1:' + port + '/player')
  for (const ip of listeners.keys()) if (ip !== local) console.log('Remote → http://' + ip + ':' + port)
  setInterval(refresh, 8000)
  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate()
      else {
        ws.alive = false
        ws.ping()
      }
    }
    for (const [ip, a] of attempts) if (Date.now() - a.start > 60000) attempts.delete(ip)
  }, 12000)
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}
main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
