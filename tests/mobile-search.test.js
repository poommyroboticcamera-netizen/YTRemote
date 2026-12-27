'use strict'
// Test only the search handlers with a simulated form, clock and socket, without starting Beam.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const src = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8')
function section(start, end) {
  const a = src.indexOf(start)
  const b = src.indexOf(end, a + 1)
  assert(a >= 0 && b > a)
  return src.slice(a, b)
}
function form(key = false, ua = 'Android BeamAndroid/1.7') {
  const elements = new Map()
  const calls = []
  const actions = []
  const clock = new Map()
  function $(id) {
    if (!elements.has(id))
      elements.set(id, {
        value: '',
        classList: { toggle() {} },
        setAttribute() {},
        removeAttribute(k) {
          delete this[k]
        },
        replaceChildren() {},
        append() {},
        focus() {},
        blur() {},
        click() {
          actions.push(this.href)
        },
      })
    return elements.get(id)
  }
  const state = {
    host: false,
    navigator: { userAgent: ua },
    location: { host: '192.168.1.42:43880', origin: 'http://192.168.1.42:43880' },
    window: {},
    st: { search: key },
    socket: { readyState: 1 },
    connected: true,
    view: 'discover',
    results: null,
    busy: false,
    $,
    text(id, value) {
      $(id).textContent = value
    },
    t: (k) => k,
    node: () => ({}),
    setTimeout(f, delay) {
      clock.set(f, delay)
      return f
    },
    clearTimeout(f) {
      clock.delete(f)
    },
    discardShare() {},
    page(k) {
      state.view = k
    },
    send(op, args) {
      calls.push({ op, ...args })
    },
  }
  vm.runInNewContext(
    [
      section('const android =', 'const words ='),
      section('let picks =', 'const fragment ='),
      section('if (inside)\n  window.beamPick', 'function discardShare'),
      section('function appLink(', "all('[data-op]').forEach"),
    ].join('\n'),
    state,
  )
  const grant = (code) => vm.runInNewContext("ticket='" + code + "';ticketAt=Date.now()", state)
  return {
    grant,
    state,
    $,
    calls,
    actions,
    clock,
    submit: () => $('find').onsubmit({ preventDefault() {} }),
  }
}
test('Android 1.7 submits one intact YouTube query to the in-app browser without an API key', () => {
  const { $, submit, calls, actions } = form()
  const input = 'ไลฟ์ ข่าววันนี้ A+B & C #กีฬา'
  $('query').value = input
  $('query').oninput({ isComposing: false })
  submit()
  assert.equal(calls.length, 0)
  assert.equal(actions.length, 1)
  const url = new URL(actions[0])
  assert.equal(url.origin, 'https://www.youtube.com')
  assert.equal(url.pathname, '/results')
  assert.equal(url.searchParams.get('search_query'), input)
  const activity = fs.readFileSync(path.join(__dirname, '../android/BeamActivity.java'), 'utf8')
  assert.match(activity, /https:\/\/m\.youtube\.com\/results/)
  assert.doesNotMatch(
    activity.slice(activity.indexOf('private void youtube(Uri uri)')),
    /startActivity\(|Intent\.ACTION_(VIEW|SEARCH)|addJavascriptInterface\(/,
  )
  assert.match(activity, /startActivity\(tab\)/)
  assert.match(activity, /customaction.MENU_ITEM_TITLE/)
  assert.doesNotMatch(activity, /addJavascriptInterface|CookieManager/)
})
test('live results use only the final Thai query after the delay and ignore incomplete IME input', () => {
  const { $, clock, calls, actions } = form(true)
  for (const value of ['ข่าว', 'ข่าวเย็น']) {
    $('query').value = value
    $('query').oninput({ isComposing: false })
  }
  $('query').oncompositionstart()
  assert.equal(clock.size, 0)
  $('query').value = 'ข่าวเย็นวันนี้'
  $('query').oncompositionend()
  assert.equal(clock.size, 1)
  const [[run, ms]] = [...clock]
  assert.equal(ms, 1100)
  run()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].q, 'ข่าวเย็นวันนี้')
  assert(calls[0].online)
  assert.equal(actions.length, 0)
})
test('pressing Search skips the delay and Latest switches order inside Beam', () => {
  const { $, submit, clock, calls, actions } = form(true)
  $('query').value = 'football'
  $('query').oninput({ isComposing: false })
  submit()
  assert.equal(clock.size, 0)
  assert.equal(calls[0].order, 'relevance')
  $('newest').onclick()
  assert.equal(calls[1].order, 'date')
  assert.equal(actions.length, 0)
})
test('explicit in-app selection permits only play and queue for valid IDs on a connected remote', () => {
  const { state, calls } = form()
  const pick = state.window.beamPick
  assert(!pick('x', 'load'))
  assert(!pick('AAAAAAAAAAA', 'shutdown'))
  assert(pick('AAAAAAAAAAA', 'load'))
  assert.equal(state.view, 'controls')
  assert(pick('BBBBBBBBBBB', 'add'))
  assert.equal(state.view, 'line')
  state.connected = false
  assert(!pick('CCCCCCCCCCC', 'load'))
  assert.deepEqual(calls, [
    { op: 'load', link: 'AAAAAAAAAAA' },
    { op: 'add', link: 'BBBBBBBBBBB' },
  ])
})
test('QR Chrome goes to the app and keeps the original Thai query, port and explicit package', () => {
  const { $, grant, submit, actions, calls } = form(false, 'Android Chrome')
  const ticket = 'f'.repeat(48)
  const q = 'ข่าวกีฬา & Live + #Intent;action=xxx;end'
  grant(ticket)
  $('query').value = q
  $('query').oninput({ isComposing: false })
  assert(!$('openBeam').hidden)
  assert(!$('searchWeb').hidden)
  const direct = new URL($('searchWeb').href)
  assert.equal(direct.searchParams.get('search_query'), q)
  assert(!direct.href.includes(ticket))
  submit()
  assert.equal(calls.length, 0)
  const url = new URL(actions[0])
  assert.equal(url.protocol, 'intent:')
  assert.equal(url.host, 'connect')
  assert.equal(url.pathname, '/open')
  assert.equal(url.searchParams.get('mac'), '192.168.1.42:43880')
  assert.equal(url.searchParams.get('q'), q)
  assert.equal(url.searchParams.get('ticket'), ticket)
  assert.match(url.hash, /^#Intent;scheme=beamremote;package=local.beam.remote;/)
  assert(!url.hash.includes(ticket))
  assert(!url.hash.includes(';action='))
  assert(!url.href.includes('pair='))
  const fallback = decodeURIComponent(url.hash.split('S.browser_fallback_url=')[1].split(';')[0])
  assert.equal(new URL(fallback).origin, 'http://192.168.1.42:43880')
  assert.equal(new URLSearchParams(new URL(fallback).hash.slice(1)).get('noapp'), q)
})
test('QR with API key requests YouTube in the page without opening another app', () => {
  const { $, submit, calls, actions } = form(true, 'Android Chrome')
  $('query').value = 'วิดีโอ'
  submit()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].online, true)
  assert.equal(actions.length, 0)
  assert($('qrOptions').hidden)
})
test('iPhone web QR shows a real YouTube query rather than submitting a local-only search', () => {
  const { $, submit, calls, actions } = form(false, 'iPhone Safari')
  $('query').value = 'ข่าวฝนตก'
  submit()
  assert.equal(calls.length, 0)
  assert.equal(new URL(actions[0]).searchParams.get('search_query'), 'ข่าวฝนตก')
})
test('transfer is bound to both IPs, expires, is single-use and can be revoked', () => {
  let t = 1000000
  const grants = require('../handoff')(() => t)
  const ws = { ip: '192.168.1.22', address: '192.168.1.42' }
  const issue = () => grants.issue({ id: 'browser' }, ws)
  const first = issue()
  assert.match(first, /^[a-f0-9]{48}$/)
  assert(!grants.accept(first, { ...ws, ip: '192.168.1.24' }))
  assert(!grants.accept(first, { ...ws, address: '192.168.1.51' }))
  assert(grants.accept(first, ws))
  assert(!grants.accept(first, ws))
  const second = issue()
  t += 120001
  assert(!grants.accept(second, ws))
  const third = issue()
  grants.reset()
  assert(!grants.accept(third, ws))
  assert(!grants.accept(null, ws))
})
