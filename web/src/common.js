export const $=id=>document.getElementById(id)
export const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
export const time=t=>Math.floor((t||0)/60)+':'+String(Math.floor(t||0)%60).padStart(2,'0')
export async function post(path,data){
 const controller=typeof AbortController==='function'?new AbortController():null
 const timer=controller?setTimeout(()=>controller.abort(),9000):null
 try{
  const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller?.signal})
  if(!res.ok)throw Error(String(res.status))
  return await res.json()
 }finally{if(timer!==null)clearTimeout(timer)}
}
const shapes={
 phone:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 18h2',
 screen:'M3 4h18v13H3ZM8 21h8m-4-4v4',
 play:'M6 4v16l13-8Z',pause:'M8 5v14M16 5v14',
 next:'M5 5v14l11-7ZM19 5v14',prev:'M19 5v14L8 12ZM5 5v14',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 sound:'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6m3-9q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
 list:'M3 6h17M3 12h9m-9 6h9m4-7v9l6-4.5Z',
 add:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19 19 5',
 refresh:'M20 9a8 8 0 1 0 0 6M20 4v5h-5',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 cast:'M3 8V5h18v14h-6M3 11q8 0 8 8M3 15q4 0 4 4M3 19h.1',
 stars:'M10 3Q10 12 2 13q8 1 8 9 1-8 8-9-7-1-8-10ZM19 2v6m-3-3h6'
}
export function icon(el,k){
 const filled=['play','prev','next'].includes(k)
 el.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(k==='pause'?4:1.8)+'"><path d="'+shapes[k]+'"/></svg>'
}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i))
export function node(tag,txt='',cls=''){
 const e=document.createElement(tag);e.textContent=txt;e.className=cls;return e
}
export function button(k,title,fn){
 const el=node('button');icon(el,k);el.setAttribute('aria-label',title);el.title=title;el.onclick=fn;return el
}
export function rows(container,items,send,queue=false,append=false){
 if(!append)container.replaceChildren()
 items.forEach((item,i)=>{
  const {uid,id,title,channel}=item
  const row=node('div','','row'),pick=node('button','','pick')
  const art=node('img');art.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';art.alt='';art.loading='lazy'
  const meta=node('span');meta.append(node('b',title||id),node('small',channel||'YouTube'))
  pick.append(art,meta);pick.onclick=()=>send(queue?{op:'pick',uid}:{...item,op:'load'})
  row.append(pick)
  if(queue){
   if(i)row.append(button('up','เลื่อนขึ้น',()=>send({op:'move',uid,by:-1})))
   if(i<items.length-1)row.append(button('down','เลื่อนลง',()=>send({op:'move',uid,by:1})))
   row.append(button('close','ลบออกจากคิว',()=>send({op:'remove',uid})))
  }else row.append(button('add','เพิ่มในคิว',()=>send({...item,op:'add'})))
  container.append(row)
 })
}
export const phase=s=>({idle:'ยังไม่มีวิดีโอ',loading:'กำลังโหลด…',playing:'กำลังเล่น',paused:'หยุดชั่วคราว',ended:'เล่นจบแล้ว',blocked:'แตะเล่นบนจอนี้',error:[101,150].includes(s.error)?'คลิปนี้ไม่อนุญาตให้เล่นแบบฝัง ลองเลือกคลิปอื่น':'เล่นไม่ได้ ลองเลือกคลิปอื่น ('+s.error+')'})[s.phase]||''
export function controls(s,send){
 const toggle=$('play')
 if(toggle.dataset.state!==String(!!s.playing)){
  toggle.dataset.state=String(!!s.playing)
  icon(toggle,s.playing?'pause':'play')
  toggle.setAttribute('aria-label',s.playing?'หยุดชั่วคราว':'เล่น')
 }
 toggle.onclick=()=>send({op:s.playing?'pause':'play'})
 toggle.disabled=!s.now&&!s.queue.length
 $('next').disabled=!s.queue.length
 $('prev').disabled=!s.now
 for(const op of ['prev','next','mute'])$(op).onclick=()=>send({op})
 icon($('mute'),s.muted?'mute':'sound')
 $('mute').setAttribute('aria-label',s.muted?'เปิดเสียง':'ปิดเสียง')
 $('position').textContent=time(s.position)
 $('duration').textContent=time(s.duration)
 for(const op of ['seek','volume']){
  const el=$(op)
  if(el.dataset.drag!=='yes'){
   el.max=op==='seek'?s.duration||1:100
   el.value=op==='seek'?s.position:s.volume
  }
  el.disabled=op==='seek'&&!s.duration
  el.oninput=()=>el.dataset.drag='yes'
  el.onchange=()=>{el.dataset.drag='';send({op,value:+el.value})}
  el.onblur=()=>el.dataset.drag=''
 }
}
