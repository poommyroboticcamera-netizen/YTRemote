import lib from '../vendor/library.js'

function lookup(d) {
  if (d.op === 'recommend') return {picks:lib.recommend(d.topic,d.round,d.current)}
  return {seq:d.seq,...lib.searchPage(d.q,Number(d.cursor||0))}
}

// A classic script fallback shares the exact same index and does not replace
// the page's message handler when Web Workers are unavailable.
if (typeof document === 'undefined') self.onmessage = ({data}) => postMessage(lookup(data))
else window.beamCatalogLookup = lookup
