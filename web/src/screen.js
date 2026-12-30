import QRCode from 'qrcode'
import core from '../vendor/core.js'
import {$,key,post,rows,controls,phase} from './common.js'
const model=core.engine(),{s}=model
let room,ack=0,after=0,decision,last='',queue='',yt,ready=false,started=false,paired=false,stopped=false,timeout
function paint(){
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
 const next=JSON.stringify(s.queue)
 if(queue!==next){
  queue=next;rows($('queue'),s.queue,send,true)
  $('count').textContent='('+s.queue.length+')'
  if(!s.queue.length)$('queue').textContent='แตะ + ข้างคลิปบนโทรศัพท์เพื่อเพิ่มในคิว'
 }
}
function report(phase,error=0){
 if(!s.now)return
 const action=model.report({phase,error,id:s.now.id,rev:s.rev,duration:yt?.getDuration?.(),position:yt?.getCurrentTime?.()})
 if(action==='load')apply(action)
 paint()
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
 if(action==='load'){if(started)load();else setup()}
 else if(ready){
  if(action==='play')yt.playVideo()
  if(action==='pause')yt.pauseVideo()
  if(action==='seek')yt.seekTo(s.position,true)
  if(action==='volume')volume()
 }
 paint()
}
function send(c){
 try{
  const action=model.dispatch(c)
  if(c.op==='load'||c.op==='add'){
   const item=c.op==='load'?s.now:s.queue.at(-1)
   Object.assign(item,{title:c.title||'',channel:c.channel||'',start:c.start||0})
   if(c.op==='load')s.position=item.start
  }
  apply(action)
 }catch{paint()}
}
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('frame').requestFullscreen()}
 catch{$('note').hidden=false;$('note').textContent='ใช้ปุ่มเต็มจอในวิดีโอ YouTube'}
}
function status(text,ok=true){$('status').textContent=text;$('status').classList.toggle('ok',ok)}
async function sync(){
 if(stopped)return
 let delay=paired?780:1100
 try{
  const {history,...state}=s
  const snapshot=JSON.stringify(state),chosen=decision
  const r=await post('sync',{...room,after,ack,...chosen,state:snapshot!==last?state:undefined})
  if(stopped)return
  last=snapshot;ack=0
  if(chosen===decision)decision=null
  paired=r.paired
  $('pair').hidden=!!r.check||paired;$('request').hidden=!r.check;$('paired').hidden=!paired
  $('check').textContent=r.check||''
  status(paired?'เชื่อมต่อโทรศัพท์แล้ว':r.check?'รอการยืนยัน':'รอการจับคู่')
  for(const ev of r.events){
   send(JSON.parse(ev.command))
   after=ack=ev.seq;delay=40
  }
  paint()
 }catch(e){
  if(e.message==='403'){location.reload();return}
  status('กำลังเชื่อมต่อใหม่…',false);delay=2400
 }
 setTimeout(sync,delay)
}
async function start(){
 const owner=key()
 try{
  const {id,invite,code}=await post('new',{key:owner})
  room={id,key:owner}
  $('code').textContent=code.slice(0,4)+' '+code.slice(4)
  $('qr').src=await QRCode.toDataURL(location.origin+'/remote#'+id+'.'+invite,{width:520,margin:4,errorCorrectionLevel:'M'})
  $('qr').hidden=false
  sync()
 }catch(e){status(e.message==='429'?'รอ 1 นาทีแล้วลองอีกครั้ง':'เชื่อมต่อไม่ได้',false);$('retry').hidden=false}
}
for(const id of ['allow','reject'])$(id).onclick=()=>{decision={decision:$('check').textContent,allow:id==='allow'}}
$('disconnect').onclick=async()=>{
 if(!confirm('ตัดการเชื่อมต่อ ล้างคิว และสร้าง QR ใหม่?'))return
 stopped=true
 try{await post('end',room)}catch{}
 location.reload()
}
$('retry').onclick=()=>location.reload()
setInterval(()=>{if(ready&&s.now&&s.playing&&yt.getPlayerState()===1)report('playing')},2200)
paint();start()
