import {$,post,key} from './common.js'
import {recent,remember} from './recent.js'

export function dualRemote(getSession,english,refresh) {
  const panel=$('dualPanel'),open=$('duo'),form=$('dualForm'),input=$('dualCode')
  const saved=$('dualSaved'),sound=$('dualSound'),stop=$('dualStop'),message=$('dualMessage')
  const tr=(th,en)=>english()?en:th
  let group=null, pending=false, connected=false, epoch=0
  function draw(){
    open.hidden=!connected
    open.classList.toggle('linked',!!group?.live)
    open.textContent=group?(group.live?tr('2 จอ','2 screens'):tr('รอจอ','Waiting')):tr('+ เพิ่มจอ','+ Screen')
    if(group?.live&&group.role==='lead'&&group.phase==='blocked')open.textContent=tr('แตะเล่นจอ 2','Tap Play on 2')
    $('dualClose').textContent=tr('ปิด','Close')
    $('dualTitle').textContent=tr('เล่นพร้อมกัน 2 จอ','Play on two screens')
    $('dualLabel').textContent=tr('รหัส 8 หลักจากจอที่สอง','8-digit code from the second screen')
    $('dualPair').textContent=tr('เพิ่มจอที่สอง','Add second screen')
    form.hidden=saved.hidden=!!group||pending
    stop.hidden=!group
    sound.hidden=group?.role!=='lead'
    sound.setAttribute('aria-pressed',String(!!group?.sound))
    sound.textContent=group?.sound?tr('ปิดเสียงจอที่สอง','Mute second screen'):tr('เปิดเสียงจอที่สอง','Enable second screen audio')
    stop.textContent=tr('หยุดเล่นพร้อมกัน','Stop playing together')
    sound.disabled=stop.disabled=pending
    if(!group){
      $('dualHint').textContent=tr('เปิดเว็บ Beam บน iPad หรือคอมอีกเครื่อง ใส่รหัสที่เห็น แล้วกดอนุญาตบนจอนั้น จอที่สองจะเริ่มแบบปิดเสียงเพื่อกันเสียงก้อง',
        'Open Beam on the other screen. Enter its code and approve there. The second screen starts muted to avoid echo.')
    }else{
      const peer=group.role==='lead'?tr('จอที่สอง','Second screen'):tr('จอหลัก','Main screen')
      let status=group.live?tr('เชื่อมต่อแล้ว','Connected'):tr('เปิด Beam บนจอเดิมเพื่อเชื่อมต่ออีกครั้ง','Reopen Beam on that screen to reconnect')
      if(group.live&&group.phase==='blocked')status=tr('แตะเล่นที่จอนั้นหนึ่งครั้ง','Tap Play on that screen once')
      if(group.live&&group.phase==='error')status=tr('จอนั้นเล่นคลิปนี้ไม่ได้','Playback failed on that screen')
      $('dualHint').textContent=peer+' · Beam '+group.label+' · '+status
    }
  }
  function choices(){
    saved.replaceChildren()
    for(const item of recent()){
      if(item.id===getSession()?.id)continue
      if(!saved.children.length){
        const hint=document.createElement('small')
        hint.textContent=tr('หรือเลือกจอที่เคยจับคู่','Or use a paired screen')
        saved.append(hint)
      }
      const button=document.createElement('button')
      button.textContent='+ '+item.name
      button.onclick=()=>connect({id:item.id,key:item.key})
      saved.append(button)
    }
  }
  async function connect(known){
    const target=getSession(),stamp=epoch
    if(!target||pending||group)return
    const code=input.value.replace(/\s/g,'')
    if(!known&&!/^\d{8}$/.test(code)){
      message.textContent=tr('กรอกรหัสให้ครบ 8 หลัก','Enter all eight digits')
      input.focus()
      return
    }
    pending=true;draw()
    message.textContent=tr('กำลังเชื่อมต่อ…','Connecting…')
    try{
      let other=known
      if(!other){
        const secret=key()
        const joined=await post('join',{code,key:secret})
        if(epoch!==stamp)return
        other={id:joined.id,key:secret}
        message.textContent=tr('ตรวจรหัสนี้แล้วกดอนุญาตบนจอที่สอง · ','Check and approve on the second screen · ')+joined.check
      }
      const until=Date.now()+48000
      while(epoch===stamp){
        const result=await post('remote',other)
        if(epoch!==stamp)return
        if(!result.waiting){
          remember(other,result.label,undefined,false)
          if(!result.live||result.group||!result.state?.dual)throw Error('409')
          await post('link',{...target,other})
          if(epoch!==stamp)return
          group={role:'lead',peer:other.id,label:result.label,live:true,sound:false}
          message.textContent=tr('ใช้รีโมตนี้คุมทั้งสองจอได้เลย','Use this remote to control both screens')
          input.value=''
          refresh()
          break
        }
        if(Date.now()>until)throw Error('timeout')
        await new Promise(resolve=>setTimeout(resolve,850))
      }
    }catch(e){
      if(epoch===stamp)message.textContent=e.message==='409'
        ?tr('เปิดเว็บ Beam รุ่นล่าสุดทั้งสองจอ และตรวจว่าไม่ได้เชื่อมกลุ่มอื่นอยู่','Refresh both displays and check that neither is already linked.')
        :tr('ตรวจรหัสและยืนยันที่จอที่สอง หรือเลือกจอที่เคยจับคู่','Check the code and approval, or choose a paired screen.')
    }finally{
      if(epoch===stamp){pending=false;draw();choices()}
    }
  }
  async function change(action){
    if(pending||!group)return
    const stamp=epoch
    pending=true;draw();message.textContent=''
    try{
      const data=action==='sound'?{other:group.peer,on:!group.sound}:{}
      await post(action,{...getSession(),...data})
      if(epoch!==stamp)return
      if(action==='unlink')group=null
      else if(group)group.sound=data.on
      refresh()
    }catch{
      if(epoch===stamp)message.textContent=tr('ทำรายการไม่สำเร็จ ลองอีกครั้ง','Request failed. Please retry.')
    }finally{
      if(epoch===stamp){pending=false;draw();choices()}
    }
  }
  open.onclick=()=>{
    if(!pending)message.textContent=''
    choices();draw();panel.showModal()
  }
  $('dualClose').onclick=()=>panel.close()
  form.onsubmit=e=>{e.preventDefault();connect()}
  sound.onclick=()=>change('sound')
  stop.onclick=()=>change('unlink')
  return {
    update(value){
      if(pending)return
      connected=true;group=value||null
      draw()
    },
    language(){draw();if(panel.open)choices()},
    reset(){
      epoch++;group=null;connected=pending=false;input.value='';message.textContent=''
      if(panel.open)panel.close()
      draw()
    }
  }
}
