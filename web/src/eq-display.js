// Only this display's user can open or authorize a browser audio route.
// The paired remote can adjust levels but cannot initiate capture.
export function desktopEQ({button,notice,state,makeHandle,change,apply}){
  if(!button||navigator.userAgent.includes('BeamDisplay/'))return null
  const media=navigator.mediaDevices
  const supported=!!(window.AudioContext&&media?.getDisplayMedia&&media?.setCaptureHandleConfig)
  state.eqMode=supported?'desktop':'unsupported'
  if(!supported&&/Android|iPhone|iPad/i.test(navigator.userAgent))return null
  button.hidden=false
  let panel=null,handle=null,watch=null,enabled=false
  function say(msg=''){notice.hidden=!msg;notice.textContent=msg}
  function post(data){
    if(panel&&!panel.closed)panel.postMessage(data,location.origin)
  }
  function sync(){
    post({type:'levels',rev:state.rev,playingItem:!!state.now,levels:state.eq})
  }
  function setEnabled(on){
    if(enabled===on)return
    enabled=on
    state.eqSupported=on
    state.eq=[0,0,0]
    button.setAttribute('aria-pressed',String(on))
    button.querySelector('span').textContent=on?'ปิด EQ':'เปิด EQ'
    change()
  }
  function close(){
    clearInterval(watch)
    post({type:'stop'})
    if(panel&&!panel.closed)panel.close()
    panel=null
    if(handle)try{media.setCaptureHandleConfig({})}catch{}
    handle=null
    setEnabled(false)
    say()
  }
  function open(){
    if(!supported){
      say('EQ สำหรับ Mac และ Windows ต้องใช้ Chrome หรือ Edge รุ่นใหม่ที่แชร์เสียงของแท็บได้')
      return
    }
    if(enabled){close();return}
    if(panel&&!panel.closed){panel.focus();return}
    close()
    handle=makeHandle()
    try{
      media.setCaptureHandleConfig({handle,exposeOrigin:true,permittedOrigins:[location.origin]})
      panel=window.open('/eq','_blank','popup,width=468,height=650,resizable=yes,scrollbars=yes')
    }catch{close();say('เปิด EQ ไม่ได้ ลองเปิด Beam ใน Chrome หรือ Edge รุ่นใหม่');return}
    if(!panel){close();say('กรุณาอนุญาตหน้าต่างป๊อปอัปสำหรับ Beam แล้วกดเปิด EQ อีกครั้ง');return}
    say('ในหน้าต่าง EQ ให้เลือกแท็บ “Beam • จอเล่นวิดีโอ” แล้วเปิดแชร์เสียงแท็บ')
    watch=setInterval(()=>{if(panel?.closed)close()},1200)
  }
  window.addEventListener('message',event=>{
    if(!panel||event.source!==panel||event.origin!==location.origin)return
    const msg=event.data
    switch(msg?.type){
      case 'hello':setEnabled(false);post({type:'display',handle});sync();break
      case 'started':
        setEnabled(true);sync();say('เปิด EQ แล้ว • ปรับได้จากรีโมตหรือหน้าต่าง EQ');break
      case 'stopped':setEnabled(false);say();break
      case 'adjust':
        if(enabled)apply({op:'eq',levels:msg.levels,rev:msg.rev})
        sync();break
    }
  })
  button.onclick=open
  window.addEventListener('pagehide',close)
  return {sync,close}
}
