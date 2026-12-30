// Signaling goes through the paired relay. Use only local ICE candidates,
// no camera, microphone or external STUN service. Keep HTTPS as the fallback.
export function direct(onMessage,onReady){
 let pc,channel,call,started=0
 const active=()=>channel?.readyState==='open'&&pc?.connectionState!=='disconnected'
 function close(){
  const old=pc;pc=channel=call=null;started=0
  old?.close()
 }
 function attach(ch,peer){
  if(peer!==pc||ch.label!=='beam')return ch.close()
  channel=ch
  ch.onmessage=e=>{
   if(peer!==pc||typeof e.data!=='string'||e.data.length>100000)return
   try{onMessage(JSON.parse(e.data))}catch{}
  }
  ch.onopen=()=>{if(peer===pc)onReady()}
 }
 function begin(id){
  close();started=Date.now();call=id
  const peer=pc=new RTCPeerConnection({iceServers:[]})
  peer.onconnectionstatechange=()=>{
   if(pc===peer&&['closed','failed'].includes(peer.connectionState))close()
  }
  return peer
 }
 async function gather(peer,desc){
  await peer.setLocalDescription(desc)
  if(peer.iceGatheringState!=='complete')await new Promise(resolve=>{
   const timer=setTimeout(resolve,1300)
   peer.onicegatheringstatechange=()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}
  })
  if(peer!==pc)throw Error('stale')
  return {call,sdp:peer.localDescription.sdp}
 }
 return {close,active,
  send(data){
   if(!active()||channel.bufferedAmount>131072)return false
   try{channel.send(JSON.stringify(data));return true}catch{return false}
  },
  async offer(id){
   if(!globalThis.RTCPeerConnection||active()||Date.now()-started<20000)return
   const peer=begin(id)
   attach(peer.createDataChannel('beam'),peer)
   return gather(peer,await peer.createOffer())
  },
  async accept(msg){
   if(!globalThis.RTCPeerConnection)return
   const peer=begin(msg.call)
   peer.ondatachannel=e=>attach(e.channel,peer)
   await peer.setRemoteDescription({type:'offer',sdp:msg.sdp})
   return gather(peer,await peer.createAnswer())
  },
  async finish(answer){
   if(answer?.call===call&&pc?.signalingState==='have-local-offer'&&typeof answer?.sdp==='string'&&!/m=(audio|video) /.test(answer.sdp))
    await pc.setRemoteDescription({type:'answer',sdp:answer.sdp})
  }
 }
}
