'use strict'
const randomInt=n=>Math.floor(Math.random()*n)
function randomUUID(){
  if(crypto.randomUUID)return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=(bytes[6]&15)|64
  bytes[8]=(bytes[8]&63)|128
  return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
const validID = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)
const urlFor = (id) => 'https://www.youtube.com/watch?v=' + id
function parseLink(input) {
  if (typeof input !== 'string' || input.length > 2048) return null
  const raw = input.trim()
  if (validID(raw)) return { id: raw, start: 0 }
  try {
    const url = new URL(raw.includes('://') ? raw : 'https://' + raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port)
      return null
    const host = url.hostname.replace(/^www\./, '')
    const [, type, part] = url.pathname.split('/')
    let id
    if (host === 'youtu.be') id = type
    if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      if (type === 'watch') id = url.searchParams.get('v')
      if (['live', 'shorts', 'embed', 'v'].includes(type)) id = part
    }
    if (!validID(id)) return null
    const t = url.searchParams.get('t') || url.searchParams.get('start') || ''
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
    return {
      id,
      start: m ? Math.min(604800, (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) : 0,
    }
  } catch {
    return null
  }
}
function duration(s) {
  const m = String(s).match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0
}
const within = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
function engine() {
  const s = {
    now: null,
    queue: [],
    history: [],
    position: 0,
    duration: 0,
    volume: 75,
    muted: false,
    shuffle: false,
    repeat: 'off',
    phase: 'idle',
    error: 0,
    rev: 0,
    playing: false,
    skipHeld: false,
    eq: [0, 0, 0],
  }
  const restricted = () => s.phase === 'error' && [101, 150].includes(s.error)
  function skipRestricted(rev) {
    if (!restricted() || rev !== s.rev || !s.queue.length || s.skipHeld) return
    return next(false)
  }
  function holdRestricted(rev) {
    if (!restricted() || rev !== s.rev) throw Error('invalid')
    s.skipHeld = true
    return urlFor(s.now.id)
  }
  function load(item, remember = true) {
    s.skipHeld = false
    if (restricted()) remember = false
    if (s.now && remember) s.history = [s.now, ...s.history].slice(0, 50)
    s.now = item
    s.position = item.start
    s.duration = item.duration
    s.phase = 'loading'
    s.error = 0
    s.playing = true
    s.eq = [0, 0, 0]
    s.rev++
    return 'load'
  }
  function next(auto) {
    if (auto && s.repeat === 'one') return load({ ...s.now, start: 0 }, false)
    const index = s.shuffle && s.queue.length ? randomInt(s.queue.length) : 0
    if (s.repeat === 'all' && s.now && !restricted()) s.queue.push(s.now)
    const item = s.queue.splice(index, 1)[0]
    if (item) return load(item)
    if (auto) {
      s.playing = false
      s.phase = 'ended'
      s.position = s.duration || s.position
    }
    return 'sync'
  }
  function dispatch(c) {
    if (!c || typeof c !== 'object') throw Error('invalid')
    const i = s.queue.findIndex((item) => item.uid === c.uid)
    switch (c.op) {
      case 'eq':
        if (!s.now || !s.eqSupported || c.rev !== s.rev || !Array.isArray(c.levels) ||
            c.levels.length !== 3 || !c.levels.every(v => Number.isInteger(v) && Math.abs(v) <= 6)) break
        s.eq = [...c.levels]
        return 'eq'
      case 'add':
      case 'load': {
        const link = parseLink(c.link)
        if (!link) throw Error('badLink')
        const item = { ...link, uid: randomUUID(), title: '', channel: '', duration: 0 }
        if (c.op === 'load') return load(item)
        if (s.queue.length >= 100) throw Error('full')
        s.queue.push(item)
        return 'sync'
      }
      case 'pick':
        if (i >= 0) return load(s.queue.splice(i, 1)[0])
        break
      case 'remove':
        if (i >= 0) {
          s.queue.splice(i, 1)
          return 'sync'
        }
        break
      case 'move':
        if (i >= 0 && [-1, 1].includes(c.by) && within(i + c.by, 0, s.queue.length - 1)) {
          s.queue.splice(i + c.by, 0, s.queue.splice(i, 1)[0])
          return 'sync'
        }
        break
      case 'next':
        if (c.rev !== undefined && c.rev !== s.rev) return 'sync'
        return next(false)
      case 'prev':
        if (s.history.length) {
          if (s.now && !restricted() && s.queue.length >= 100) throw Error('full')
          if (s.now && !restricted()) s.queue.unshift(s.now)
          return load(s.history.shift(), false)
        }
        if (s.now) return load({ ...s.now, start: 0 }, false)
        break
      case 'shuffle':
        s.shuffle = !s.shuffle
        return 'sync'
      case 'repeat':
        s.repeat = { off: 'all', all: 'one', one: 'off' }[s.repeat]
        return 'sync'
      case 'volume':
        if (within(c.value, 0, 100)) {
          s.volume = Math.round(c.value)
          s.muted = false
          return 'volume'
        }
        break
      case 'mute':
        s.muted = !s.muted
        return 'volume'
      case 'play':
      case 'pause':
        if (!s.now && c.op === 'play' && s.queue.length) return next(false)
        if (!s.now) break
        if (c.op === 'play' && ['ended', 'error'].includes(s.phase))
          return load({ ...s.now, start: 0 }, false)
        s.playing = c.op === 'play'
        s.phase = s.playing ? 'loading' : 'paused'
        return c.op
      case 'seek':
        if (s.now && within(c.value, 0, s.duration || 604800)) {
          s.position = c.value
          return 'seek'
        }
        break
    }
    throw Error('invalid')
  }
  function report(r) {
    if (!s.now || r.rev !== s.rev || r.id !== s.now.id) return
    if (restricted() && r.phase !== 'playing') return
    if (r.phase === 'ended') {
      if (s.phase === 'ended' || s.phase === 'error') return
      return next(true)
    }
    if (!['playing', 'paused', 'loading', 'blocked', 'error', 'ready'].includes(r.phase)) return
    if (s.phase === 'ended' && r.phase !== 'playing') return
    if (within(r.duration, 0.01, 1e8)) s.duration = s.now.duration = r.duration
    if (within(r.position, 0, 1e8)) s.position = r.position
    if (within(r.volume, 0, 100) && typeof r.muted === 'boolean') {
      s.volume = Math.round(r.volume)
      s.muted = r.muted
    }
    if (r.phase === 'playing') s.playing = true
    if (['paused', 'blocked', 'error'].includes(r.phase)) s.playing = false
    s.phase = r.phase
    s.error = r.phase === 'error' && Number.isInteger(r.error) ? r.error : 0
    return 'sync'
  }
  return { s, dispatch, report, restricted, skipRestricted, holdRestricted }
}
module.exports = { engine, validID, parseLink, duration, urlFor }
