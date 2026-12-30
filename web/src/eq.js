import {captureOptions,routeTab,validLevels,verifyInput} from './eq-audio.js'
const $=id=>document.getElementById(id)
const display=window.opener
const sliders=[0,1,2].map(i=>$('gain'+i))
let handle,route,rev,playingItem=false,levels=[0,0,0],pending=false,gone=false
function post(msg){if(display&&!display.closed)display.postMessage(msg,location.origin)}
const messages={
 wrongTab:'เลือกเฉพาะแท็บ “Beam • จอเล่นวิดีโอ” ที่เปิดหน้าต่างนี้',
 noAudio:'ไม่ได้รับเสียง กรุณาเลือกแท็บ Beam แล้วเปิด “แชร์เสียงแท็บ”',
 duplicate:'เบราว์เซอร์นี้ปิดเสียงต้นทางไม่ได้ ลองอัปเดต Chrome หรือ Edge',
 ended:'หยุดแชร์แล้ว เสียงกลับไปที่จอเล่น',
 interrupted:'ระบบเสียงหยุดทำงาน กดเลือกแท็บอีกครั้งเพื่อเปิด EQ',
 NotAllowedError:'ยังไม่ได้อนุญาตให้แชร์ ลองเลือกแท็บ Beam แล้วกดแชร์',
 NotReadableError:'อ่านเสียงไม่ได้ โปรดตรวจสิทธิ์การแชร์หน้าจอและเสียงของเบราว์เซอร์',
 detached:'กรุณาเปิด EQ จากปุ่ม “เปิด EQ” บนจอเล่น Beam',
 error:'เปิด EQ ไม่ได้ ลองใช้ Chrome หรือ Edge รุ่นใหม่บนคอมพิวเตอร์'
}
function paint(){
  $('start').disabled=!handle||pending||gone
  $('start').textContent=pending?'กำลังรอเลือกแท็บ…':'เลือกแท็บ Beam'
  $('setup').hidden=!!route
  $('mixer').hidden=!route
  $('active').textContent=route?'เปิด EQ แล้ว':'ตั้งค่า EQ'
  $('sliders').disabled=!playingItem
  $('help').textContent=playingItem?'ปรับที่นี่หรือจากมือถือได้ เปลี่ยนคลิปแล้วทุกย่านจะกลับเป็น 0 dB':'เลือกคลิปจากรีโมตก่อน แล้วจึงปรับเสียง'
  sliders.forEach((el,i)=>{
    el.value=levels[i]
    const value=(levels[i]>0?'+':'')+levels[i]+' dB'
    $('value'+i).textContent=value
    el.setAttribute('aria-valuetext',value)
  })
}
function stopped(reason){
  route=null
  $('message').textContent=messages[reason]||messages.error
  post({type:'stopped'})
  paint()
}
function leave(){
  gone=true
  route?.stop('detached')
  $('message').textContent=messages.detached
  paint()
}
window.addEventListener('message',e=>{
  if(gone||!display||e.source!==display||e.origin!==location.origin)return
  const msg=e.data
  if(msg?.type==='display'&&/^[a-f0-9]{32}$/.test(msg.handle)){
    handle=msg.handle
    $('message').textContent=''
  }else if(msg?.type==='levels'&&validLevels(msg.levels)){
    rev=msg.rev;playingItem=msg.playingItem;levels=msg.levels
    route?.set(levels)
  }else if(msg?.type==='stop'){leave();return}
  paint()
})
async function start(){
  if(pending||route||!handle||gone)return
  pending=true
  $('message').textContent=''
  paint()
  let context,stream
  try{
    context=new AudioContext({latencyHint:'interactive'})
    // Both calls must be made directly from this local button gesture.
    const running=context.resume().then(()=>true,()=>false)
    stream=await navigator.mediaDevices.getDisplayMedia(captureOptions)
    verifyInput(stream,handle,location.origin)
    const resumed=await Promise.race([running,new Promise(resolve=>setTimeout(()=>resolve(false),2500))])
    if(gone||display.closed||!resumed||context.state!=='running')throw Error('interrupted')
    route=routeTab({context,stream,handle,origin:location.origin,onStop:stopped})
    if(route){route.set(levels);post({type:'started'})}
  }catch(e){
    stream?.getTracks().forEach(track=>track.stop())
    context?.close().catch(()=>{})
    stopped(Object.hasOwn(messages,e.name)?e.name:e.message)
  }finally{pending=false;paint()}
}
function adjust(values){
  if(!route||!playingItem||!validLevels(values))return
  levels=values
  paint()
  post({type:'adjust',rev,levels})
}
$('start').onclick=start
$('stop').onclick=()=>route?.stop('ended')
$('reset').onclick=()=>adjust([0,0,0])
for(const el of sliders)el.oninput=()=>adjust(sliders.map(input=>Number(input.value)))
window.addEventListener('pagehide',leave)
if(display&&!display.closed){
  post({type:'hello'})
  const timer=setInterval(()=>{if(display.closed){clearInterval(timer);leave()}},1200)
}else leave()
paint()
