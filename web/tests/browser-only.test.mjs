import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {read,save,recent} from '../src/recent.js'
test('blocked local storage still allows an in-memory pairing',()=>{
 const blocked={getItem(){throw new Error('disabled')},setItem(){throw new Error('disabled')}}
 assert.equal(read('beamRoom',blocked),null)
 assert.equal(save('beamRoom',{id:'test'},blocked),false)
 assert.deepEqual(recent(blocked),[])
})
test('queue controls run on browsers without crypto.randomUUID',()=>{
 const context={module:{},crypto:{getRandomValues:bytes=>crypto.getRandomValues(bytes)}}
 vm.runInNewContext(readFileSync('vendor/core.js','utf8'),context)
 const model=context.module.exports.engine()
 model.dispatch({op:'add',link:'0123456789a'})
 const uid=model.s.queue[0].uid
 assert.match(uid,/^[a-f0-9-]{36}$/)
 model.dispatch({op:'pick',uid})
 assert.equal(model.s.now.id,'0123456789a')
})
test('explicit pairing actions take priority over a remembered display',()=>{
 const src=readFileSync('src/phone.js','utf8')
 const startup=src.slice(src.lastIndexOf("const previous=read('beamRoom')"))
 const previous={id:'a'.repeat(32),key:'b'.repeat(32)}
 for(const [invite,want] of [['code','focus'],['history','history'],['','resume'],['c'.repeat(32)+'.'+'d'.repeat(32),'pair']]){
  const calls=[]
  vm.runInNewContext(startup,{
   invite,read:()=>previous,recent:()=>[previous],statusLabel(){},
   showRooms:()=>calls.push('history'),pair:()=>calls.push('pair'),
   resume:()=>calls.push('resume'),$:id=>({focus:()=>{assert.equal(id,'code');calls.push('focus')}})
  })
  assert.deepEqual(calls,[want])
 }
})
