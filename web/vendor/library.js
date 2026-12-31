'use strict'
// Compact CC0 metadata. No audio, video, lyrics or thumbnail files are stored.
const { validID } = require('./core')
const topics = ['mix', 'thai', 'chill', 'dance', 'world', 'soft', 'kpop', 'jpop']
const normalize = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/เเ/g, 'แ')
    .replace(/[่-๋]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
const compact = (s) => s.replace(/ /g, '')
const aliases = [
  ['Three Man Down', 'ทรีแมนดาวน์'],
  ['Bodyslam', 'บอดี้สแลม'],
  ['Jeff Satur', 'เจฟซาเตอร์'],
  ['Labanoon', 'ลาบานูน'],
  ['Big Ass', 'บิ๊กแอส'],
  ['Tilly Birds', 'ทิลลี่เบิร์ดส์', 'ทิลลี่เบิร์ด'],
  ['Coldplay', 'โคลด์เพลย์'],
  ['Blackpink', 'แบล็กพิงก์', 'แบล็คพิ้งค์'],
  ['The Toys', 'เดอะทอยส์'],
  ['Ed Sheeran', 'เอ็ดชีแรน'],
  ['Palmy', 'ปาล์มมี่'],
  ['Cocktail', 'ค็อกเทล'],
  ['Lomosonic', 'โลโมโซนิก'],
  ['Minecraft', 'มายคราฟ', 'มายน์คราฟต์'],
  ['Roblox', 'โรบล็อกซ์', 'โรบอก'],
].map((group) => group.map((value) => compact(normalize(value))))
const tracks = []
const byId = new Map()
const pools = new Map(topics.map((t) => [t, []]))
for (const [id, title, artist, duration, topic, uploader] of require('./songs.json')) {
  if (!validID(id) || (!pools.has(topic) && topic !== 'video') || byId.has(id)) continue
  const name = normalize(title)
  const who = normalize(artist)
  const video = { id, title, channel: uploader || artist, artist, duration }
  const index = { name, who, terms: name + ' ' + who + ' ' + normalize(uploader), topic, video }
  index.fold = compact(index.terms)
  for (const group of aliases) {
    if (group.some((term) => index.fold.includes(term))) index.fold += ' ' + group.join(' ')
  }
  tracks.push(index)
  byId.set(id, index)
  if (
    topic !== 'video' &&
    !/nursery|cocomelon|kids songs|baby shark|babybus|little baby bum|children.s songs|pinkfong|kids tv|sing.along|พากย์ไทย|รวมเพลง/i.test(
      index.terms,
    )
  ) {
    pools.get(topic).push(index)
  }
}
function searchPage(input, offset = 0) {
  const q = normalize(input)
  if (!q) return { items: [], next: '', total: 0 }
  const dense = compact(q)
  const tokens = q.split(' ')
  // Rank exact titles first. Also accept common Thai search prefixes and
  // decoration such as “เพลงบอดี้สแลม official MV” when not part of the title.
  const simple = q.replace(/^(?:เพลง|คลิป|วิดีโอ)\s*(?=.{3})/u, '')
    .replace(/(?:\s+(?:official|music video|mv|lyrics?|audio))+$/u, '').trim()
  const extra = simple !== q && simple.length >= 3 ? simple.split(' ') : null
  const matches = []
  for (const row of tracks) {
    if (!row.fold.includes(dense) && !tokens.every((token) => row.fold.includes(token))) {
      if (extra && extra.every(token => row.fold.includes(token))) matches.push({rank:7,video:row.video})
      continue
    }
    const { name, who } = row
    let rank =
      name === q
        ? 0
        : who === q
          ? 1
          : name.startsWith(q)
            ? 2
            : who.startsWith(q)
              ? 3
              : name.includes(q)
                ? 4
                : 5
    if (rank === 5 && !row.terms.includes(q)) rank = 6
    matches.push({ rank, video: row.video })
  }
  matches.sort((a, b) => a.rank - b.rank)
  const items = matches.slice(offset, offset + 50).map((m) => m.video)
  const end = offset + items.length
  return { items, total: matches.length, next: end < matches.length ? String(end) : '' }
}
const search = (input) => searchPage(input).items
function recommend(topic, round, current) {
  if (!pools.has(topic) || !Number.isInteger(round) || round < 0 || round > 10000) throw Error('invalid')
  const now = byId.get(current)
  const cycle =
    topic === 'mix'
      ? [
          'thai',
          pools.has(now?.topic) ? now.topic : 'world',
          'thai',
          'chill',
          'kpop',
          'dance',
          'thai',
          'soft',
          'world',
          'jpop',
        ]
      : [topic]
  const seen = new Set([current]),
    artists = new Set(),
    picked = []
  const step = topic === 'mix' ? 4 : 14
  const cursor = new Map()
  for (let i = 0; i < 180 && picked.length < 14; i++) {
    const g = cycle[i % cycle.length]
    const list = pools.get(g)
    const at = cursor.get(g) ?? (round * step) % list.length
    cursor.set(g, at + 1)
    const song = list[at % list.length]
    if (!song || seen.has(song.video.id) || (i < 100 && artists.has(song.who))) continue
    seen.add(song.video.id)
    artists.add(song.who)
    picked.push(song.video)
  }
  return picked
}
module.exports = {
  searchPage,
  search,
  recommend,
  size: tracks.length,
  info: (id) => byId.get(id)?.video,
}
