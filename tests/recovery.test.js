const { test } = require('node:test')
const assert = require('node:assert/strict')
const { engine } = require('../core')
const makeCatalog = require('../youtube')
const a = 'AAAAAAAAAAA',
  b = 'BBBBBBBBBBB',
  c = 'CCCCCCCCCCC'
function session(error = 150, repeat = 'off', queued = true) {
  const e = engine()
  e.dispatch({ op: 'load', link: a })
  if (queued) e.dispatch({ op: 'add', link: b })
  e.s.repeat = repeat
  e.report({ phase: 'error', rev: e.s.rev, id: a, error })
  return e
}
for (const code of [101, 150]) {
  test('blocked ' + code + ' skips once and never recycles the unplayable item', () => {
    for (const mode of ['off', 'one', 'all']) {
      const e = session(code, mode)
      const rev = e.s.rev
      assert.equal(e.skipRestricted(rev), 'load')
      assert.equal(e.s.now.id, b)
      assert.equal(e.s.history.length, 0)
      assert.equal(e.s.queue.length, 0)
      assert.equal(e.skipRestricted(rev), undefined)
      assert.equal(e.report({ phase: 'error', error: 150, id: a, rev }), undefined)
      assert.equal(e.s.phase, 'loading')
    }
  })
}
test('explicit open uses the currently failed ID only and stops the countdown', () => {
  const e = session(),
    rev = e.s.rev
  assert.throws(() => e.holdRestricted(0))
  assert.equal(e.holdRestricted(rev), 'https://www.youtube.com/watch?v=' + a)
  assert.equal(e.skipRestricted(rev), undefined)
  assert.equal(e.s.now.id, a)
  e.dispatch({ op: 'next' })
  assert.equal(e.s.now.id, b)
  assert.equal(e.s.skipHeld, false)
  assert.throws(() => e.holdRestricted(rev))
})
test('other errors, a manual change, and an empty queue do not cause an automatic advance', () => {
  for (const code of [-1, 100, 153, 5]) {
    const e = session(code)
    assert.throws(() => e.holdRestricted(e.s.rev))
    assert.equal(e.skipRestricted(e.s.rev), undefined)
    assert.equal(e.s.now.id, a)
  }
  const e = session(150, 'all', false)
  const rev = e.s.rev
  assert.equal(e.skipRestricted(rev), undefined)
  e.dispatch({ op: 'add', link: b })
  e.dispatch({ op: 'load', link: c })
  assert.equal(e.skipRestricted(rev), undefined)
  assert.equal(e.s.now.id, c)
  assert.equal(e.s.queue[0].id, b)
})
test('preflight marks only explicit embedding denials and caches public status', async () => {
  let calls = 0
  const catalog = makeCatalog('fake', async (url) => {
    calls++
    assert.equal(url.searchParams.get('part'), 'status')
    assert.equal(url.searchParams.get('id'), a + ',' + b + ',' + c)
    return Response.json({
      items: [
        { id: a, status: { embeddable: false } },
        { id: b, status: { embeddable: true } },
      ],
    })
  })
  const items = [{ id: a }, { id: b }, { id: c }]
  const flags = await catalog.checkCards(items)
  assert.deepEqual(flags, [{ id: a, external: true }, { id: b }, { id: c }])
  assert.equal(items[0].external, undefined)
  assert.deepEqual(await catalog.checkCards(items), flags)
  assert.equal(calls, 1)
  assert.deepEqual(await makeCatalog('').checkCards(items), items)
  assert.deepEqual(
    await makeCatalog('offline', async () => {
      throw Error('offline')
    }).checkCards(items),
    items,
  )
})
test('a stale Skip now after a timeout never skips two videos', () => {
  const e = session()
  const rev = e.s.rev
  e.dispatch({ op: 'add', link: c })
  e.skipRestricted(rev)
  e.dispatch({ op: 'next', rev })
  assert.equal(e.s.now.id, b)
  assert.equal(e.s.queue[0].id, c)
})
test('ten second skip scheduler cancels on hold and never fires after disconnect', () => {
  const fs = require('node:fs'),
    vm = require('node:vm')
  const source = fs.readFileSync(require('node:path').join(__dirname, '../server.js'), 'utf8')
  const part = source.slice(source.indexOf('let skipTimer'), source.indexOf('const token ='))
  for (const reason of ['hold', 'disconnect', 'timeout']) {
    const e = session()
    const timers = new Map()
    const ctx = {
      ...e,
      player: true,
      setTimeout(fn, ms) {
        timers.set(fn, ms)
        return fn
      },
      clearTimeout(fn) {
        timers.delete(fn)
      },
      broadcast() {},
    }
    vm.runInNewContext(part, ctx)
    ctx.scheduleSkip()
    ctx.scheduleSkip()
    assert.equal(timers.size, 1)
    const [[fn, ms]] = [...timers]
    assert.equal(ms, 10000)
    if (reason === 'timeout') {
      fn()
      assert.equal(e.s.now.id, b)
      continue
    }
    if (reason === 'hold') e.holdRestricted(e.s.rev)
    else ctx.player = null
    ctx.scheduleSkip()
    assert.equal(timers.size, 0)
    assert.equal(e.s.now.id, a)
  }
})
