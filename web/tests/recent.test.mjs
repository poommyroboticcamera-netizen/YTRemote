import test from 'node:test'
import assert from 'node:assert/strict'
import {remember,read,save,recent,forget} from '../src/recent.js'
test('history survives closing the remote, limits entries, never stores QR invites',()=>{
 const store={setItem(k,v){this[k]=v},getItem(k){return this[k]},removeItem(k){delete this[k]}}
 const entries=Array.from({length:10},(_,i)=>({id:String(i).repeat(32),key:'a'.repeat(32)}))
 for(const item of entries)remember({...item,invite:'never-save'},'test',store)
 assert.deepEqual(read('beamRoom',store),entries[9])
 assert.equal(recent(store).length,8)
 assert.ok(!JSON.stringify(store).includes('never-save'))
 remember(entries[6],'test',store)
 assert.equal(recent(store).length,8)
 assert.equal(recent(store)[0].id,entries[6].id)
 forget(entries[6].id,store)
 assert.equal(read('beamRoom',store),null)
 assert.equal(recent(store).length,7)
 save('beamRoom',entries[8],store);forget(entries[7].id,store)
 assert.deepEqual(read('beamRoom',store),entries[8])
 store.beamRecent='{broken'
 assert.deepEqual(recent(store),[])
})
