import {test} from 'node:test'
import assert from 'node:assert/strict'
import {direct} from '../src/direct.js'

test('direct path sends immediately when open and falls back when unavailable',async()=>{
 const packets=[]
 const link=direct(()=>{},()=>{})
 assert.equal(link.send({nonce:'a'}),false)
 const old=globalThis.RTCPeerConnection
 try{
  let ch
  globalThis.RTCPeerConnection=class{
   constructor(options){assert.deepEqual(options.iceServers,[]);this.iceGatheringState='complete'}
   createDataChannel(label){return ch={label,readyState:'connecting',bufferedAmount:0,send:d=>packets.push(JSON.parse(d))}}
   createOffer(){return {type:'offer',sdp:'local'}}
   setLocalDescription(desc){this.localDescription=desc}
   close(){}
  }
  const offer=await link.offer('test')
  assert.equal(offer.sdp,'local')
  assert.equal(link.send({nonce:'a'}),false)
  ch.readyState='open';ch.onopen()
  assert.equal(link.send({nonce:'a',command:{op:'play'}}),true)
  assert.equal(packets[0].command.op,'play')
  ch.bufferedAmount=140000
  assert.equal(link.send({nonce:'b'}),false)
  link.close()
  assert.equal(link.active(),false)
 }finally{globalThis.RTCPeerConnection=old}
})
