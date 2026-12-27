const test = require('node:test')
const assert = require('node:assert/strict')
const makeCatalog = require('../youtube')
const library = require('../library')
test('every match can be reached across library pages without duplicate IDs', () => {
  const ids = new Set()
  let page,
    offset = 0
  do {
    page = library.searchPage('รัก', offset)
    assert(page.items.length <= 50)
    for (const row of page.items) {
      assert(!ids.has(row.id))
      ids.add(row.id)
    }
    offset = Number(page.next)
  } while (page.next)
  assert.equal(ids.size, page.total)
  assert(page.total > 50)
})
test('online search retains non-embeddable results and preserves nextPageToken and API order', async () => {
  const first = 'AAAAAAAAAAA',
    second = 'BBBBBBBBBBB'
  const api = makeCatalog('unit-key', async (url) => {
    if (url.pathname.endsWith('/search')) {
      assert.equal(url.searchParams.get('maxResults'), '50')
      assert(!url.searchParams.has('videoEmbeddable'))
      assert.equal(url.searchParams.get('q'), 'คลิปทดสอบ')
      return Response.json({
        items: [first, second].map((videoId) => ({ id: { videoId } })),
        nextPageToken: 'next-example',
      })
    }
    return Response.json({
      items: [second, first].map((id) => ({
        id,
        snippet: { title: id },
        status: { embeddable: id === second },
      })),
    })
  })
  const page = await api.searchPage('คลิปทดสอบ')
  assert.equal(page.next, 'next-example')
  assert.deepEqual(
    page.items.map((x) => x.id),
    [first, second],
  )
  assert(page.items[0].external)
  assert(!page.items[1].external)
  const next = makeCatalog('unit-key', async (url) => {
    assert.equal(url.searchParams.get('pageToken'), page.next)
    return Response.json({ items: [] })
  })
  assert.equal((await next.searchPage('คลิปทดสอบ', page.next)).next, '')
})
test('a Thai @handle reads uploads page by page and reuses channel info', async () => {
  const calls = []
  const api = makeCatalog('unit-key', async (url) => {
    calls.push(url.pathname.split('/').pop())
    if (url.pathname.endsWith('/channels')) {
      assert.equal(url.searchParams.get('forHandle'), '@ช่องตัวอย่าง')
      return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUtest' } } }] })
    }
    if (url.pathname.endsWith('/playlistItems')) {
      assert.equal(url.searchParams.get('playlistId'), 'UUtest')
      const second = url.searchParams.get('pageToken') === 'more'
      return Response.json({
        nextPageToken: second ? '' : 'more',
        items: [
          { contentDetails: { videoId: second ? 'BBBBBBBBBBB' : 'AAAAAAAAAAA' } },
          { contentDetails: { videoId: 'CCCCCCCCCCC' }, status: { privacyStatus: 'private' } },
        ],
      })
    }
    const id = url.searchParams.get('id')
    assert.equal(id.length, 11)
    return Response.json({ items: [{ id, snippet: { title: 'วิดีโอ' }, status: { embeddable: true } }] })
  })
  const first = await api.searchPage('@ช่องตัวอย่าง')
  assert.equal(first.items[0].id, 'AAAAAAAAAAA')
  await new Promise((resolve) => setTimeout(resolve, 900))
  const second = await api.searchPage('@ช่องตัวอย่าง', first.next)
  assert.equal(second.items[0].id, 'BBBBBBBBBBB')
  assert.deepEqual(calls, ['channels', 'playlistItems', 'videos', 'playlistItems', 'videos'])
})
test('latest and relevance do not reuse one another’s pages and ordinary queries are intact', async () => {
  const orders = []
  const api = makeCatalog('unit-key', async (url) => {
    orders.push(url.searchParams.get('order'))
    assert.equal(url.searchParams.get('q'), 'ข่าว #วันนี้ + Live')
    assert(!url.searchParams.has('videoCategoryId'))
    return Response.json({ items: [] })
  })
  await api.searchPage('ข่าว #วันนี้ + Live')
  await new Promise((resolve) => setTimeout(resolve, 900))
  await api.searchPage('ข่าว #วันนี้ + Live', '', 'date')
  await api.searchPage('ข่าว #วันนี้ + Live')
  assert.deepEqual(orders, ['relevance', 'date'])
  await assert.rejects(api.searchPage('abc', '', 'bad'), /invalid/)
})
