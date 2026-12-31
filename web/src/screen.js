import {follower} from './follower.js'
import {setupFullscreen} from './fullscreen.js'
import {desktopEQ} from './eq-display.js'
import {direct} from './direct.js'
import {read,save} from './recent.js'
import {clean} from './relay.mjs'
import QRCode from 'qrcode'
import core from '../vendor/core.js'
import {$,key,post,rows,controls,phase} from './common.js'
const model=core.engine(),{s}=model
let group=null
const follow=follower(model,apply,()=>ready?yt.getCurrentTime?.():undefined)
let room,ack=0,after=0,decision,last='',queue='',yt,ready=false,started=false,paired=false,stopped=false,timeout
let eqPort,answer=null,syncTimer,busy=false,again=false,seen=0
const consumed=new Set()
const fast=direct(msg=>{
 if(!paired||stopped||Date.now()-seen>35000||!/^[a-f0-9]{32}$/.test(msg?.nonce))return
 const c=clean(msg.command)
 if(c&&c.op!=='offer'){deliver(msg.nonce,c,true);broadcast(msg.nonce)}
},()=>{answer=null;broadcast()})
function broadcast(ack){
 if(!paired||stopped||Date.now()-seen>35000)return
 const {history,...state}=s
 fast.send({state,ack})
}
function deliver(nonce,c,immediate=false){
 if(consumed.has(nonce))return
 consumed.add(nonce)
 if(consumed.size>512)consumed.delete(consumed.values().next().value)
 if(c.op==='offer'){
  fast.accept(c).then(result=>{if(result){answer=result;wake()}}).catch(()=>{})
 }else send(c,immediate)
}
const browserTone=desktopEQ({
 button:$('desktopEq'),notice:$('eqNotice'),state:s,makeHandle:key,
 change(){broadcast();wake()},apply:send
})
function updateEq(){
 browserTone?.sync()
 if(s.eqSupported&&eqPort)eqPort.postMessage(s.eq.join(','))
}
window.addEventListener('message',e=>{
 if(e.data!=='beam-audio'||(e.source!=null&&e.source!==window)||!e.ports?.length||!navigator.userAgent.includes('BeamDisplay/'))return
 eqPort=e.ports[0]
 eqPort.onmessage=event=>{
  s.eqSupported=event.data==='on'
  s.eq=[0,0,0];updateEq();broadcast();wake()
 }
})
function paint(){
 const shell=$('display')||document.querySelector('.shell')
 shell?.classList.toggle('paired',paired)
 $('title').textContent=s.now?.title||s.now?.id||'ยังไม่ได้เลือกวิดีโอ'
 $('sub').textContent=s.now?[s.now.channel,phase(s)].filter(Boolean).join(' · '):'เลือกเพลงหรือคลิปจากรีโมตบนโทรศัพท์'
 $('cover').hidden=!!s.now
 $('headline').textContent=paired?'เชื่อมต่อแล้ว':'พร้อมเล่นบนจอนี้'
 $('hint').textContent=paired?'เลือกวิดีโอจากโทรศัพท์ได้เลย':'จับคู่โทรศัพท์เพื่อเลือกวิดีโอ'
 const blocked=s.phase==='blocked'||s.phase==='error'
 $('note').hidden=!blocked
 $('note').textContent=s.phase==='blocked'?'แตะปุ่มเล่นบนจอนี้หนึ่งครั้งเพื่อเริ่มเล่น':phase(s)
 if(s.phase==='error'){
  const a=document.createElement('a')
  a.href=core.urlFor(s.now.id);a.target='_blank';a.rel='noopener';a.textContent='ดูใน YouTube ↗';$('note').append(' ',a)
 }
 controls(s,send)
 if(s.phase==='blocked'){
  $('play').onclick=()=>send({op:'play'})
  $('play').setAttribute('aria-label','แตะเพื่อเริ่มเล่น')
 }
 if(group?.role==='follower'){
  for(const id of ['prev','next','seek','volume','mute'])$(id).disabled=true
 }else{
  $('volume').disabled=false
  $('mute').disabled=false
 }
 const next=JSON.stringify(s.queue)
 if(queue!==next){
  queue=next;rows($('queue'),s.queue,send,true)
  $('count').textContent='('+s.queue.length+')'
  if(!s.queue.length)$('queue').textContent='แตะ + ข้างคลิปบนโทรศัพท์เพื่อเพิ่มในคิว'
 }
}
function report(phase,error=0){
 if(!s.now)return
 if(group?.role==='follower'&&phase==='ended'){
  s.playing=false;s.phase='ended';paint();return
 }
 const action=model.report({phase,error,id:s.now.id,rev:s.rev,duration:yt?.getDuration?.(),position:yt?.getCurrentTime?.()})
 if(action==='load')apply(action)
 paint();broadcast()
 if(group?.role==='lead')wake()
}
function volume(){
 yt.setVolume(s.volume)
 if(s.muted)yt.mute();else yt.unMute()
}
function load(){
 if(!ready||!s.now)return
 volume()
 yt.loadVideoById({videoId:s.now.id,startSeconds:s.position})
 if(!s.playing)yt.pauseVideo()
 clearTimeout(timeout)
 timeout=setTimeout(()=>{if(s.phase==='loading')report('blocked')},9000)
}
function setup(){
 started=true
 window.onYouTubeIframeAPIReady=()=>{
  yt=new window.YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,origin:location.origin,rel:0},
   events:{
    onReady(){ready=true;load()},
    onAutoplayBlocked(){report('blocked')},
    onError(e){report('error',e.data)},
    onStateChange(e){
     if(!s.now||yt.getVideoData?.().video_id!==s.now.id)return
     const name=({0:'ended',1:'playing',2:'paused',3:'loading'})[e.data]
     if(name)report(name)
    }
   }})
 }
 const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api'
 script.onerror=()=>{started=false;report('error',-1)}
 document.head.append(script)
 setTimeout(()=>{if(!ready&&s.now)report('error',-1)},15000)
}
function apply(action){
 if(action==='load'||action==='eq')updateEq()
 if(action==='load'){if(started)load();else setup()}
 else if(ready){
  if(action==='play')yt.playVideo()
  if(action==='pause')yt.pauseVideo()
  if(action==='seek')yt.seekTo(s.position,true)
  if(action==='volume')volume()
 }
 paint()
}
function send(c,immediate=false){
 if(group?.role==='follower' && c.op!=='play' && c.op!=='eq')return
 try{
  const action=model.dispatch(c)
  if(c.op==='load'||c.op==='add'){
   const item=c.op==='load'?s.now:s.queue[s.queue.length-1]
   Object.assign(item,{title:c.title||'',channel:c.channel||'',start:c.start||0})
   if(c.op==='load')s.position=item.start
  }
  apply(action);if(!immediate)broadcast();wake()
 }catch{paint()}
}
setupFullscreen(document)
function status(text,ok=true){$('status').textContent=text;$('status').classList.toggle('ok',ok)}
function wake(){
 if(!room||stopped)return
 if(busy){again=true;return}
 clearTimeout(syncTimer);syncTimer=setTimeout(sync,35)
}
async function sync(){
 if(stopped||busy)return
 busy=true;again=false
 let delay=paired?(fast.active()?2800:320):1000
 try{
  const {history,...state}=s
  state.dual=1
  if(answer)state.answer=answer
  const snapshot=JSON.stringify(state),chosen=decision
  const r=await post('sync',{...room,after,ack,...chosen,state:snapshot!==last?state:undefined})
  if(stopped)return
  seen=Date.now();last=snapshot;ack=0
  if(chosen===decision)decision=null
  if(r.paired&&!paired)save('beamDisplay',room)
  const changed=paired!==r.paired||group?.role!==r.group?.role
  paired=r.paired
  group=r.group||null
  if($('separate'))$('separate').hidden=!group
  if($('queueBlock'))$('queueBlock').hidden=group?.role==='follower'
  follow(group)
  if(group)delay=group.role==='lead'&&fast.active()?700:300
  $('pair').hidden=!!r.check||paired;$('request').hidden=!r.check;$('paired').hidden=!paired
  $('check').textContent=r.check||''
  status(paired?(fast.active()?'เชื่อมต่อโดยตรง':'เชื่อมต่อโทรศัพท์แล้ว'):r.check?'รอการยืนยัน':'รอการจับคู่')
  if(group){
   const name=group.role==='lead'?'จอหลัก':'จอที่ 2'
   const other=!group.live?'รออีกจอกลับมา':group.role==='follower'&&!group.sound?'ปิดเสียงจอนี้':'เล่นพร้อมกัน 2 จอ'
   status(name+' · '+other,group.live)
  }
  for(const ev of r.events){
   deliver(ev.nonce,JSON.parse(ev.command))
   after=ack=ev.seq;delay=35
  }
  if(changed||r.events.length)paint()
  if(changed&&paired)window.scrollTo(0,0)
 }catch(e){
  if(e.message==='403'){save('beamDisplay',null);fast.close();location.reload();return}
  if(group?.role==='follower'&&Date.now()-seen>35000)follow({...group,live:false})
  status('กำลังเชื่อมต่อใหม่…',false);delay=1400
 }finally{
  busy=false
  if(!stopped)syncTimer=setTimeout(sync,again?35:delay)
 }
}
async function start(){
 try{
  const saved=read('beamDisplay')
  if(saved){
   try{
    const r=await post('resume',saved)
    room=saved;paired=true;$('pair').hidden=true;$('paired').hidden=false
    $('roomName').textContent='Beam · '+r.label
    paint();sync();return
   }catch(e){if(e.message!=='403')throw e;save('beamDisplay',null)}
  }
  const owner=key()
  const {id,invite,code}=await post('new',{key:owner})
  room={id,key:owner}
  $('roomName').textContent='Beam · '+code.slice(-4)
  $('code').textContent=code.slice(0,4)+' '+code.slice(4)
  try{
   $('qr').src=await QRCode.toDataURL(location.origin+'/remote#'+id+'.'+invite,{width:520,margin:4,errorCorrectionLevel:'M'})
   $('qr').hidden=false
  }catch{
   $('qrbox').hidden=true
   $('pair').querySelector('p').textContent='เปิดเว็บ Beam บนมือถือ แล้วแตะ “ใช้เป็นรีโมต”'
  }
  sync()
 }catch(e){status(e.message==='429'?'รอ 1 นาทีแล้วลองอีกครั้ง':'เชื่อมต่อไม่ได้',false);$('retry').hidden=false}
}
for(const id of ['allow','reject'])$(id).onclick=()=>{decision={decision:$('check').textContent,allow:id==='allow'};wake()}
if($('separate'))$('separate').onclick=async()=>{
 try{await post('unlink',room);wake()}
 catch{status('แยกจอไม่สำเร็จ ลองอีกครั้ง',false)}
}
$('disconnect').onclick=async()=>{
 if(!confirm('ตัดการเชื่อมต่อ ล้างคิว และสร้าง QR ใหม่?'))return
 stopped=true;browserTone?.close();fast.close();s.eq=[0,0,0];updateEq()
 try{await post('end',room)}
 catch(e){if(e.message!=='403'){stopped=false;status('ตัดการเชื่อมต่อไม่ได้ ลองอีกครั้ง',false);wake();return}}
 save('beamDisplay',null);location.reload()
}
$('retry').onclick=()=>location.reload()
setInterval(()=>{if(ready&&s.now&&s.playing&&yt.getPlayerState()===1)report('playing')},1800)
window.addEventListener('online',wake)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()})
window.addEventListener('pagehide',()=>fast.close())
paint()
if(navigator.locks){
 navigator.locks.request('beam-player',{ifAvailable:true},lock=>{
  if(!lock){status('จอนี้เปิดอยู่ในอีกแท็บแล้ว',false);$('pair').hidden=true;$('retry').hidden=false;return}
  start()
  return new Promise(resolve=>window.addEventListener('pagehide',resolve,{once:true}))
 }).catch(()=>{if(!room)start()})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}else start()
