import {test} from 'node:test'
import assert from 'node:assert/strict'
import {database} from '../scripts/sqlite.mjs'
import {relay} from '../src/relay.mjs'
import {follower} from '../src/follower.js'
import core from '../vendor/core.js'
import {read,recent,remember} from '../src/recent.js'

const key=()=>crypto.randomUUID().replaceAll('-','')
function fixture(){
 const origin='https://beam.example',db=database()
 const post=async(path,data,status=200)=>{
  const r=await relay(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)}),db,path)
  assert.equal(r.status,status,path)
  return r.json()
 }
 const create=async(withCode=false)=>{
  const owner=key(),guest=key()
  const {id,invite,code}=await post('new',{key:owner})
  const screen={id,key:owner},remote={id,key:guest}
  const join=await post('join',withCode?{code,key:guest}:{id,invite,key:guest})
  const sync=state=>post('sync',{...screen,state:state&&{...state,dual:1}})
  if(!withCode)await sync({})
  return {screen,remote,sync,check:join.check}
 }
 return {post,create}
}
test('two different rooms require independent approval, cannot form chains and separate safely',async()=>{
 const {post,create}=fixture()
 const a=await create(),b=await create(true),c=await create()
 const pair={...a.remote,other:b.remote}
 await post('link',pair,409)
 assert.deepEqual(await post('remote',b.remote),{waiting:true})
 await post('sync',{...b.screen,state:{dual:1},decision:b.check,allow:true})
 await post('link',{...pair,key:key()},403)
 await post('link',{...pair,other:b.screen},409)
 await post('link',{...pair,other:a.remote},403)
 await post('link',pair)
 await post('link',{...b.remote,other:c.remote},409)
 await post('link',{...c.remote,other:a.remote},409)
 await post('link',{...a.remote,other:c.remote},409)
 await post('sound',{...b.remote,other:a.remote.id,on:true},403)
 await post('unlink',{...a.remote,key:key()},403)
 assert.equal((await post('remote',a.remote)).group.role,'lead')
 assert.equal((await post('remote',b.remote)).group.role,'follower')
 await post('unlink',b.screen)
 assert.equal((await post('remote',a.remote)).group,null)
 assert.equal((await post('remote',b.remote)).group,null)
 await post('link',pair)
 await post('end',a.screen)
 assert.equal((await b.sync()).group,null)
 await post('link',{...b.remote,other:c.remote})
})
test('one lead drives both screens, syncs time, pause, resume, queue changes and separate audio',async()=>{
 const {post,create}=fixture()
 const a=await create(),b=await create()
 await post('link',{...a.remote,other:b.remote})
 const lead=core.engine(),second=core.engine(),actions=[]
 let pos=0,time=100
 const follow=follower(second,action=>actions.push(action),()=>pos)
 async function send(command){
  await post('remote',{...a.remote,command,nonce:key()})
  const {events}=await a.sync()
  assert.equal(events.length,1)
  lead.dispatch(JSON.parse(events[0].command))
  await post('sync',{...a.screen,state:{...lead.s,dual:1,answer:{sdp:'private'}},ack:events[0].seq})
  const {group}=await b.sync()
  assert.ok(!JSON.stringify(group).includes('private'))
  assert.equal(group.track?.queue,undefined)
  follow(group,time+=2500)
 }
 await send({op:'load',id:'abcdefghijk'})
 assert.equal(second.s.now.id,lead.s.now.id)
 assert.equal(second.s.playing,true)
 assert.equal(second.s.muted,true)
 second.s.phase='playing'
 await send({op:'seek',value:65})
 assert.equal(actions.at(-1),'seek')
 pos=65
 await send({op:'pause'})
 assert.equal(second.s.playing,false)
 await send({op:'play'})
 assert.equal(second.s.playing,true)
 await post('sound',{...a.remote,other:b.remote.id,on:true})
 await send({op:'volume',value:23})
 assert.equal(second.s.volume,23)
 assert.equal(second.s.muted,false)
 await send({op:'add',id:'abcdefg1234'})
 await send({op:'next'})
 assert.equal(second.s.now.id,'abcdefg1234')
 assert.equal(actions.filter(a=>a==='load').length,2)
 await post('unlink',a.remote)
 follow((await b.sync()).group)
 assert.equal(second.s.playing,false)
 assert.equal(lead.s.playing,true)
 assert.equal(second.s.volume,75)
})
test('stale lead pauses the follower, then new state catches up without redundant seeks',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()})
 const {post,create}=fixture(),a=await create(),b=await create()
 await post('link',{...a.remote,other:b.remote})
 const state={phase:'playing',now:{id:'abcdefghijk'},position:15,playing:true,rev:1}
 await a.sync(state)
 const model=core.engine(),actions=[]
 const follow=follower(model,a=>actions.push(a),()=>16.1)
 t.mock.timers.tick(1000)
 follow((await b.sync()).group)
 assert.equal(model.s.position,16)
 model.s.phase='playing'
 t.mock.timers.tick(36000)
 follow((await b.sync()).group)
 assert.equal(model.s.playing,false)
 await a.sync({...state,position:52})
 follow((await b.sync()).group)
 assert.equal(model.s.position,52)
 assert.deepEqual(actions,['load','pause','load'])
})
test('remembering second screen keeps the main remote as default',()=>{
 const store={getItem(k){return this[k]},setItem(k,v){this[k]=v}}
 const a={id:key(),key:key()},b={id:key(),key:key()}
 remember(a,'0001',store)
 remember(b,'0002',store,false)
 assert.deepEqual(read('beamRoom',store),a)
 assert.equal(recent(store).length,2)
})
