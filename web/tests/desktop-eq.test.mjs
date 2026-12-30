import {test} from 'node:test'
import assert from 'node:assert/strict'
import {captureOptions,routeTab} from '../src/eq-audio.js'
import {desktopEQ} from '../src/eq-display.js'
import core from '../vendor/core.js'
const handle='a'.repeat(32),origin='https://beam.example'
function fixture(){
  const track=()=>Object.assign(new EventTarget(),{
    enabled:true,readyState:'live',stop(){this.readyState='ended'}
  })
  const video=track(),audio=track(),stops=[],filters=[]
  video.getSettings=()=>({displaySurface:'browser'})
  video.getCaptureHandle=()=>({handle,origin})
  audio.getSettings=()=>({suppressLocalAudioPlayback:true})
  const stream={getVideoTracks:()=>[video],getAudioTracks:()=>[audio],getTracks:()=>[video,audio]}
  const node=()=>({connect(){},disconnect(){this.closed=true}})
  const context=Object.assign(new EventTarget(),{
    currentTime:3,destination:node(),state:'running',async close(){this.state='closed'},
    createMediaStreamSource:node,
    createBiquadFilter(){
      const band={...node(),frequency:{},Q:{},gain:{cancelScheduledValues(){},setTargetAtTime(v){this.value=v}}}
      filters.push(band);return band
    },
    createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}})
  })
  return {stream,context,handle,origin,audio,video,filters,stops,onStop:reason=>stops.push(reason)}
}
test('reject wrong display, unrelated tabs, missing audio or doubled playback before routing',()=>{
  assert.equal(captureOptions.systemAudio,'exclude')
  assert.equal(captureOptions.audio.suppressLocalAudioPlayback,true)
  for(const [change,reason] of [
    [f=>f.video.getSettings=()=>({displaySurface:'monitor'}),'wrongTab'],
    [f=>f.video.getCaptureHandle=()=>({origin,handle:'other'}),'wrongTab'],
    [f=>f.video.getCaptureHandle=()=>({origin:'https://other.example',handle}),'wrongTab'],
    [f=>f.video.getCaptureHandle=()=>null,'wrongTab'],
    [f=>f.stream.getAudioTracks=()=>[],'noAudio'],
    [f=>f.audio.getSettings=()=>({suppressLocalAudioPlayback:false}),'duplicate']
  ]){
    const f=fixture();change(f)
    assert.equal(routeTab(f),null)
    assert.deepEqual(f.stops,[reason])
    assert.equal(f.filters.length,0)
    assert.equal(f.video.readyState,'ended')
    assert.equal(f.audio.readyState,'ended')
    assert.equal(f.context.state,'closed')
  }
})
test('three filters apply bounded levels and detach on tab changes',()=>{
  const f=fixture(),graph=routeTab(f)
  assert.equal(f.video.enabled,false)
  assert.deepEqual(f.filters.map(v=>v.type),['lowshelf','peaking','highshelf'])
  assert.deepEqual(f.filters.map(v=>v.frequency.value),[180,1000,4200])
  const output=()=>f.filters.map(v=>v.gain.value)
  graph.set([-4,5,1]);graph.set([12,0,0]);assert.deepEqual(output(),[-4,5,1])
  graph.set([0,0,0]);assert.deepEqual(output(),[0,0,0])
  f.video.getCaptureHandle=()=>null
  f.video.dispatchEvent(new Event('capturehandlechange'))
  assert.deepEqual(f.stops,['wrongTab'])
  assert.ok(f.filters.every(v=>v.closed))
  assert.equal(f.audio.readyState,'ended')
})
test('stopping sharing from browser or closing the panel releases audio exactly once',()=>{
  for(const how of ['video','audio','panel']){
    const f=fixture(),graph=routeTab(f)
    if(how!=='panel')f[how].dispatchEvent(new Event('ended'))
    graph.stop('ended')
    assert.deepEqual(f.stops,['ended'])
    assert.ok(f.stream.getTracks().every(t=>t.readyState==='ended'))
    assert.equal(f.context.state,'closed')
  }
})
test('only the local display opens EQ and only its own same-origin window can change levels',t=>{
  const m=core.engine(),state=m.s,frames=[],listeners={},button={setAttribute(){},querySelector(){return {}}}
  const panel={closed:false,postMessage(data){frames.push(data)},close(){this.closed=true}}
  let opens=0,configured
  const media={getDisplayMedia(){throw Error('display must not capture')},setCaptureHandleConfig(c){configured=c}}
  const prior=['window','navigator','location'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)])
  t.after(()=>{for(const [name,d] of prior){if(d)Object.defineProperty(globalThis,name,d);else delete globalThis[name]}})
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:media,userAgent:'Chrome'}})
  globalThis.location={origin}
  globalThis.window={AudioContext:class{},open(){opens++;return panel},addEventListener(k,cb){listeners[k]=cb}}
  const desktop=desktopEQ({button,notice:{},state,makeHandle:()=>handle,change(){},apply:c=>m.dispatch(c)})
  t.after(()=>desktop.close())
  const message=(type,data={})=>listeners.message({data:{type,...data},origin,source:panel})
  message('started')
  assert.equal(opens,0);assert.ok(!state.eqSupported)
  button.onclick()
  assert.deepEqual(configured.permittedOrigins,[origin])
  listeners.message({data:{type:'started'},origin:'https://other.example',source:panel})
  listeners.message({data:{type:'started'},origin,source:{}})
  assert.ok(!state.eqSupported)
  message('hello');message('started')
  assert.equal(state.eqSupported,true)
  m.dispatch({op:'load',link:'abcdefghijk'})
  message('adjust',{levels:[3,-2,0],rev:state.rev})
  assert.deepEqual(frames.at(-1).levels,[3,-2,0])
  m.dispatch({op:'add',link:'bbbbbbbbbbb'})
  m.report({phase:'ended',id:state.now.id,rev:state.rev})
  desktop.sync()
  assert.deepEqual(frames.at(-1).levels,[0,0,0])
  message('stopped');assert.equal(state.eqSupported,false)
  desktop.close();assert.deepEqual(configured,{})
})
