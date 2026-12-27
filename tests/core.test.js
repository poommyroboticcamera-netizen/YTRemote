const { test } = require('node:test'),
  assert = require('node:assert/strict')
const { engine, duration, parseLink } = require('../core')
const catalog = require('../youtube')
const a = 'AAAAAAAAAAA',
  b = 'BBBBBBBBBBB',
  c = 'CCCCCCCCCCC'
test('valid links and timestamps', () => {
  for (const link of [
    a,
    'youtu.be/' + a,
    'www.youtube.com/shorts/' + a,
    'https://music.youtube.com/watch?v=' + a,
    'https://m.youtube.com/live/' + a,
    'https://www.youtube.com/embed/' + a,
  ])
    assert.equal(parseLink(link).id, a)
  assert.equal(parseLink('https://youtu.be/' + b + '?si=foo&t=1h2m3s').start, 3723)
  assert.equal(duration('PT1H2M3S'), 3723)
})
test('reject malformed, executable and foreign links', () => {
  for (const link of [
    null,
    2,
    {},
    '<script>',
    'https://evil.test/watch?v=' + b,
    'https://youtube.com@evil.test/watch?v=' + a,
    'javascript:alert(1)',
    'https://youtube.com.evil.test/watch?v=' + a,
    'https://youtu.be/short',
  ])
    assert.equal(parseLink(link), null)
})
test('queue order, removal, previous, next and automatic end', () => {
  const { s, dispatch: d, report } = engine()
  d({ op: 'load', link: a })
  d({ op: 'add', link: b })
  d({ op: 'add', link: c })
  d({ op: 'move', by: -1, uid: s.queue[1].uid })
  assert.equal(s.queue[0].id, c)
  d({ op: 'next' })
  assert.equal(s.now.id, c)
  d({ op: 'prev' })
  assert.equal(s.now.id, a)
  d({ op: 'remove', uid: s.queue[0].uid })
  const r = { id: a, phase: 'ended', rev: s.rev }
  assert.equal(report(r), 'load')
  assert.equal(s.now.id, b)
  assert.equal(report(r), undefined)
  report({ ...r, id: b, rev: s.rev })
  assert.equal(s.phase, 'ended')
})
test('repeat all / one, shuffle, seek, mute, pause and volume', () => {
  const { s, dispatch: d, report } = engine()
  d({ op: 'add', link: a })
  d({ op: 'play' })
  d({ op: 'add', link: b })
  d({ op: 'shuffle' })
  assert(s.shuffle)
  d({ op: 'repeat' })
  d({ op: 'next' })
  assert.equal(s.now.id, b)
  assert.equal(s.queue[0].id, a)
  d({ op: 'repeat' })
  report({ phase: 'ended', id: b, rev: s.rev })
  assert.equal(s.now.id, b)
  d({ op: 'volume', value: 30 })
  d({ op: 'mute' })
  d({ op: 'seek', value: 20 })
  d({ op: 'pause' })
  assert.deepEqual([s.volume, s.muted, s.position, s.playing], [30, true, 20, false])
})
test('invalid commands rejected', () => {
  const { dispatch: d } = engine()
  for (const cmd of [
    { op: 'volume', value: 101 },
    { op: 'volume', value: NaN },
    { op: '__proto__' },
    { op: 'load', link: 'http://invalid' },
    { op: 'remove', uid: 'invalid' },
    { op: 'seek', value: -1 },
  ])
    assert.throws(() => d(cmd))
})
test('mocked Data API v3 search, enrichment and key isolation', async () => {
  const service = catalog('TEST_ONLY', async (u, options) => {
    assert.equal(options.headers['X-Goog-Api-Key'], 'TEST_ONLY')
    assert(!u.href.includes('TEST_ONLY'))
    return {
      ok: true,
      json: () => ({
        items: u.pathname.endsWith('/search')
          ? [{ id: { videoId: a } }]
          : [
              {
                id: a,
                snippet: { title: 'ตัวอย่าง', channelTitle: 'Demo' },
                status: { embeddable: true },
                contentDetails: { duration: 'PT2M' },
              },
            ],
      }),
    }
  })
  const rows = await service.search('demo')
  assert.equal(rows[0].duration, 120)
  assert.equal((await service.info(a)).channel, 'Demo')
  assert(!JSON.stringify(rows).includes('TEST_ONLY'))
  await assert.rejects(catalog('').search('x'), /noKey/)
  await assert.rejects(
    catalog('test', async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { errors: [{ reason: 'quotaExceeded' }] } }),
    })).search('x'),
    /quota/,
  )
})
