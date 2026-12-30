import lib from '../vendor/library.js'
self.onmessage=({data:d})=>{
 if(d.op==='recommend')postMessage({picks:lib.recommend(d.topic,d.round,d.current)})
 else postMessage({seq:d.seq,...lib.searchPage(d.q,Number(d.cursor||0))})
}
