const valid=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s)
export function read(name,store=localStorage){
 try{const v=JSON.parse(store.getItem(name));return valid(v?.id)&&valid(v?.key)?{id:v.id,key:v.key}:null}catch{return null}
}
export function save(name,value,store=localStorage){
 try{if(value===null)store.removeItem(name);else store.setItem(name,JSON.stringify(value));return true}catch{return false}
}
export function recent(store=localStorage){
 try{return JSON.parse(store.getItem('beamRecent')||'[]').filter(v=>valid(v.id)&&valid(v.key)&&Number.isFinite(v.at)&&typeof v.name==='string').slice(0,8)}catch{return []}
}
export function remember(target,label,store=localStorage){
 const rows=recent(store),old=rows.find(v=>v.id===target.id)
 const row={id:target.id,key:target.key,at:Date.now(),name:old?.name||'Beam · '+(label||target.id.slice(-4))}
 save('beamRecent',[row,...rows.filter(v=>v.id!==target.id)].slice(0,8),store)
 save('beamRoom',{id:target.id,key:target.key},store)
}
export function forget(id,store=localStorage){
 if(read('beamRoom',store)?.id===id)save('beamRoom',null,store)
 save('beamRecent',recent(store).filter(v=>v.id!==id),store)
}
