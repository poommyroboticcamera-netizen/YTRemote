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
