import {dualRemote} from './dual-remote.js'
import {catalogClient} from './catalog-client.js'
import {read,save,remember,recent,forget} from './recent.js'
import {direct} from './direct.js'
import {post,key as newKey} from './common.js'
import core from '../vendor/core.js'
'use strict'
const $ = (id) => document.getElementById(id),
  all = (sel) => document.querySelectorAll(sel)
const host = false
const android = !host && navigator.userAgent.includes('BeamAndroid/')
const inside = android && /BeamAndroid\/(?:1\.[5-9]|[2-9]\.)/.test(navigator.userAgent)
const qrAndroid = !host && !android && /Android/i.test(navigator.userAgent)
const words = {
  onMac: ['จอเล่น', 'Display'],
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
    'ถ้าต้องการผลในหน้า QR นี้ ให้เปิด “ตั้งค่าค้นหา YouTube” บนจอเล่น แล้วบันทึก API Key ครั้งเดียว',
    'To see results right here, save an API key in YouTube search settings on the display.',
  ],
  expired: [
    'การเชื่อมต่อจาก QR หมดอายุ ใส่รหัสจากจอเล่น เพื่อเปิดคำค้นต่อ',
    'QR handoff expired. Enter the display PIN to continue your search.',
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
  openOfficial: ['เปิด YouTube บนจอเล่น', 'Open YouTube on display'],
  official: [
    'เปิดในเบราว์เซอร์ที่จอเล่นแล้ว ใช้ปุ่มของ YouTube ควบคุมคลิปนี้',
    'Opened on the display. Use YouTube’s controls for this video.',
  ],
  outside: ['แท็บนี้ใช้รีโมต Beam ควบคุมไม่ได้', 'Use YouTube controls in the new tab.'],

  inside: ['ดูผลจากเว็บใน Beam', 'See web results in Beam'],
  inlineHint: [
    'พิมพ์แล้วกดค้นหา เลือกคลิปแล้วกด “เล่นบนจอ”',
    'Search, select a video, then tap Play on screen.',
  ],
  onlineHint: [
    'ค้นหา YouTube ใน Beam · แตะคลิปเพื่อเล่นบนจอ',
    'Search YouTube here · Tap a video to play on display',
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
  noKey: ['ตั้งค่าคีย์บนจอเล่น เพื่อดูผลออนไลน์ในรายการ', 'Set a key on the display for online results.'],
  apiKey: [
    'ตรวจ API Key และสิทธิ์ YouTube Data API v3 บนจอเล่น',
    'Check the API key and YouTube Data API v3 permissions on the display.',
  ],
  partial: [
    'ข้อมูลบางคลิปไม่ครบ ลองแตะเพื่อเล่นได้',
    'Some details could not be loaded. Tap to try playback.',
  ],
  noneYT: ['ไม่พบคลิปจาก YouTube สำหรับคำนี้', 'No YouTube matches for this search.'],
  tooLong: ['กรุณาใช้คำค้นไม่เกิน 500 ตัวอักษร', 'Use a search term of up to 500 characters.'],
  opened: ['เปิดค้นหา YouTube ใน Beam แล้ว', 'YouTube search is now enabled in Beam.'],
  ready: ['พร้อมฉายบนจอเล่น', 'Ready to play'],
  scanHint: [
    'เปิด Beam บนมือถือ หรือสแกน QR เพื่อใช้เว็บ',
    'Open Beam on Android or scan the QR code for the web remote.',
  ],
  now: ['กำลังเล่น', 'NOW PLAYING'],
  pair: ['จับคู่กับจอเล่น', 'Pair with display'],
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
    'ใช้กล้องมือถือสแกน QR ที่จอเล่น หรือกรอกรหัสในเว็บรีโมต',
    'Scan the QR code using your phone camera or enter the code on the web remote.',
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
  enter: ['กรอกรหัส 8 หลักที่แสดงบนจอเล่น', 'Enter the eight digits shown on the display.'],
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
  load: ['เล่นบนจอ', 'Play on screen'],
  up: ['เลื่อนขึ้น', 'Move up'],
  down: ['เลื่อนลง', 'Move down'],
  remove: ['ลบ', 'Remove'],
  idle: ['รอวิดีโอ', 'Waiting for a video'],
  playing: ['กำลังเล่น', 'Playing'],
  paused: ['พักอยู่', 'Paused'],
  loading: ['กำลังโหลด…', 'Loading…'],
  ended: ['เล่นจบแล้ว', 'Ended'],
  none: ['ไม่พบคลิปนี้ในคลัง Beam ลองใช้ชื่อคลิปสั้น ๆ หรือชื่อช่อง', 'No matches in Beam. Try a shorter title or a channel name.'],
  catalogError: ['โหลดคลังไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วแตะลองอีกครั้ง', 'Could not load the library. Check your connection and retry.'],
  onlineError: ['ค้นหา YouTube ไม่สำเร็จ ลองอีกครั้งหรือเลือกคลัง Beam', 'YouTube search failed. Retry or select Beam library.'],
  libraryOnly: ['เว็บนี้ยังไม่ได้เปิดค้นหา YouTube โดยตรง ถ้ามีลิงก์คลิป วางในช่องค้นหาเพื่อเล่นได้เลย', 'Direct YouTube search is not enabled here. You can paste a video link to play it.'],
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
  quota: ['ตรวจสอบสิทธิ์และโควตา API บนจอเล่น', 'Check API permissions and quota on the display.'],
  noHost: ['เปิดเว็บ Beam บนจอเดิม แล้วรอให้เชื่อมต่ออีกครั้ง', 'Open the player on your display to play video.'],
  blocked: [
    'แตะปุ่มเล่นที่จอหนึ่งครั้งเพื่อเริ่มวิดีโอและเสียง',
    'Press Play on the display once to allow playback.',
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
  revoked: ['การจับคู่หมดอายุหรือถูกยกเลิกแล้ว', 'Pairing expired or revoked'],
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
let lang = 0
try { lang = localStorage.lang === 'en' ? 1 : 0 } catch {}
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
let catalogFailed = false, youtubeEnabled = false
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
const invite=location.hash.slice(1).split('&',1)[0]
if(invite)history.replaceState(null,'',location.pathname)
$('back').hidden=android
$('apk').hidden=!qrAndroid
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
      !st?.player ||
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
    if (!sharedClip || !connected || !st?.player) return toast(t('busy'))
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
  duo?.language()
  document.documentElement.lang = lang ? 'en' : 'th'
  text('lang', lang ? 'ไทย' : 'EN')
  label($('lang'), 'language')
  $('recents').setAttribute('aria-label',lang?'Recent screens':'ประวัติจอ')
  text('kind', 'YouTube Remote · Web')
  text('apk',lang?'Optional Android app':'แอป Android (ทางเลือก)')
  text('back',lang?'Use as display':'เปิดเป็นจอเล่น')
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
  try { localStorage.lang = lang ? 'en' : 'th' } catch {}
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
          ? (link.active()?(lang?'Direct':'เชื่อมตรง'):t('online'))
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
  catalogFailed = false
  if (!picks.length) drawPicks()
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
  $('refresh').textContent=t(catalogFailed ? 'retrySearch' : 'refresh')
  icon($('refresh'),'rotate')
  if (!picks.length) $('picks').append(node('p', 'blank', t(catalogFailed ? 'catalogError' : 'loading')))
}
$('refresh').onclick = () => {
  round = (round + 1) % 10001
  requestPicks()
}
function drawResults() {
  const q = $('query').value.trim(),
    el = $('results')
  const online = source === 'youtube',
    link = source === 'link'
  const canQuery = !!q && q.length <= 500 && !link
  const configured = youtubeEnabled
  $('qrOptions').hidden = true
  text('shareHint', inside||configured?t('inlineHint'):(lang?'Search Beam or paste a YouTube link':'ค้นในคลัง Beam หรือวางลิงก์ YouTube'))
  text('submitSearch', t('search'))
  $('sources').hidden = !canQuery || !configured
  $('newest').hidden = false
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
  $('keyHint').hidden = inside || configured || busy || failed || !canQuery || !results || !!results.length
  text('keyHint', t('libraryOnly'))
  const count = results?.length || 0
  let caption = online || link ? 'YouTube' : t('scope')
  if (results && !link && !failed) caption += ' · ' + count + (online ? '' : ' / ' + resultTotal)
  text('scope', q ? caption : '')
  const more = $('moreResults')
  more.hidden = (!nextCursor && !failed) || !canQuery
  more.disabled = busy
  more.textContent = t(busy ? 'loading' : failed ? 'retrySearch' : 'more')
  if (busy && !appending)
    el.replaceChildren(node('p', 'blank', t(searchTimer && online ? 'waitingSearch' : 'loading')))
  else if (!count) {
    el.replaceChildren()
    if (!failed) {
      if (!warning)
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
function findSongs(submitted, online = submitted && youtubeEnabled, order = 'relevance') {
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
  source = online ? 'youtube' : 'local'
  busy = true
  const query = { q, seq, online, order }
  const run = () => {
    searchTimer = null
    if (seq !== query.seq || view !== 'library') {
      busy = false
      return
    }
    pendingQuery = fingerprint
    send('search', query)
    drawResults()
  }
  if (submitted) run()
  else {
    searchTimer = setTimeout(run, 180)
    drawResults()
  }
}
$('onlineSearch').onclick = () => findSongs(true, true)
$('newest').onclick = () => findSongs(true, true, 'date')
$('localSearch').onclick = () => findSongs(true, false)
$('moreResults').onclick = () => {
  if (busy) return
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
    !youtubeEnabled &&
    q.length <= 500 &&
    !/^(https?:\/\/|(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/)/i.test(q)
  ) {
    const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
    if (inside) {
      $('browseYT').href = url
      $('browseYT').click()
      return
    }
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
    if (id === 'vol' && Date.now() - volumeTime > (link.active()?75:220)) {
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
  $('query').placeholder = inside||youtubeEnabled?t('find'):(lang?'Beam or YouTube link':'ค้นใน Beam หรือวางลิงก์')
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

let session=null,pollTimer
const duo=$('duo')?dualRemote(()=>session,()=>lang,()=>later(0)):null
function showSearch(data) {
  if(data.seq!==seq)return
  results=appending?[...(results||[]),...data.items]:data.items
  nextCursor=data.next
  resultTotal=data.total??results.length
  failed=busy=appending=false
  pendingQuery='';warning=''
  drawResults()
}
function searchFailure(message,reason) {
  if(message.seq!==seq)return
  busy=appending=false
  failed=true;pendingQuery='';warning=reason
  drawResults()
}
const catalog=catalogClient(data=>{
  if(data.picks){
    catalogFailed=false;picks=data.picks;drawPicks()
  }else showSearch(data)
},message=>{
  if(message.op==='recommend'){
    catalogFailed=true;drawPicks()
  }else searchFailure(message,'catalogError')
})
async function onlineSearch(query) {
  const target=session
  const {q,order,cursor}=query
  try{
    const result=await post('search',{...target,q,order,cursor})
    if(target===session)showSearch({...result,seq:query.seq})
  }catch(e){
    if(target===session)searchFailure(query,e.message==='429'?'slow':'onlineError')
  }
}
function send(op,extra={}){
 if(op==='search' && extra.online)return onlineSearch(extra)
 if(op==='recommend'||op==='search'){
  catalog({op,...extra,current:st?.now?.id});return
 }
 if(!connected||!st?.player)return toast(t('offline'))
 let cmd={op,...extra}
 if(op==='load'||op==='add'){
  const link=core.parseLink(extra.link)
  if(!link)return toast(lang?'Invalid YouTube link':'ตรวจลิงก์ YouTube อีกครั้ง')
  const meta=[...picks,...(results||[])].find(v=>v.id===link.id)
  cmd={op,...link,title:meta?.title||'',channel:meta?.channel||''}
 }
 schedule(cmd)
}
let checking=false,chain=Promise.resolve(),generation=0,eqTimer,eqRev=-1,eqBusy=0,lastFast=0
const pending=new Map()
const link=direct(msg=>{
 if(!session||!connected||!msg?.state)return
 lastFast=Date.now()
 if(msg.ack&&pending.has(msg.ack)){
  clearTimeout(pending.get(msg.ack));pending.delete(msg.ack)
 }
 applyState(msg.state,true)
},()=>{statusLabel()})
function clearSession(){
 duo?.reset()
 generation++;clearTimeout(pollTimer);clearTimeout(eqTimer)
 for(const timer of pending.values())clearTimeout(timer)
 pending.clear();checking=false;chain=Promise.resolve();link.close()
 youtubeEnabled=false;resetSearch();lastFast=0;eqRev=-1;session=null;st=null;connected=false;finished=true
 $('remote').hidden=true;$('join').hidden=false;$('notice').hidden=true
 $('pinForm').hidden=false;$('code').value=''
 if($('tone').open)$('tone').close()
 statusLabel()
}
function showRooms(){
 text('roomTitle',lang?'Recent screens':'ประวัติจอ')
 text('roomClose',lang?'Close':'ปิด')
 text('newScreen',lang?'Pair a new screen':'จับคู่จอใหม่')
 const list=$('recentList'),items=recent()
 list.replaceChildren()
 text('roomInfo',items.length?(lang?'Open Beam on the display, then tap a screen to reconnect.':'เปิด Beam บนจอเดิม แล้วแตะชื่อจอเพื่อเชื่อมต่ออีกครั้ง'):(lang?'Paired screens will appear here.':'จอที่จับคู่สำเร็จจะแสดงที่นี่'))
 for(const item of items){
  const row=node('article',''),open=node('button','resumeRoom',item.name)
  const current=session?.id===item.id
  open.append(node('small','',current&&st?.player?(lang?'Connected':'กำลังเชื่อมอยู่'):new Date(item.at).toLocaleString(lang?'en':'th-TH',{dateStyle:'short',timeStyle:'short'})))
  open.onclick=()=>{$('rooms').close();resume(item)}
  const remove=node('button','',lang?'Forget':'ลืมจอ')
  remove.onclick=()=>{
   if(!confirm(lang?'Remove the saved key on this phone? Disconnect on the display before pairing again.':'ลบข้อมูลจับคู่จากโทรศัพท์นี้? หากจะจับคู่ใหม่ ให้กดยกเลิกการจับคู่ที่จอด้วย'))return
   forget(item.id);if(current)clearSession()
   showRooms()
  }
  row.append(open,remove);list.append(row)
 }
 if(!$('rooms').open)$('rooms').showModal()
}
$('recents').onclick=showRooms
$('roomClose').onclick=()=>$('rooms').close()
$('newScreen').onclick=()=>{$('rooms').close();clearSession();text('joinMsg','');$('code').focus()}
$('toneClose').onclick=()=>$('tone').close()
$('equalizer').onclick=()=>{drawTone();$('tone').showModal()}
const db=i=>{const v=Number($('eq'+i).value);text('db'+i,(v>0?'+':'')+v+' dB');$('eq'+i).style.setProperty('--pct',((v+6)/12*100)+'%')}
function drawTone(){
 const available=st?.eqSupported&&st?.player&&st?.now
 if(eqRev!==st?.rev||!available){eqRev=st?.rev;clearTimeout(eqTimer);eqBusy=0}
 text('eqTitle',lang?'Equalizer':'ปรับ EQ')
 text('toneClose',lang?'Close':'ปิด')
 text('flat',lang?'Reset to 0 dB':'คืนค่า 0 dB')
 let tip=lang?'EQ resets to 0 dB on each new video.':'เปลี่ยนคลิปแล้วทุกย่านจะกลับเป็น 0 dB'
 if(!st?.player)tip=lang?'Connect to the display first.':'เชื่อมต่อจอเล่นก่อน'
 else if(!st.eqSupported){
  if(st.eqMode==='desktop'){
   tip=lang?'On your computer click Enable EQ, choose the Beam player tab and share tab audio. Leave the EQ window open.':'บนคอมพิวเตอร์กด “เปิด EQ” เลือกแท็บ “Beam • จอเล่นวิดีโอ” แล้วเปิดแชร์เสียงแท็บ เปิดหน้าต่าง EQ ค้างไว้'
  }else{
   tip=lang?'Use a recent Chrome or Edge on Mac or Windows, or enable EQ in the Beam app on a compatible Android display.':'เปิดจอเล่นด้วย Chrome หรือ Edge รุ่นใหม่บน Mac หรือ Windows แล้วกด “เปิด EQ” หรือใช้โหมดจอเล่นในแอป Beam บน Android ที่รองรับ'
  }
 }else if(!available)tip=lang?'Play a video first.':'เลือกคลิปเพื่อเริ่มเล่นก่อน'
 text('toneHint',tip)
 $('bands').hidden=!available
 $('equalizer').classList.toggle('active',!!available&&st.eq?.some(n=>n!==0))
 if(available&&Date.now()>eqBusy){
  for(let i=0;i<3;i++){
   text('band'+i,(lang?['Bass','Mid','Treble']:['เบส','เสียงกลาง','เสียงแหลม'])[i])
   $('eq'+i).value=st.eq?.[i]||0;db(i)
  }
 }
}
function adjust(delay){
 const rev=st?.rev
 if(!st?.eqSupported||!st?.now)return
 clearTimeout(eqTimer)
 const levels=[0,1,2].map(i=>Number($('eq'+i).value))
 eqBusy=Date.now()+(link.active()?300:1200)
 eqTimer=setTimeout(()=>{if(st?.rev===rev)send('eq',{levels,rev})},delay)
}
for(let i=0;i<3;i++){
 $('eq'+i).oninput=()=>{db(i);adjust(link.active()?40:160)}
 $('eq'+i).onchange=()=>adjust(0)
}
$('flat').onclick=()=>{for(let i=0;i<3;i++){$('eq'+i).value=0;db(i)}adjust(0)}
function applyState(state,live){
 st={queue:[],phase:'idle',volume:75,position:0,duration:0,repeat:'off',...state,player:live,search:youtubeEnabled,canOpen:false}
 draw();drawTone()
}
function later(delay){
 clearTimeout(pollTimer);pollTimer=setTimeout(()=>schedule(),delay)
}
function failure(e,target){
 if(session!==target)return
 if(e.message==='403'){
  forget(target.id);clearSession();text('joinMsg',t('revoked'));return
 }
 if(e.message==='409'){toast(t('offline'));later(150);return}
 if(!link.active()){
  finished=true;statusLabel()
  if($('remote').hidden)text('joinMsg',lang?'Reconnecting… Check your network.':'กำลังเชื่อมต่ออีกครั้ง ตรวจอินเทอร์เน็ตได้เลย')
 }
 later(1000)
}
function relayCommand(command,nonce,target){
 chain=chain.then(async()=>{
  if(session!==target)return
  try{
   await post('remote',{...target,nonce,command})
   if(session===target){if(command.op==='add')toast(lang?'Added to queue':'เพิ่มในคิวแล้ว');later(160)}
  }catch(e){if(session===target){failure(e,target);toast(lang?'Command failed':'ส่งคำสั่งไม่ได้ ลองอีกครั้ง')}}
 })
}
async function schedule(command){
 const target=session
 if(!target)return
 if(command){
  const nonce=newKey()
  if(link.send({nonce,command})){
   const sent=Date.now()
   pending.set(nonce,setTimeout(()=>{pending.delete(nonce);link.close();if(Date.now()-sent<3500)relayCommand(command,nonce,target);else later(0)},850))
  }else relayCommand(command,nonce,target)
  return
 }
 if(checking)return
 checking=true;clearTimeout(pollTimer)
 const stamp=Date.now()
 try{
  const result=await post('remote',target)
  if(session!==target)return
  if(result.waiting){later(680);return}
  if(result.group?.role==='follower'){
   const lead=recent().find(v=>v.id===result.group.peer)
   if(lead){resume(lead);return}
  }
  duo?.update(result.group)
  youtubeEnabled=result.search===true
  const first=$('remote').hidden
  connected=true;finished=false
  if(first){
   remember(target,result.label)
   $('join').hidden=true;$('remote').hidden=false
   if(sharedClip){$('fromYoutube').hidden=false;$('sharedArt').src=thumb(sharedClip)}
   page(view);requestPicks()
  }
  if(!link.active()||!result.live||lastFast<stamp-4500)applyState(result.state,result.live)
  if(!result.live){
   link.close();later(1500)
   if(first)toast(lang?'Open Beam on the saved display. Reconnecting automatically.':'เปิด Beam บนจอเดิม แล้วรีโมตจะเชื่อมต่ออัตโนมัติ')
   return
  }
  if(result.state?.answer)link.finish(result.state.answer).catch(()=>{})
  if(!link.active())link.offer(newKey()).then(offer=>{
   if(offer&&target===session)relayCommand({op:'offer',...offer},newKey(),target)
  }).catch(()=>{})
  later(document.hidden?5000:link.active()?3200:550)
 }catch(e){failure(e,target)}
 finally{if(session===target)checking=false}
}
function resume(room){
 clearSession()
 session={id:room.id,key:room.key}
 $('pinForm').hidden=true;text('joinMsg',t('busy'))
 schedule()
}
async function pair(params){
 clearSession();const request=generation
 $('pinForm').hidden=true;text('joinMsg',t('busy'))
 const key=newKey()
 try{
  const r=await post('join',{key,...params})
  if(generation!==request)return
  session={id:r.id,key}
  if(r.waiting)text('joinMsg',(lang?'Confirm on the display · ':'ยืนยันที่จอเล่นเมื่อรหัสตรงกัน · ')+r.check)
  else save('beamRoom',session)
  schedule()
 }catch(e){
  if(generation!==request)return
  clearSession()
  text('joinMsg',e.message==='429'?(lang?'Try again in one minute':'ลองอีกครั้งใน 1 นาที'):(lang?'Check the code or disconnect the previous phone.':'ตรวจรหัส หรือยกเลิกการจับคู่เครื่องเก่าบนจอเล่นก่อน'))
 }
}
$('pinForm').onsubmit=e=>{e.preventDefault();pair({code:$('code').value})}
window.addEventListener('online',()=>later(0))
window.addEventListener('pageshow',()=>{if(session&&!checking)later(0)})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session)later(0)})
language()
$('join').hidden=false
const previous=read('beamRoom')
if(/^[a-f0-9]{32}\.[a-f0-9]{32}$/.test(invite)){
 const [id,token]=invite.split('.')
 const saved=[previous,...recent()].find(item=>item?.id===id)
 if(saved)resume(saved);else pair({id,invite:token})
}else if(invite==='history'){finished=true;statusLabel();showRooms()}
else if(invite==='code'){finished=true;statusLabel();$('code').focus()}
else if(previous)resume(previous)
else{finished=true;statusLabel();if(recent().length)showRooms()}
