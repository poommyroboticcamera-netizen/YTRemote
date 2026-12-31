import test from 'node:test'
import assert from 'node:assert/strict'
import {catalogClient} from '../src/catalog-client.js'
import lib from '../vendor/library.js'
import {database} from '../scripts/sqlite.mjs'
import {relay} from '../src/relay.mjs'

const tick=()=>new Promise(resolve=>setImmediate(resolve))

test('Thai prefixes and common title suffixes keep relevant results, including later pages',()=>{
 const normal=lib.search('บอดี้สแลม')
 assert.ok(normal.length)
 assert.deepEqual(lib.search('เพลงบอดี้สแลม official MV'),normal)
 const first=lib.searchPage('คลิปมายคราฟ')
 assert.ok(first.next)
 const second=lib.searchPage('คลิปมายคราฟ',Number(first.next))
 assert.ok(second.items.length)
 assert.equal(new Set([...first.items,...second.items].map(r=>r.id)).size,first.items.length+second.items.length)
})

test('a denied worker switches to the same catalog and only returns the latest pending query',async t=>{
 const results=[]
 t.mock.method(globalThis,'setTimeout',()=>0)
 const old=globalThis.Worker
 globalThis.Worker=class { constructor(){throw Error('not supported')} }
 try{
  const run=catalogClient(result=>results.push(result),assert.fail,async()=>msg=>msg)
  run({op:'recommend'})
  run({op:'search',seq:1})
  run({op:'search',seq:2})
  await tick()
  assert.deepEqual(results,[{op:'recommend'},{op:'search',seq:2}])
 }finally{globalThis.Worker=old}
})
test('failed index load is retryable and does not leave search busy',async()=>{
 const old=globalThis.Worker
 let worker,attempts=0
 globalThis.Worker=class {constructor(){worker=this} postMessage(){} terminate(){}}
 try{
  const results=[],errors=[]
  const run=catalogClient(data=>results.push(data),m=>errors.push(m.seq),async()=>{
   if(!attempts++)throw Error('offline')
   return msg=>msg.seq
  })
  run({op:'search',seq:1})
  worker.onerror()
  await tick()
  assert.deepEqual(errors,[1])
  run({op:'search',seq:2})
  worker.onmessageerror()
  await tick()
  assert.deepEqual(results,[2])
 }finally{globalThis.Worker=old}
})
test('online metadata is opt-in, paired, paginated and keeps credentials server-side',async t=>{
 const db=database(),origin='https://example.test'
 const owner='a'.repeat(32),guest='b'.repeat(32)
 const call=(path,data,key)=>relay(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)}),db,path,key)
 const {id,invite}=await (await call('new',{key:owner})).json()
 await call('join',{id,invite,key:guest})
 const req={id,key:guest,q:'คลิปตัวอย่าง',order:'date',cursor:'page2'}
 assert.equal((await (await call('remote',req)).json()).search,false)
 assert.equal((await call('search',req)).status,503)
 assert.equal((await call('search',{...req,key:owner},'fixture')).status,403)
 assert.equal((await call('search',{...req,q:''},'fixture')).status,400)
 const stub=t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url.hostname,'www.googleapis.com')
  assert.equal(url.searchParams.get('q'),req.q)
  assert.equal(url.searchParams.get('pageToken'),'page2')
  assert.equal(url.searchParams.get('order'),'date')
  assert.equal(url.href.includes('fixture'),false)
  assert.equal(opts.headers['X-Goog-Api-Key'],'fixture')
  return Response.json({items:[{id:{videoId:'abcdefghijk'},snippet:{title:'A &amp; B'}},{id:{videoId:'bad'}}],nextPageToken:'page3'})
 })
 const res=await call('search',req,'fixture')
 assert.deepEqual(await res.json(),{items:[{id:'abcdefghijk',title:'A & B',channel:'',live:false}],next:'page3'})
 assert.equal(stub.mock.callCount(),1)
})
