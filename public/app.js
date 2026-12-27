'use strict'
const $ = (id) => document.getElementById(id),
  all = (sel) => document.querySelectorAll(sel)
const host = location.pathname === '/player'
const android = !host && navigator.userAgent.includes('BeamAndroid/')
const inside = android && /BeamAndroid\/(?:1\.[5-9]|[2-9]\.)/.test(navigator.userAgent)
const qrAndroid = !host && !android && /Android/i.test(navigator.userAgent)
const words = {
  onMac: ['เครื่องเล่น Mac', 'Mac player'],
  navigation: ['เมนูหลัก', 'Main navigation'],
  genres: ['แนวเพลง', 'Music genres'],
  account: ['บัญชีและช่องที่ติดตาม', 'Account & subscriptions'],
  help: ['วิธีค้นหาออนไลน์', 'Search options'],
  language: ['เปลี่ยนเป็นภาษาอังกฤษ', 'Switch to Thai'],
  openBeam: ['เปิดในแอป Beam', 'Open in Beam'],
  appQuery: ['ค้นหาในแอป Beam', 'Search in Beam'],
  webYT: ['ค้นบน YouTube ↗', 'YouTube search ↗'],
  qrHelp: [
    'สแกน QR แล้ว · กดค้นหาเพื่อดูผลในแอป Beam 1.7 บนมือถือ ส่งคำค้นให้แอปโดยอัตโนมัติ',
    'Paired by browser. Press Search to continue in Beam 1.7 with this query.',
  ],
  appMissing: [
    'ถ้าเปิดแอปไม่ได้ ให้อัปเดต Beam บน Android เป็น 1.7 แล้วเปิดหน้านี้ใน Chrome หรือกดค้นบน YouTube ↗',
    'If Beam did not open, update to Android 1.7 and open this page in Chrome, or use YouTube search ↗.',
  ],
  webSetup: [
    'ถ้าต้องการผลในหน้า QR นี้ ให้เปิด “ตั้งค่าค้นหา YouTube” บน Mac แล้วบันทึก API Key ครั้งเดียว',
    'To see results right here, save an API key in YouTube search settings on the Mac.',
  ],
  expired: [
    'การเชื่อมต่อจาก QR หมดอายุ ใส่ PIN จาก Mac เพื่อเปิดคำค้นต่อ',
    'QR handoff expired. Enter the Mac PIN to continue your search.',
  ],

  feed: ['บัญชี YouTube ของฉัน', 'My YouTube account'],
  subscriptions: ['ช่องที่ติดตาม', 'Subscriptions'],
  feedHint: [
    'ลงชื่อเข้าใช้ในแท็บเบราว์เซอร์ แล้วเปิดคลิปและแตะ ⋮ → ส่งคลิปไป Beam',
    'Sign in in the browser tab, open a video, then tap ⋮ → Send to Beam.',
  ],
  holdSkip: ['หยุดข้าม', 'Cancel skip'],
  skipNow: ['ข้ามเลย', 'Skip now'],
  skipInfo: ['ข้ามอัตโนมัติใน {n} วินาที', 'Skipping in {n}s'],
  openOfficial: ['เปิด YouTube บน Mac', 'Open YouTube on Mac'],
  official: [
    'เปิดในเบราว์เซอร์ Mac แล้ว ใช้ปุ่มของ YouTube ควบคุมคลิปนี้',
    'Opened on the Mac. Use YouTube’s controls for this video.',
  ],
  outside: ['แท็บนี้ใช้รีโมต Beam ควบคุมไม่ได้', 'Use YouTube controls in the new tab.'],

  inside: ['ดูผลจากเว็บใน Beam', 'See web results in Beam'],
  inlineHint: [
    'พิมพ์แล้วกดค้นหา เลือกคลิปแล้วกด “เล่นบน Mac”',
    'Search, select a video, then tap Play on Mac.',
  ],
  onlineHint: [
    'ค้นหา YouTube ใน Beam · แตะคลิปเพื่อเล่นบน Mac',
    'Search YouTube here · Tap a video to play on Mac',
  ],
  channelHint: [
    'พิมพ์ @ชื่อช่อง เพื่อดูวิดีโอของช่องนั้น',
    'Enter a channel’s @handle to see its uploads.',
  ],
  channelMissing: ['ไม่พบช่องนี้ ตรวจชื่อหลัง @ อีกครั้ง', 'Channel not found. Check its @handle.'],
  uploads: ['วิดีโอของช่อง', 'Channel uploads'],
  newest: ['ล่าสุด', 'Latest'],
  preview: ['ตัวอย่างจากคลังในเครื่อง', 'Local previews'],
  enterSearch: [
    'พิมพ์ชื่อคลิปหรือช่อง แล้วกดค้นหา',
    'Enter a video or channel name and tap Search.',
  ],
  waitingSearch: ['รอพิมพ์เสร็จ หรือกดค้นหาได้เลย', 'Finish typing or tap Search now.'],
  webOnly: [
    'พิมพ์คำค้นแล้วกดค้นบน YouTube ↗ เพื่อดูผลออนไลน์',
    'Enter a query to search on YouTube ↗.',
  ],
  shared: ['คลิปที่แชร์จาก YouTube', 'Shared from YouTube'],
  recommend: ['แนะนำ', 'Explore'],
  discoverTitle: ['วันนี้ฟังอะไรดี', 'Pick a song'],
  refresh: ['เปลี่ยนชุด', 'Refresh'],
  mix: ['รวมเพลง', 'For you'],
  thai: ['เพลงไทย', 'Thai'],
  world: ['สากล', 'Global'],
  chill: ['ฟังสบาย', 'Chill'],
  dance: ['เต้น', 'Dance'],
  soft: ['เพลงช้า', 'Mellow'],
  kpop: ['K-Pop', 'K-Pop'],
  jpop: ['J-Pop', 'J-Pop'],
  scope: ['คลัง Beam', 'Beam library'],
  setup: ['ตั้งค่าค้นหา YouTube', 'YouTube search settings'],
  more: ['ดูเพิ่มเติม', 'Show more'],
  retrySearch: ['ลองอีกครั้ง', 'Try again'],
  openOnly: ['ดูบน YouTube เท่านั้น ↗', 'Watch on YouTube ↗'],
  noKey: ['ตั้งค่าคีย์บน Mac เพื่อดูผลออนไลน์ในรายการ', 'Set a key on the Mac for online results.'],
  apiKey: [
    'ตรวจ API Key และสิทธิ์ YouTube Data API v3 บน Mac',
    'Check the API key and YouTube Data API v3 permissions on the Mac.',
  ],
  partial: [
    'ข้อมูลบางคลิปไม่ครบ ลองแตะเพื่อเล่นได้',
    'Some details could not be loaded. Tap to try playback.',
  ],
  noneYT: ['ไม่พบคลิปจาก YouTube สำหรับคำนี้', 'No YouTube matches for this search.'],
  tooLong: ['กรุณาใช้คำค้นไม่เกิน 500 ตัวอักษร', 'Use a search term of up to 500 characters.'],
  opened: ['เปิดค้นหา YouTube ใน Beam แล้ว', 'YouTube search is now enabled in Beam.'],
  ready: ['พร้อมฉายบน Mac', 'Ready to play'],
  scanHint: [
    'เปิด Beam บนมือถือ หรือสแกน QR เพื่อใช้เว็บ',
    'Open Beam on Android or scan the QR code for the web remote.',
  ],
  now: ['กำลังเล่น', 'NOW PLAYING'],
  pair: ['จับคู่มือถือ', 'Pair phone'],
  connect: ['เชื่อมต่อมือถือ', 'Connect your phone'],
  close: ['ปิด', 'Close'],
  full: ['เต็มจอ', 'Fullscreen'],
  stopBeam: ['ปิดระบบ', 'Quit Beam'],
  stopAsk: [
    'ปิด Beam และล้างคิวหรือไม่? มือถือยังจับคู่ไว้',
    'Quit Beam and clear the queue? Paired devices will be remembered.',
  ],
  stopped: ['ปิด Beam แล้ว ปิดแท็บนี้ได้เลย', 'Beam has stopped. You can close this tab.'],
  same: [
    'ใช้ Wi-Fi เดียวกัน เปิดแอป Beam เลือก Mac แล้วใส่ PIN หรือสแกน QR เพื่อใช้เว็บ',
    'On the same Wi-Fi, select this Mac in Beam and enter the PIN or scan for the web remote.',
  ],
  noWifi: [
    'ไม่พบ IP ในวง LAN ตรวจสอบ Wi-Fi แล้วรอสักครู่',
    'No private network found. Check Wi-Fi and wait a few seconds.',
  ],
  devices: ['อุปกรณ์ที่จับคู่', 'Paired devices'],
  rotate: ['เปลี่ยน QR และ PIN', 'Renew QR and PIN'],
  revoke: ['ตัดการเชื่อมต่อ', 'Revoke'],
  offline: ['ออฟไลน์', 'Offline'],
  online: ['เชื่อมต่อแล้ว', 'Connected'],
  enter: ['ใส่ PIN 6 หลักบนหน้าจอ Mac', 'Enter the six-digit PIN on your Mac.'],
  join: ['เชื่อมต่อ', 'Connect'],
  busy: ['กำลังเชื่อมต่อ…', 'Connecting…'],
  send: ['ส่ง', 'Send'],
  empty: ['ยังไม่มีวิดีโอ', 'No video selected'],
  first: ['ค้นหาคลิปหรือเลือกเพลงแนะนำ', 'Pick your first video'],
  placeholder: ['ค้นหาคลิป เพลง หรือช่อง', 'Find videos, songs or channels'],
  find: ['ค้นหาคลิปบน YouTube', 'Search YouTube videos'],
  prev: ['ก่อนหน้า', 'Previous'],
  next: ['ถัดไป', 'Next'],
  play: ['เล่น', 'Play'],
  pause: ['หยุดชั่วคราว', 'Pause'],
  ahead: ['เดินหน้า 10 วินาที', 'Forward 10 seconds'],
  back: ['ย้อน 10 วินาที', 'Back 10 seconds'],
  seek: ['ตำแหน่งวิดีโอ', 'Seek'],
  mute: ['ปิดเสียง', 'Mute'],
  unmute: ['เปิดเสียง', 'Unmute'],
  volume: ['ระดับเสียง', 'Volume'],
  shuffle: ['สุ่มเล่น', 'Shuffle'],
  repeat: ['เล่นซ้ำ', 'Repeat'],
  one: ['ซ้ำรายการเดียว', 'Repeat one'],
  all: ['ซ้ำทั้งหมด', 'Repeat all'],
  off: ['เล่นซ้ำ', 'Repeat'],
  results: ['ผลการค้นหา', 'Search results'],
  queue: ['คิว', 'Queue'],
  remote: ['รีโมต', 'Remote'],
  search: ['ค้นหา', 'Search'],
  add: ['เพิ่มเข้าคิว', 'Add to queue'],
  added: ['เพิ่มเข้าคิวแล้ว', 'Added to queue'],
  load: ['เล่นบน Mac', 'Play on Mac'],
  up: ['เลื่อนขึ้น', 'Move up'],
  down: ['เลื่อนลง', 'Move down'],
  remove: ['ลบ', 'Remove'],
  idle: ['รอวิดีโอ', 'Waiting for a video'],
  playing: ['กำลังเล่น', 'Playing'],
  paused: ['พักอยู่', 'Paused'],
  loading: ['กำลังโหลด…', 'Loading…'],
  ended: ['เล่นจบแล้ว', 'Ended'],
  none: ['ไม่พบในคลัง Beam ลองใช้คำสั้นลง', 'No local matches. Try a shorter query.'],
  emptyQueue: ['ยังไม่มีรายการในคิว', 'The queue is empty'],
  noResults: ['ลองพิมพ์ชื่อคลิปหรือช่อง', 'Type a video title or channel.'],
  badLink: ['ลิงก์ YouTube ไม่ถูกต้อง', 'Invalid YouTube link'],
  denied: ['PIN ไม่ถูกต้องหรือหมดอายุ', 'Invalid or expired PIN'],
  slow: ['ลองใหม่อีกสักครู่', 'Please wait and try again'],
  fullError: ['รายการเต็มแล้ว', 'Limit reached'],
  invalid: ['คำสั่งนี้ใช้ไม่ได้ในขณะนี้', 'This action is unavailable'],
  unavailable: [
    'เชื่อมต่อ YouTube ไม่สำเร็จ โปรดตรวจสอบอินเทอร์เน็ตและคีย์',
    'YouTube unavailable. Check your network and API key.',
  ],
  quota: ['ตรวจสอบสิทธิ์และโควตา API บน Mac', 'Check API permissions and quota on the Mac.'],
  noHost: ['เปิดหน้า Player บน Mac เพื่อเล่นวิดีโอ', 'Open the player on your Mac to play video.'],
  blocked: [
    'กดเล่นบน Mac หนึ่งครั้งเพื่ออนุญาตเสียงและวิดีโอ',
    'Press Play on the Mac once to allow playback.',
  ],
  error: [
    'เล่นไม่ได้ ลองเปิดใน YouTube หรือเลือกวิดีโออื่น',
    'Playback failed. Open on YouTube or choose another video.',
  ],
  embed: ['เจ้าของคลิปไม่อนุญาตให้เล่นใน Beam', 'The owner disabled embedded playback.'],
  network: [
    'โหลดตัวเล่น YouTube ไม่ได้ ตรวจอินเทอร์เน็ตแล้วกดเล่นอีกครั้ง',
    'Cannot load YouTube. Check the connection and press Play again.',
  ],
  missing: ['วิดีโอถูกลบหรือเป็นส่วนตัว', 'Private or removed video'],
  referrer: [
    'YouTube ตรวจสอบหน้าเว็บไม่ได้ ลองเปิดด้วย Chrome และตรวจการตั้งค่าความเป็นส่วนตัว',
    'YouTube could not verify this page. Try Chrome and check privacy settings.',
  ],
  replaced: [
    'เปิดอยู่ในอีกแท็บแล้ว รีโหลดเพื่อใช้งานที่นี่',
    'Active in another tab. Reload to use this tab.',
  ],
  revoked: ['Mac ยกเลิกการจับคู่แล้ว', 'Pairing revoked by Mac'],
  noDevice: ['ยังไม่มีมือถือเชื่อมต่อ', 'No phones connected'],
  waiting: ['รอการเชื่อมต่อจากมือถือ', 'Waiting for a phone'],
  code: ['พิมพ์ PIN หรือสแกน QR อีกครั้ง', 'Enter the PIN or scan again'],
  playHint: [
    'แตะคลิปบนมือถือเพื่อเล่น หรือกด + เพื่อเพิ่มเข้าคิว',
    'Tap a video on your phone to play or + to queue it.',
  ],
}
const icons = {
  user: 'M16 8a4 4 0 11-8 0 4 4 0 018 0M4 21a8 8 0 0116 0',
  spark:
    'M10 3l2.6 6.4L19 12l-6.4 2.6L10 21l-2.6-6.4L1 12l6.4-2.6zM19 2v6m-3-3h6M20 17v5m-2.5-2.5h5',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2v3h5M14 21h3M21 21v-1M21 14h-1',
  full: 'M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5',
  close: 'M6 6l12 12M18 6L6 18',
  rotate: 'M20 10a8 8 0 10-1 7M20 4v6h-6',
  search: 'M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  cast: 'M3 9V5h18v14h-6M3 13a7 7 0 017 7M3 17a3 3 0 013 3',
  play: 'M6 4v16l13-8Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4Z',
  prev: 'M18 5v14L7 12ZM5 5h1v14H5z',
  next: 'M6 5v14l11-7ZM18 5h1v14h-1Z',
  back: 'M4 8a9 9 0 111 11M4 3v5h5',
  ahead: 'M20 8a9 9 0 10-1 11M20 3v5h-5',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 5q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  shuffle: 'M3 6h3c6 0 6 12 12 12h3l-3 3m3-3-3-3M3 18h3q2 0 4-3m4-6q2-3 4-3h3l-3-3m3 3-3 3',
  repeat: 'M3 11V8q0-3 3-3h14l-3-3m3 3-3 3M21 13v3q0 3-3 3H4l3 3m-3-3 3-3',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  add: 'M5 12h14M12 5v14',
  remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
}
let lang = localStorage.lang === 'en' ? 1 : 0
const t = (k) => words[k]?.[lang] || k
function icon(el, k) {
  const solid = ['prev', 'next', 'play', 'pause'].includes(k)
  if (el.firstElementChild?.tagName === 'svg') el.firstElementChild.remove()
  el.insertAdjacentHTML(
    'afterbegin',
    '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="' +
      (solid ? 'currentColor' : 'none') +
      '" stroke-width="' +
      (solid ? 1.1 : 1.8) +
      '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[k] +
      '"/>' +
      (['back', 'ahead'].includes(k)
        ? '<text x="6" y="16.5" font-weight="bold" font-size="10" fill="currentColor" stroke="none">10</text>'
        : '') +
      '</svg>',
  )
}
function label(el, k) {
  el.setAttribute('aria-label', t(k))
  el.title = t(k)
}
function text(id, value) {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
function node(tag, cls, value) {
  const el = document.createElement(tag)
  el.className = cls
  if (value !== undefined) el.textContent = value
  return el
}
function btn(k, ico, click, caption = false) {
  const b = node('button', '', caption ? t(k) : '')
  label(b, k)
  icon(b, ico)
  b.onclick = click
  return b
}
function clock(v) {
  const n = Math.floor(v || 0)
  return (
    (n >= 3600 ? Math.floor(n / 3600) + ':' : '') +
    String(Math.floor(n / 60) % 60).padStart(n >= 3600 ? 2 : 1, '0') +
    ':' +
    String(n % 60).padStart(2, '0')
  )
}
let socket,
  connected = false,
  finished = false,
  retry = 0,
  timer,
  toastTimer,
  view = 'discover',
  st = null,
  links = [],
  devices = [],
  results = null,
  lastQueue = '',
  busy = false
let picks = [],
  topic = 'mix',
  round = 0,
  seq = 0,
  searchTimer,
  ticket = '',
  ticketAt = 0,
  appMissing = false,
  sortOrder = 'relevance',
  pendingQuery = '',
  nextCursor = '',
  resultTotal = 0,
  failed = false,
  appending = false,
  source = 'local',
  warning = ''
const fragment = new URLSearchParams(location.hash.slice(1))
let claim = fragment.get('pair')
let transfer = inside ? fragment.get('transfer') : null
let resumeQuery = transfer ? (fragment.get('q') || '').trim().slice(0, 500) : ''
let resumeReady = false
let fallbackQ = fragment.get('noapp')
function restoreFallback(q) {
  appMissing = true
  $('query').value = q.slice(0, 500)
  findSongs(false)
}
function refreshTransfer() {
  if (qrAndroid && connected && !document.hidden && !st?.search) send('handoff')
}
if (qrAndroid) {
  setInterval(refreshTransfer, 80000)
  window.addEventListener('hashchange', () => {
    const q = new URLSearchParams(location.hash.slice(1)).get('noapp')
    if (q === null) return
    history.replaceState(null, '', location.pathname)
    restoreFallback(q)
  })
}

let sharedClip = android ? fragment.get('share') : null
if (!/^[a-zA-Z0-9_-]{11}$/.test(sharedClip || '')) sharedClip = null
if (android) $('watch').target = '_self'
$('personal').hidden = !(android && /BeamAndroid\/(?:1\.[6-9]|[2-9]\.)/.test(navigator.userAgent))
let skipDeadline = 0
function countdown() {
  const n = Math.max(0, Math.ceil((skipDeadline - Date.now()) / 1000))
  $('skipInfo').hidden = !n
  if (n) text('skipInfo', t('skipInfo').replace('{n}', n))
}
setInterval(() => {
  if (skipDeadline) countdown()
}, 500)
$('holdSkip').onclick = () => send('holdSkip', { rev: st.rev })
$('skipNow').onclick = () => send('next', { rev: st.rev })
$('openOfficial').onclick = () => send('openOfficial', { rev: st.rev })
// Only the private remote gets this function. The YouTube browser has no Beam scripts.
if (inside)
  window.beamPick = (id, op) => {
    if (
      !connected ||
      socket?.readyState !== 1 ||
      !/^[A-Za-z0-9_-]{11}$/.test(id) ||
      !['add', 'load'].includes(op)
    )
      return false
    send(op, { link: id })
    discardShare()
    page(op === 'add' ? 'line' : 'controls')
    return true
  }
function discardShare() {
  sharedClip = null
  $('fromYoutube').hidden = true
  $('sharedArt').removeAttribute('src')
}
$('dismissShare').onclick = discardShare
for (const [id, op] of [
  ['playShared', 'load'],
  ['queueShared', 'add'],
]) {
  $(id).onclick = () => {
    if (!sharedClip || !connected || socket?.readyState !== 1) return toast(t('busy'))
    send(op, { link: sharedClip })
    discardShare()
    page(op === 'load' ? 'controls' : 'line')
  }
}
if (location.hash) history.replaceState(null, '', location.pathname)
document.body.className = host ? 'desktop' : 'mobile'
$('host').hidden = !host
if (host) $('host').before($('notice'))
$('host').classList.add('pairing')
function language() {
  document.documentElement.lang = lang ? 'en' : 'th'
  text('lang', lang ? 'ไทย' : 'EN')
  label($('lang'), 'language')
  text('kind', 'YouTube Remote · 1.7')
  all('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)))
  all('[data-ico]').forEach((el) => icon(el, el.dataset.ico))
  all('[data-label],[data-op]').forEach((el) => label(el, el.dataset.label || el.dataset.op))
  lastQueue = ''
  statusLabel()
  if (host) drawDevices()
  else {
    page(view)
    drawPicks()
    drawResults()
  }
  if (st) draw()
}
$('lang').onclick = () => {
  lang = 1 - lang
  localStorage.lang = lang ? 'en' : 'th'
  language()
}
function statusLabel() {
  const message = finished
    ? t('offline')
    : !connected
      ? t('busy')
      : host
        ? t('online') + ' · ' + (st?.online || 0)
        : st?.player
          ? t('online')
          : t('offline')
  text('status', message)
  $('status').classList.toggle('ok', connected && (host || st?.player))
}
function toast(msg) {
  clearTimeout(toastTimer)
  text('toast', msg)
  $('toast').hidden = false
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3600)
}
function send(op, extra = {}) {
  if (socket?.readyState === 1) socket.send(JSON.stringify({ op, ...extra }))
  else if (op !== 'report') toast(t('busy'))
}
function join(pin) {
  const name = android
    ? 'Beam Android'
    : /SM-A52/i.test(navigator.userAgent)
      ? 'Galaxy A52'
      : /Android/.test(navigator.userAgent)
        ? 'Android'
        : /iPhone|iPad/.test(navigator.userAgent)
          ? 'iOS'
          : 'Browser'
  send('join', { name, pin, secret: localStorage.beamToken, pair: claim, transfer })
}
$('pinForm').onsubmit = (e) => {
  e.preventDefault()
  join($('code').value)
}
function connect() {
  if (finished || socket?.readyState <= 1) return
  clearTimeout(timer)
  const ws = (socket = new WebSocket('ws://' + location.host + '/socket'))
  ws.onopen = () => {
    if (ws !== socket) return
    if (host) send('host')
    else if (claim || transfer || localStorage.beamToken) join()
    else $('join').hidden = false
  }
  ws.onmessage = (e) => {
    if (ws !== socket) return
    const m = JSON.parse(e.data)
    switch (m.type) {
      case 'pair':
        links = m.links
        text('pin', m.pin)
        $('ips').replaceChildren(...links.map((l) => new Option(l.url, l.url)))
        $('ips').hidden = links.length < 2
        showIP()
        break
      case 'devices':
        devices = m.items
        drawDevices()
        break
      case 'handoff':
        if (qrAndroid && /^[a-f0-9]{48}$/.test(m.ticket)) {
          ticket = m.ticket
          ticketAt = Date.now()
          drawResults()
        }
        break
      case 'joined':
        resumeReady = !!resumeQuery && (m.transferred || !transfer)
        if (transfer && !m.transferred && resumeQuery) {
          $('query').value = resumeQuery
          resumeQuery = ''
        }
        transfer = null
        localStorage.beamToken = m.secret
        claim = null
        $('join').hidden = true
        $('remote').hidden = false
        text('joinMsg', '')
        if (sharedClip) {
          $('fromYoutube').hidden = false
          $('sharedArt').src = thumb(sharedClip)
          window.scrollTo(0, 0)
        }
        requestPicks()
        break
      case 'denied':
        delete localStorage.beamToken
        claim = null
        $('remote').hidden = true
        $('join').hidden = false
        text('joinMsg', t(transfer ? 'expired' : m.code === 'full' ? 'fullError' : m.code))
        transfer = null
        break
      case 'state':
        connected = true
        retry = 0
        const restricted = m.phase === 'error' && [101, 150].includes(m.error)
        const fresh = restricted && (st?.rev !== m.rev || st?.phase !== 'error')
        skipDeadline = m.skipIn ? Date.now() + m.skipIn : 0
        if (!host && fresh && m.now) {
          const mark = (v) => (v.id === m.now.id ? { ...v, external: true } : v)
          picks = picks.map(mark)
          if (results) results = results.map(mark)
          drawPicks()
          drawResults()
          page('controls')
        }
        const changed = st?.search !== m.search
        st = m
        if (!host && changed) {
          if (m.search && view === 'library') toast(t('opened'))
          if (view === 'library' && $('query').value.trim()) findSongs(false)
          else drawResults()
        }
        if (qrAndroid && !m.search && (!ticket || changed)) refreshTransfer()
        if (qrAndroid && fallbackQ !== null) {
          restoreFallback(fallbackQ)
          fallbackQ = null
        }
        if (host) control(m.action)
        draw()
        if (inside && resumeReady && resumeQuery) {
          $('query').value = resumeQuery
          resumeReady = false
          resumeQuery = ''
          page('library')
          $('find').requestSubmit ? $('find').requestSubmit() : $('submitSearch').click()
        }
        break
      case 'error':
        pendingQuery = ''
        busy = false
        drawResults()
        toast(t(m.code === 'full' ? 'fullError' : m.code))
        break
      case 'official':
        toast(t('official'))
        break
      case 'added':
        toast(t('added'))
        page('line')
        break
      case 'recommended':
        if (m.topic === topic && m.round === round) {
          picks = m.items
          drawPicks()
        }
        break
      case 'results':
        if (m.seq !== seq) break
        pendingQuery = ''
        source = m.source
        warning = m.warning
        busy = false
        failed = !!m.failed
        nextCursor = m.next || ''
        resultTotal = m.total || 0
        appending = false
        if (m.append) {
          const ids = new Set((results || []).map((item) => item.id))
          results = (results || []).concat(m.items.filter((item) => !ids.has(item.id)))
        } else results = m.items
        drawResults()
        break
    }
  }
  ws.onclose = (e) => {
    if (ws !== socket) return
    connected = false
    ticket = ''
    $('openBeam').hidden = true
    $('openBeam').removeAttribute('href')
    pendingQuery = ''
    clearTimeout(searchTimer)
    searchTimer = null
    if (busy) {
      failed = true
      warning = 'busy'
      appending = false
      busy = false
      if (!host) drawResults()
    }
    busy = false
    if (e.code === 4001) {
      finished = host
      if (host) yt?.pauseVideo?.()
      toast(t('offline'))
    }
    if (e.code === 4002) {
      finished = true
      $('remote').hidden = true
      toast(t('replaced'))
      if (host) yt?.pauseVideo?.()
    }
    if (finished) {
      $('stopBeam').hidden = true
      $('host').hidden = true
      $('remote').hidden = true
      $('notice').hidden = false
      $('notice').firstElementChild.textContent = t(e.code === 4001 ? 'stopped' : 'replaced')
      $('resume').hidden = true
      $('watch').hidden = true
      skipDeadline = 0
      for (const id of ['skipInfo', 'holdSkip', 'skipNow', 'openOfficial']) $(id).hidden = true
    }
    if (e.code === 4003) {
      delete localStorage.beamToken
      claim = null
      $('remote').hidden = true
      $('join').hidden = false
      $('code').value = ''
      text('joinMsg', t('revoked'))
    }
    statusLabel()
    if (!finished) timer = setTimeout(connect, Math.min(5000, 450 * 2 ** Math.min(4, retry++)))
  }
}
window.addEventListener('online', connect)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    connect()
    refreshTransfer()
  }
})
function showIP() {
  const link = links[$('ips').selectedIndex] || links[0]
  $('noWifi').hidden = !!link
  $('qr').hidden = !link
  if (link) $('qr').src = link.qr
  text('address', link?.url || '')
  $('address').hidden = links.length > 1
}
$('ips').onchange = showIP
function drawDevices() {
  text('count', devices.length)
  $('devices').replaceChildren(
    ...devices.map((d) => {
      const row = node('div', 'row device')
      row.append(
        node('span', 'dot' + (d.online ? ' on' : '')),
        node('span', '', d.name + ' · ' + d.id.slice(-4)),
        btn('revoke', 'close', () => send('revoke', { uid: d.id })),
      )
      return row
    }),
  )
  if (!devices.length) $('devices').append(node('p', '', t('noDevice')))
}
function pairing(show) {
  $('host').classList.toggle('pairing', show)
  $('pairBox').hidden = !show
}
$('rotate').onclick = () => send('rotate')
$('stopBeam').hidden = !host
$('stopBeam').onclick = () => {
  if (connected && window.confirm(t('stopAsk'))) send('shutdown')
}
$('pairBtn').onclick = () => pairing($('pairBox').hidden)
$('hidePair').onclick = () => pairing(false)
$('full').onclick = async () => {
  try {
    const el = $('stage')
    await (el.requestFullscreen || el.webkitRequestFullscreen).call(el)
  } catch {
    toast(lang ? 'Use the YouTube fullscreen button' : 'ใช้ปุ่มเต็มจอในตัวเล่น YouTube')
  }
}
// Keep the same playback controls and socket mounted through rotation and split view.
const dual = matchMedia('(min-width: 960px) and (min-height: 600px)')
function updateMini() {
  const show = !!st?.now && $('controls').hidden
  $('mini').hidden = !show
  document.body.classList.toggle('has-mini', show)
}
function layout() {
  const split = dual.matches && view !== 'controls'
  $('remote').classList.toggle('split', split)
  $('controls').hidden = view !== 'controls' && !split
  updateMini()
}
if (!host) {
  if (dual.addEventListener) dual.addEventListener('change', layout)
  else dual.addListener(layout)
  // Font scaling and translated labels can make the dock taller than its default size.
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      const dock = $('dock')
      const height = getComputedStyle(dock).flexDirection === 'column' ? 0 : dock.offsetHeight
      document.body.style.setProperty('--measured-dock', height + 'px')
    }).observe($('dock'))
  }
}
function page(k) {
  view = k
  if (k !== 'library' && searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
    pendingQuery = ''
    busy = false
  }
  $('remote').dataset.view = k
  for (const id of ['discover', 'library', 'line']) $(id).hidden = id !== k
  layout()
  all('nav button').forEach((b) => {
    const active = b.dataset.page === k
    b.classList.toggle('active', active)
    if (active) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  })
  window.scrollTo(0, 0)
}
all('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      page(b.dataset.page)
      if (view === 'library') $('query').focus()
      else $(view).focus({ preventScroll: true })
      if (view === 'discover') {
        $('query').value = ''
        resetSearch()
      }
    }),
)
const thumb = (id) => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
function card(item, i, queued) {
  const c = node('article', 'card'),
    top = node('button', 'row selectItem'),
    pic = node('span', 'thumb'),
    meta = node('span', 'meta')
  if (item.id) {
    const img = node('img', '')
    img.alt = ''
    img.src = thumb(item.id)
    img.width = 320
    img.height = 180
    img.loading = i < 3 ? 'eager' : 'lazy'
    img.onerror = () => {
      img.style.visibility = 'hidden'
      pic.classList.add('missingArt')
    }
    pic.append(img)
    if (item.duration || item.live)
      pic.append(node('em', '', item.live ? 'LIVE' : clock(item.duration)))
    top.append(pic)
  }
  meta.append(
    node('b', '', item.title || item.link || 'YouTube · ' + item.id),
    node('span', 'artist', item.artist || item.channel || 'YouTube'),
  )
  top.append(meta)
  if (item.external && !queued) {
    const watch = node('a', 'externalClip row')
    watch.href = 'https://www.youtube.com/watch?v=' + item.id
    watch.target = android ? '_self' : '_blank'
    watch.rel = 'noopener noreferrer'
    meta.append(node('span', 'onlyYT', t('openOnly')))
    watch.append(pic, meta)
    c.dataset.id = item.id
    c.classList.add('song')
    c.append(watch)
    return c
  }
  const actions = node('div', 'row actions'),
    uid = item.uid,
    link = item.link || item.id
  const play = btn(
    'load',
    'play',
    () => {
      send(queued ? 'pick' : 'load', queued ? { uid } : { link })
      page('controls')
      $('controls').focus({ preventScroll: true })
    },
    true,
  )
  play.className = 'playItem'
  top.setAttribute('aria-label', t('load') + ' ' + (item.title || item.id || link))
  top.onclick = play.onclick
  if (!queued && i === 0 && item.id) {
    const badge = node('span', 'coverPlay')
    icon(badge, 'play')
    top.append(badge)
  }
  c.dataset.id = item.id || ''
  if (!queued && item.id) {
    c.classList.add('song')
    const plus = btn('add', 'add', () => send('add', { link }))
    plus.className = 'addSong'
    plus.setAttribute('aria-label', t('add') + ' ' + (item.title || item.id))
    c.append(top, plus)
    return c
  }
  actions.append(play)
  if (queued) {
    c.dataset.uid = uid
    const up = btn('up', 'up', () => send('move', { uid, by: -1 })),
      down = btn('down', 'down', () => send('move', { uid, by: 1 }))
    up.disabled = i === 0
    down.disabled = i === st.queue.length - 1
    actions.append(
      up,
      down,
      btn('remove', 'remove', () => send('remove', { uid })),
    )
  } else actions.append(btn('add', 'add', () => send('add', { link }), true))
  c.append(top, actions)
  return c
}
function requestPicks() {
  send('recommend', { topic, round })
}
function drawPicks() {
  const list = ['mix', 'thai', 'world', 'chill', 'dance', 'soft', 'kpop', 'jpop']
  const strip = $('topics'),
    left = strip.scrollLeft
  const focused = strip.contains(document.activeElement)
  strip.replaceChildren(
    ...list.map((k) => {
      const b = node('button', topic === k ? 'active' : '', t(k))
      b.setAttribute('aria-pressed', String(topic === k))
      b.onclick = () => {
        topic = k
        round = 0
        requestPicks()
      }
      return b
    }),
  )
  strip.scrollLeft = left
  if (focused) strip.querySelector('.active').focus({ preventScroll: true })
  $('picks').replaceChildren(...picks.map((v, i) => card(v, i, false)))
  if (!picks.length) $('picks').append(node('p', 'blank', t('loading')))
}
$('refresh').onclick = () => {
  round = (round + 1) % 10001
  requestPicks()
}
function appLink(q) {
  if (!qrAndroid || !/^[a-f0-9]{48}$/.test(ticket) || Date.now() - ticketAt > 110000) return ''
  const fallback = location.origin + '/#noapp=' + encodeURIComponent(q)
  return (
    'intent://connect/open?mac=' +
    encodeURIComponent(location.host) +
    '&ticket=' +
    ticket +
    '&q=' +
    encodeURIComponent(q) +
    '#Intent;scheme=beamremote;package=local.beam.remote;S.browser_fallback_url=' +
    encodeURIComponent(fallback) +
    ';end'
  )
}
function drawResults() {
  const q = $('query').value.trim(),
    el = $('results')
  const online = source === 'youtube',
    link = source === 'link'
  const canQuery = !!q && q.length <= 500 && !link
  const handle = /^@[\p{L}\p{M}\p{N}._-]{1,100}$/u.test(q)
  const configured = !!st?.search
  const webSearch = !configured
  const browserOnly = !host && !inside && !configured
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
  $('qrOptions').hidden = !browserOnly || link || q.length > 500
  const open = browserOnly && qrAndroid && !link && q.length <= 500 ? appLink(q) : ''
  if (appMissing) $('help').open = true
  $('openBeam').hidden = !open
  if (open) $('openBeam').href = open
  else $('openBeam').removeAttribute('href')
  text('openBeam', t(q ? 'appQuery' : 'openBeam'))
  $('searchWeb').hidden = !browserOnly || !canQuery
  if (browserOnly) $('searchWeb').href = url
  text(
    'qrHelp',
    (qrAndroid ? t(appMissing ? 'appMissing' : 'qrHelp') : t('webOnly')) + ' ' + t('webSetup'),
  )
  text('shareHint', browserOnly ? '' : t(configured ? 'onlineHint' : 'inlineHint'))
  text('submitSearch', browserOnly && !qrAndroid && canQuery ? 'YouTube ↗' : t('search'))
  $('sources').hidden = !canQuery || !configured
  $('newest').hidden = handle
  for (const [id, active] of [
    ['onlineSearch', online && sortOrder === 'relevance'],
    ['newest', online && sortOrder === 'date'],
    ['localSearch', !online],
  ]) {
    $(id).classList.toggle('active', active)
    $(id).setAttribute('aria-pressed', String(active))
  }
  $('browseYT').hidden = !inside || !canQuery || (configured && online && busy)
  $('browseYT').href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
  $('keyHint').hidden = browserOnly || link || !canQuery || (configured && handle && online)
  text('keyHint', t(configured ? 'channelHint' : webSearch ? 'inlineHint' : 'webOnly'))
  const count = results?.length || 0
  let caption = online
    ? handle
      ? t('uploads') + ' · ' + q
      : 'YouTube'
    : link
      ? 'YouTube'
      : webSearch
        ? t('preview')
        : t('scope')
  if (results && !link && !failed) caption += ' · ' + count + (online ? '' : ' / ' + resultTotal)
  text('scope', q && (!webSearch || count || link) ? caption : '')
  const more = $('moreResults')
  more.hidden = (!nextCursor && !failed) || !canQuery
  more.disabled = busy
  more.textContent = t(busy ? 'loading' : failed ? 'retrySearch' : 'more')
  if (busy && webSearch && !appending) el.replaceChildren()
  else if (busy && !appending)
    el.replaceChildren(node('p', 'blank', t(searchTimer && online ? 'waitingSearch' : 'loading')))
  else if (!count) {
    el.replaceChildren()
    if (!failed) {
      if (!warning && !(webSearch && results))
        el.append(node('p', 'blank', t(results ? (online ? 'noneYT' : 'none') : 'enterSearch')))
    }
  } else el.replaceChildren(...results.map((item, i) => card(item, i, false)))
  if (warning) el.append(node('p', 'warning', t(warning)))
}
function resetSearch() {
  clearTimeout(searchTimer)
  searchTimer = null
  pendingQuery = ''
  seq++
  busy = false
  appending = false
  failed = false
  nextCursor = ''
  resultTotal = 0
  warning = ''
  results = null
  source = 'local'
  drawResults()
}
$('clear').onclick = () => {
  $('query').value = ''
  resetSearch()
  page('discover')
  $('discover').focus({ preventScroll: true })
}
function findSongs(submitted, online = !!st?.search, order = 'relevance') {
  const q = $('query').value.trim()
  const fingerprint = JSON.stringify([q, online, order])
  if (submitted && !searchTimer && pendingQuery === fingerprint && view === 'library') return
  resetSearch()
  sortOrder = order
  if (!q) {
    page('discover')
    return
  }
  page('library')
  if (/^(https?:\/\/|(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/)/i.test(q)) {
    const id = q.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})(?:[?&#/]|$)/)?.[1]
    source = 'link'
    results = [{ link: q, id, title: id ? 'YouTube · ' + id : q, channel: 'YouTube' }]
    drawResults()
    return
  }
  if (q.length > 500) {
    warning = 'tooLong'
    drawResults()
    return
  }
  if (!connected) {
    toast(t('busy'))
    return
  }
  source = online ? 'youtube' : 'local'
  if (online && !submitted && Array.from(q).length < 2) {
    drawResults()
    return
  }
  busy = true
  const query = { q, seq, online, order }
  const run = () => {
    searchTimer = null
    if (seq !== query.seq || !connected || view !== 'library') {
      busy = false
      return
    }
    pendingQuery = fingerprint
    send('search', query)
    drawResults()
  }
  if (submitted) run()
  else {
    searchTimer = setTimeout(run, online ? 1100 : 180)
    drawResults()
  }
}
$('onlineSearch').onclick = () => findSongs(true, true)
$('newest').onclick = () => findSongs(true, true, 'date')
$('localSearch').onclick = () => findSongs(true, false)
$('moreResults').onclick = () => {
  if (busy || !connected) return
  if (!nextCursor) {
    findSongs(true, source === 'youtube', sortOrder)
    return
  }
  appending = true
  busy = true
  warning = ''
  $('moreResults').disabled = true
  text('moreResults', t('loading'))
  send('search', {
    q: $('query').value.trim(),
    seq: ++seq,
    online: source === 'youtube',
    cursor: nextCursor,
    order: sortOrder,
  })
}
$('query').oncompositionstart = () => {
  clearTimeout(searchTimer)
  searchTimer = null
  seq++
  pendingQuery = ''
  busy = false
}
$('query').oninput = (e) => {
  if (!e.isComposing) findSongs(false)
}
$('query').oncompositionend = () => findSongs(false)
$('find').onsubmit = (e) => {
  e.preventDefault()
  $('query').blur()
  const q = $('query').value.trim()
  if (!q) {
    $('query').focus()
    return
  }
  if (
    !st?.search &&
    q.length <= 500 &&
    !/^(https?:\/\/|(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/)/i.test(q)
  ) {
    const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
    if (inside) {
      $('browseYT').href = url
      $('browseYT').click()
    } else if (qrAndroid) {
      const link = appLink(q)
      if (link) {
        $('openBeam').href = link
        $('openBeam').click()
      } else {
        send('handoff')
        toast(t('busy'))
      }
    } else {
      $('searchWeb').href = url
      $('searchWeb').click()
    }
    return
  }
  findSongs(true)
}
all('[data-op]').forEach((b) => (b.onclick = () => send(b.dataset.op)))
all('[data-skip]').forEach(
  (b) =>
    (b.onclick = () =>
      send('seek', {
        value: Math.max(0, Math.min(st.duration || 604800, st.position + Number(b.dataset.skip))),
      })),
)
$('play').onclick = () => send(st.playing ? 'pause' : 'play')
$('miniPlay').onclick = $('play').onclick
$('miniNext').onclick = () => send('next')
$('expand').onclick = () => {
  page('controls')
  $('play').focus({ preventScroll: true })
}
$('miniArt').onerror = () => ($('miniArt').hidden = true)
$('resume').onclick = () => {
  if (ytReady) yt.playVideo()
  else location.reload()
}
function paint(el) {
  el.style.setProperty('--pct', (Number(el.value) / Number(el.max)) * 100 + '%')
}
let volumeTime = 0
for (const id of ['time', 'vol']) {
  const el = $(id)
  el.oninput = () => {
    el.drag = true
    if (id === 'time') el.setAttribute('aria-valuetext', clock(el.value) + ' / ' + clock(el.max))
    paint(el)
    text(id === 'vol' ? 'vnum' : 'elapsed', id === 'vol' ? el.value : clock(el.value))
    if (id === 'vol' && Date.now() - volumeTime > 90) {
      send('volume', { value: +el.value })
      volumeTime = Date.now()
    }
  }
  el.onchange = () => {
    el.drag = false
    send(id === 'vol' ? 'volume' : 'seek', { value: +el.value })
  }
  el.onpointercancel = () => (el.drag = false)
}
function draw() {
  statusLabel()
  const { now, phase, error, queue, duration, position } = st
  const title = now?.title || (now ? 'YouTube · ' + now.id : t('first'))
  const problem = !st.player
    ? 'noHost'
    : phase === 'blocked'
      ? 'blocked'
      : phase === 'error'
        ? [101, 150].includes(error)
          ? 'embed'
          : error === 100
            ? 'missing'
            : error === 153
              ? 'referrer'
              : error === -1
                ? 'network'
                : 'error'
        : null
  const locked = problem === 'embed'
  $('openOfficial').hidden = !locked || !st.canOpen
  $('holdSkip').hidden = !locked || !st.skipIn
  $('skipNow').hidden = !locked || !queue.length
  countdown()
  $('notice').hidden = !problem
  if (problem) {
    const message =
      t(problem) +
      (error ? ' (' + error + ')' : '') +
      (locked && st.canOpen ? ' · ' + t('outside') : '')
    const description = $('notice').firstElementChild
    if (description.textContent !== message) description.textContent = message
    $('resume').hidden = !host || phase !== 'blocked'
    $('watch').hidden = !now || phase !== 'error' || (locked && st.canOpen)
    if (now) $('watch').href = 'https://www.youtube.com/watch?v=' + now.id
    if (host && document.fullscreenElement && phase !== 'playing')
      document.exitFullscreen().catch(() => {})
  }
  if (host) {
    text('hostTitle', now ? title : t('idle'))
    text(
      'hostInfo',
      now
        ? [now.channel, t(phase), clock(position) + ' / ' + clock(duration)]
            .filter(Boolean)
            .join(' · ')
        : t(st.online ? 'playHint' : 'waiting'),
    )
    return
  }
  $('query').placeholder = t('find')
  $('query').setAttribute('aria-label', $('query').placeholder)
  $('art').onerror = () => {
    $('art').style.visibility = 'hidden'
  }
  $('art').onload = () => {
    $('art').style.visibility = 'visible'
  }
  $('art').hidden = !now
  $('empty').hidden = !!now
  if (now && $('art').src !== thumb(now.id)) $('art').src = thumb(now.id)
  updateMini()
  if (now && $('miniArt').src !== thumb(now.id)) {
    $('miniArt').hidden = false
    $('miniArt').src = thumb(now.id)
  }
  text('miniTitle', title)
  text('miniArtist', now?.channel || 'YouTube')
  $('expand').setAttribute('aria-label', t('remote') + ' · ' + title)
  text('title', title)
  text('channel', now ? now.channel || 'YouTube' : t('noResults'))
  text('phase', t(phase))
  text('total', clock(duration))
  if (!$('time').drag) {
    $('time').max = duration || 1
    $('time').value = position
    $('time').setAttribute('aria-valuetext', clock(position) + ' / ' + clock(duration))
    paint($('time'))
    text('elapsed', clock(position))
  }
  $('time').disabled = !duration
  if (!$('vol').drag) {
    $('vol').value = st.volume
    paint($('vol'))
    text('vnum', st.volume)
  }
  const k = st.playing ? 'pause' : 'play',
    mute = document.querySelector('[data-op=mute]')
  for (const id of ['play', 'miniPlay']) {
    icon($(id), k)
    label($(id), k)
  }
  icon(mute, st.muted ? 'mute' : 'volume')
  label(mute, st.muted ? 'unmute' : 'mute')
  $('play').disabled = !now && !queue.length
  all('[data-skip],[data-op=prev]').forEach((b) => (b.disabled = !now))
  document.querySelector('[data-op=next]').disabled = !queue.length && st.repeat !== 'all'
  document.querySelector('[data-op=shuffle]').classList.toggle('active', st.shuffle)
  document.querySelector('[data-op=repeat]').classList.toggle('active', st.repeat !== 'off')
  $('miniNext').disabled = document.querySelector('[data-op=next]').disabled
  document.querySelector('[data-op=shuffle]').setAttribute('aria-pressed', String(!!st.shuffle))
  const repeat = document.querySelector('[data-op=repeat]')
  repeat.setAttribute('aria-pressed', String(st.repeat !== 'off'))
  label(repeat, st.repeat)
  text('mode', t(st.repeat))
  text('size', queue.length)
  text('queueTab', t('queue') + ' (' + queue.length + ')')
  const key = JSON.stringify(queue)
  if (lastQueue !== key) {
    // Restore the same action after moving an item, or its nearest sibling after removal.
    const focused = document.activeElement
    const prior = focused?.closest('#items article')
    const priorIndex = prior ? Array.from($('items').children).indexOf(prior) : -1
    const buttonIndex = prior ? Array.from(prior.querySelectorAll('button')).indexOf(focused) : -1
    const cards = queue.map((v, i) => card(v, i, true))
    $('items').replaceChildren(...cards)
    if (buttonIndex >= 0 && view === 'line') {
      const next =
        cards.find((c) => c.dataset.uid === prior.dataset.uid) ||
        cards[Math.min(priorIndex, cards.length - 1)]
      const action = next?.querySelectorAll('button')[buttonIndex]
      const target =
        action && !action.disabled ? action : next?.querySelector('button') || $('line')
      target.focus()
    }
    if (!queue.length) $('items').append(node('p', 'blank', t('emptyQueue')))
    lastQueue = key
    drawResults()
  }
}

// The iframe stays mounted on the Mac even when every phone disconnects.
let yt,
  ytReady = false,
  requested = false,
  currentRev = 0,
  phaseNow = 'idle',
  loadTimer,
  sessionId,
  errCode = 0
function report(phase, error = 0) {
  if (!st?.now || !connected || finished) return
  phaseNow = phase
  errCode = error
  const msg = { phase, error, id: st.now.id, rev: st.rev }
  if (ytReady && currentRev === st.rev && !['error', 'blocked'].includes(phase)) {
    msg.position = yt.getCurrentTime()
    msg.duration = yt.getDuration()
    msg.volume = yt.getVolume()
    msg.muted = yt.isMuted()
  }
  send('report', msg)
}
function setVolume() {
  yt.setVolume(st.volume)
  if (st.muted) yt.mute()
  else yt.unMute()
}
function loadVideo() {
  clearTimeout(loadTimer)
  currentRev = st.rev
  sessionId = st.now.uid
  phaseNow = 'loading'
  errCode = 0
  setVolume()
  const opts = { videoId: st.now.id, startSeconds: st.position || 0 }
  if (st.playing) yt.loadVideoById(opts)
  else yt.cueVideoById(opts)
  loadTimer = setTimeout(() => {
    if (phaseNow === 'loading' && yt.getPlayerState() === -1) report('blocked')
  }, 9000)
}
function setup() {
  if (yt || !st?.now) return
  yt = new YT.Player('mount', {
    videoId: st.now.id,
    width: '100%',
    height: '100%',
    playerVars: { playsinline: 1, controls: 1, origin: location.origin, fs: 1 },
    events: {
      onReady: () => {
        ytReady = true
        loadVideo()
      },
      onAutoplayBlocked: () => report('blocked'),
      onError: (e) => {
        if (!st.now || (ytReady && currentRev !== st.rev)) return
        const id = yt?.getVideoData?.()?.video_id
        if (id && id !== st.now.id) return
        report('error', Number(e.data))
      },
      onStateChange: (e) => {
        if (!ytReady || currentRev !== st.rev || !st.now) return
        const id = yt.getVideoData?.()?.video_id
        if (id && id !== st.now.id) return
        const next = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'loading', 5: 'ready' }[e.data]
        if (!next || (['blocked', 'error', 'ended'].includes(phaseNow) && next !== 'playing'))
          return
        if (next === 'ended' && !['playing', 'paused', 'loading'].includes(phaseNow)) return
        report(next)
      },
    },
  })
}
window.onYouTubeIframeAPIReady = setup
function control(action) {
  if (!st.now) {
    if (ytReady && sessionId) {
      yt.stopVideo()
      sessionId = null
      currentRev = 0
      $('welcome').hidden = false
      pairing(true)
    }
    return
  }
  if (!$('welcome').hidden) {
    $('welcome').hidden = true
    pairing(false)
  }
  if (!requested && ['restore', 'load'].includes(action)) {
    requested = true
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      requested = false
      clearTimeout(loadTimer)
      report('error', -1)
    }
    document.head.append(script)
    loadTimer = setTimeout(() => {
      if (!ytReady) report('error', -1)
    }, 20000)
  }
  if (!ytReady) return
  if (action === 'load' || currentRev !== st.rev || sessionId !== st.now.uid) loadVideo()
  else if (action === 'volume') setVolume()
  else if (action === 'play') yt.playVideo()
  else if (action === 'pause') yt.pauseVideo()
  else if (action === 'seek') yt.seekTo(st.position, true)
  else if (action === 'restore') report(phaseNow, errCode)
}
if (host)
  setInterval(() => {
    if (
      !finished &&
      ytReady &&
      currentRev === st?.rev &&
      ['playing', 'paused', 'loading'].includes(phaseNow)
    )
      report(phaseNow)
  }, 1000)
language()
connect()
