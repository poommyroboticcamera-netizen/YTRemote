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

test('returning display keeps pairing for 30 days, never replays stale commands',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()})
 const call=fixture(),owner=key(),guest=key()
 const {id,invite}=await call('new',{key:owner})
 await call('join',{id,key:guest,invite})
 await call('remote',{id,key:guest,nonce:key(),command:{op:'pause'}})
 t.mock.timers.tick(86400000)
 assert.equal((await call('remote',{id,key:guest})).live,false)
 await call('remote',{id,key:guest,nonce:key(),command:{op:'play'}},409)
 await call('resume',{id,key:guest},403)
 await call('resume',{id,key:owner})
 assert.equal((await call('sync',{id,key:owner})).events.length,0)
 assert.equal((await call('remote',{id,key:guest})).live,true)
 t.mock.timers.tick(31*86400000)
 await call('resume',{id,key:owner},403)
 await call('remote',{id,key:guest},403)
})
test('EQ resets on manual and automatic changes, ignores stale and untrusted commands',async()=>{
 const m=core.engine()
 const load={op:'load',link:'aaaaaaaaaaa'}
 const levels=[-1,4,6]
 m.dispatch(load)
 const eq={op:'eq',rev:m.s.rev,levels}
 assert.throws(()=>m.dispatch(eq))
 m.s.eqSupported=true
 assert.equal(m.dispatch(eq),'eq')
 assert.deepEqual(m.s.eq,levels)
 m.dispatch({op:'add',link:'bbbbbbbbbbb'})
 assert.deepEqual(m.s.eq,levels)
 assert.equal(m.report({phase:'ended',id:m.s.now.id,rev:m.s.rev}),'load')
 assert.deepEqual(m.s.eq,[0,0,0])
 assert.throws(()=>m.dispatch(eq))
 m.dispatch({...eq,rev:m.s.rev})
 m.dispatch(load)
 assert.deepEqual(m.s.eq,[0,0,0])
 const call=fixture(),owner=key(),guest=key()
 const {id,invite}=await call('new',{key:owner})
 await call('join',{id,key:guest,invite})
 for(const invalid of [[0,7,1],[0,0],['0',0,1],[0,0,-6.1]]){
  await call('remote',{id,key:guest,nonce:key(),command:{...eq,levels:invalid}},409)
 }
 await call('remote',{id,key:guest,nonce:key(),command:eq})
 assert.deepEqual(JSON.parse((await call('sync',{id,key:owner})).events[0].command),eq)
})
test('relay validates data-only connection offers and only delivers to the owner',async()=>{
 const call=fixture(),owner=key(),guest=key()
 const {id,invite}=await call('new',{key:owner})
 await call('join',{id,key:guest,invite})
 const offer={op:'offer',call:key(),sdp:'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel'}
 await call('remote',{id,key:key(),command:offer,nonce:key()},403)
 await call('remote',{id,key:guest,command:{...offer,sdp:offer.sdp+'\r\nm=audio 9'},nonce:key()},409)
 await call('remote',{id,key:guest,command:offer,nonce:key()})
 assert.deepEqual(JSON.parse((await call('sync',{id,key:owner})).events[0].command),offer)
})
