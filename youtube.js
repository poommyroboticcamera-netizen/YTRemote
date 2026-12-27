'use strict'
const { duration, validID, urlFor } = require('./core')
const api = 'https://www.googleapis.com/youtube/v3/'
function catalog(key, request = fetch) {
  const cache = new Map()
  const pages = new Map()
  const pending = new Map()
  let nextAllowed = 0
  function remember(item) {
    if (cache.size >= 1200) cache.delete(cache.keys().next().value)
    cache.set(item.id, item)
    return item
  }
  const clean = (text) => String(text || '').slice(0, 300)
  async function get(path, params, auth) {
    const u = new URL(path)
    u.search = new URLSearchParams(params)
    const r = await request(u, {
      signal: AbortSignal.timeout(9000),
      redirect: 'error',
      headers: auth ? { 'X-Goog-Api-Key': key } : {},
    })
    if (!r.ok) {
      if (!auth) throw Error('unavailable')
      const body = await r.json().catch(() => ({}))
      const reason = body.error?.errors?.[0]?.reason || ''
      if (r.status === 429 || /quota|dailyLimit|ratelimit/i.test(reason)) throw Error('quota')
      throw Error([400, 401, 403].includes(r.status) ? 'apiKey' : 'unavailable')
    }
    return r.json()
  }
  const statusCache = new Map()
  let lastStatus = 0
  async function checkCards(items) {
    if (!key || !items.length) return items
    const ids = items
      .map((v) => v.id)
      .filter((id) => validID(id) && !(statusCache.get(id)?.until > Date.now()))
      .slice(0, 50)
    if (ids.length && Date.now() - lastStatus > 1400) {
      lastStatus = Date.now()
      try {
        const d = await get(
          api + 'videos',
          { part: 'status', id: ids.join(','), fields: 'items(id,status/embeddable)' },
          true,
        )
        const flags = new Map((d.items || []).map((v) => [v.id, v.status?.embeddable]))
        for (const id of ids) {
          if (statusCache.size >= 1200) statusCache.delete(statusCache.keys().next().value)
          statusCache.set(id, { until: Date.now() + 300000, external: flags.get(id) === false })
        }
      } catch {} // Status unavailable: preserve the original list and let the player decide.
    }
    return items.map((item) => {
      const status = statusCache.get(item.id)
      return status?.until > Date.now() && status.external ? { ...item, external: true } : item
    })
  }
  async function checkKey() {
    if (!key) throw Error('noKey')
    await get(api + 'videoCategories', { part: 'snippet', regionCode: 'TH', fields: 'items(id)' }, true)
  }
  async function info(id) {
    if (cache.has(id)) return cache.get(id)
    const d = await get('https://www.youtube.com/oembed', { url: urlFor(id), format: 'json' })
    return remember({ id, title: clean(d.title), channel: clean(d.author_name), duration: 0 })
  }
  // A channel's uploads are available separately from ranked search results.
  const channels = new Map()
  async function channelUploads(handle, pageToken) {
    let saved = channels.get(handle)
    if (!saved || saved.until <= Date.now()) {
      const list = await get(api + 'channels', { part: 'contentDetails', forHandle: handle }, true)
      const playlistId = list.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
      if (!playlistId) throw Error('channelMissing')
      saved = { playlistId, until: Date.now() + 300000 }
      if (channels.size >= 60) channels.delete(channels.keys().next().value)
      channels.set(handle, saved)
    }
    const params = {
      part: 'snippet,contentDetails,status',
      playlistId: saved.playlistId,
      maxResults: 50,
    }
    if (pageToken) params.pageToken = pageToken
    return get(api + 'playlistItems', params, true)
  }
  async function fetchPage(q, pageToken, order) {
    const handle = /^@[\p{L}\p{M}\p{N}._-]{1,100}$/u.test(q)
    const params = { part: 'snippet', type: 'video', maxResults: 50, q, order }
    if (pageToken) params.pageToken = pageToken
    const result = handle ? await channelUploads(q, pageToken) : await get(api + 'search', params, true)
    const hits = new Map()
    for (const v of result.items || []) {
      if (handle && v.status?.privacyStatus === 'private') continue
      const id = handle ? v.contentDetails?.videoId || v.snippet?.resourceId?.videoId : v.id?.videoId
      if (validID(id) && !hits.has(id)) hits.set(id, v.snippet || {})
    }
    const next = result.nextPageToken && result.nextPageToken !== pageToken ? result.nextPageToken : ''
    if (!hits.size) return { items: [], next }
    // Preserve search order and entries even when a status lookup is unavailable.
    const details = new Map()
    let warning = ''
    try {
      const videos = await get(
        api + 'videos',
        { part: 'snippet,contentDetails,status', id: [...hits.keys()].join(',') },
        true,
      )
      for (const v of videos.items || []) details.set(v.id, v)
    } catch {
      warning = 'partial'
    }
    const items = []
    for (const [id, hit] of hits) {
      const detail = details.get(id)
      const snippet = detail?.snippet || hit
      items.push(
        remember({
          id,
          title: clean(snippet.title),
          channel: clean(snippet.channelTitle),
          duration: duration(detail?.contentDetails?.duration),
          live: snippet.liveBroadcastContent === 'live',
          external: detail?.status?.embeddable === false || (!detail && !warning),
        }),
      )
    }
    return { items, next, warning }
  }
  async function searchPage(q, pageToken = '', order = 'relevance') {
    if (!key) throw Error('noKey')
    if (!['relevance', 'date'].includes(order)) throw Error('invalid')
    const id = JSON.stringify([q, pageToken, order])
    const hit = pages.get(id)
    if (hit && hit.until > Date.now()) {
      hit.data.items.forEach(remember)
      return hit.data
    }
    if (pending.has(id)) return pending.get(id)
    if (Date.now() < nextAllowed) throw Error('slow')
    nextAllowed = Date.now() + 850
    const work = fetchPage(q, pageToken, order)
    pending.set(id, work)
    try {
      const data = await work
      if (pages.size >= 40) pages.delete(pages.keys().next().value)
      pages.set(id, { data, until: Date.now() + 300000 })
      return data
    } finally {
      pending.delete(id)
    }
  }
  return {
    checkCards,
    searchPage,
    search: async (q) => (await searchPage(q)).items,
    info,
    cache,
    checkKey,
  }
}
module.exports = catalog
