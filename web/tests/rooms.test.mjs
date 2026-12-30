import {test} from 'node:test'
import assert from 'node:assert/strict'
import {database} from '../scripts/sqlite.mjs'
import {relay} from '../src/relay.mjs'
import core from '../vendor/core.js'
const key=()=>crypto.randomUUID().replaceAll('-','')
const origin='https://beam.example'
function fixture(){
 const db=database()
 const call=async(path,data,status=200,from=origin)=>{
  const res=await relay(new Request(origin+'/api/'+path,{method:'POST',headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify(data)}),db,path)
  assert.equal(res.status,status)
  return res.json()
 }
 return call
}
test('QR only authorizes one guest and cannot grant owner access',async()=>{
 const call=fixture(),owner=key(),guest=key()
 const {id,invite}=await call('new',{key:owner})
 await call('remote',{id,key:guest},403)
 await call('join',{id,key:guest,invite:key()},403)
 await call('join',{id,key:guest,invite})
 await call('join',{id,key:key(),invite},403)
 await call('sync',{id,key:guest},403)
 await call('end',{id,key:guest},403)
 const cmd={id,key:guest,nonce:key(),command:{op:'load',id:'abcdefghijk',title:'ทดสอบ'}}
 await call('remote',{...cmd,command:{op:'load',id:'evil'}},409)
 await call('remote',cmd);await call('remote',cmd)
 const r=await call('sync',{id,key:owner})
 assert.equal(r.events.length,1)
 const m=core.engine()
 assert.equal(m.dispatch(JSON.parse(r.events[0].command)),'load')
 assert.equal(m.s.now.id,'abcdefghijk')
 const a=await call('sync',{id,key:owner,ack:r.events[0].seq,state:m.s})
 assert.equal(a.events.length,0)
 assert.equal((await call('remote',{id,key:guest})).state.now.id,m.s.now.id)
 await call('end',{id,key:owner})
 await call('remote',{id,key:guest},403)
})
test('code needs explicit approval, denial revokes waiting user, rooms separate',async()=>{
 const call=fixture(),owner=key(),guest=key()
 const {id,code}=await call('new',{key:owner})
 const second=await call('new',{key:key()})
 const {check}=await call('join',{key:guest,code})
 assert.equal((await call('remote',{key:guest,id})).waiting,true)
 await call('sync',{key:owner,id,decision:check,allow:false})
 await call('remote',{id,key:guest},403)
 await call('join',{key:guest,code})
 await call('sync',{key:owner,id,decision:check,allow:true})
 assert.equal((await call('remote',{key:guest,id})).live,true)
 await call('remote',{key:guest,id:second.id},403)
 await call('remote',{key:guest,id},403,'https://other.example')
})
