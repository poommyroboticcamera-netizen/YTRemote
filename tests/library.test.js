const test = require('node:test')
const assert = require('node:assert/strict')
const lib = require('../library')
const { validID } = require('../core')
test('local index has unique valid entries and resolves Thai, English and punctuation', () => {
  const all = require('../songs.json')
  assert.equal(all.length, 55947)
  assert.equal(lib.size, all.length)
  for (const [id, title, artist, seconds] of all) {
    assert(validID(id) && title && artist && Number.isFinite(seconds))
  }
  assert.equal(lib.search(' ยอมถอย Three Man Down ')[0].id, 'ZVA_RJJTNOo')
  assert.equal(lib.search('SHAPE of you')[0].title, 'Shape of You')
  assert(lib.search('ทรีแมนดาวน์').some((v) => v.id === 'ZVA_RJJTNOo'))
  assert(lib.search('ThreeManDown').some((v) => v.id === 'ZVA_RJJTNOo'))
  assert(lib.search('Coldplay').length > 1)
  assert.equal(lib.search('...').length, 0)
})
test('unique recommendations, rotating lists, excludes the current ID and validates inputs', () => {
  for (const topic of ['mix', 'thai', 'world', 'dance', 'chill', 'soft', 'kpop', 'jpop']) {
    const first = lib.recommend(topic, 0)
    const other = lib.recommend(topic, 1)
    assert.equal(new Set(first.map((x) => x.id)).size, 14)
    assert.notDeepEqual(first, other)
    assert(!lib.recommend(topic, 0, first[0].id).some((x) => x.id === first[0].id))
  }
  assert.throws(() => lib.recommend('__proto__', 0))
  assert.throws(() => lib.recommend('thai', -1))
})
