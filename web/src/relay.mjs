// A display owns one room. Pairing and control capabilities are separate bearer credentials.
const hex=()=>crypto.randomUUID().replaceAll('-','')
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
const idOK=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s)
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
const deny=()=>reply({error:'invalid'},403)
const pairedTTL=30*86400000
const ops=new Set(['offer','eq','load','add','play','pause','seek','volume','mute','prev','next','remove','pick','move','shuffle','repeat','holdSkip'])
export function clean(c){
 if(!c||!ops.has(c.op))return null
 const r={op:c.op}
 if(c.op==='offer'){
  if(!idOK(c.call)||typeof c.sdp!=='string'||c.sdp.length>12000||!c.sdp.startsWith('v=0')||!c.sdp.includes('m=application ')||/m=(audio|video) /.test(c.sdp))return null
  return {op:c.op,call:c.call,sdp:c.sdp}
 }
 if(c.op==='eq'){
  if(!Number.isSafeInteger(c.rev)||!Array.isArray(c.levels)||c.levels.length!==3||!c.levels.every(v=>Number.isInteger(v)&&Math.abs(v)<=6))return null
  return {op:c.op,rev:c.rev,levels:c.levels}
 }
 if(['load','add'].includes(c.op)){
  if(typeof c.id!=='string'||!/^[a-zA-Z0-9_-]{11}$/.test(c.id))return null
  r.link=c.id
  r.start=Number.isInteger(c.start)&&c.start>=0&&c.start<=604800?c.start:0
  r.title=typeof c.title==='string'?c.title.slice(0,150):''
  r.channel=typeof c.channel==='string'?c.channel.slice(0,80):''
 }
 if(['volume','seek'].includes(c.op)){
  if(!Number.isFinite(c.value)||c.value<0||c.value>(c.op==='volume'?100:604800))return null
  r.value=c.value
 }
 if(['move','pick','remove'].includes(c.op)){
  if(typeof c.uid!=='string'||!/^[0-9a-f-]{36}$/.test(c.uid))return null
  r.uid=c.uid
  if(c.op==='move'){if(Math.abs(c.by)!==1||typeof c.by!=='number')return null;r.by=c.by}
 }
 if(['next','holdSkip'].includes(c.op)&&Number.isSafeInteger(c.rev))r.rev=c.rev
 return r
}
// Only the paired browser can request metadata. The key stays in the Worker.
async function searchVideos(b,apiKey) {
 const q=typeof b.q==='string'?b.q.trim():''
 const cursor=b.cursor??''
 if(!q||q.length>500||typeof cursor!=='string'||cursor.length>512||
    !['date','relevance'].includes(b.order))return reply({error:'invalid'},400)
 const url=new URL('https://www.googleapis.com/youtube/v3/search')
 url.search=new URLSearchParams({part:'snippet',type:'video',q,order:b.order,maxResults:'25',
  fields:'nextPageToken,items(id/videoId,snippet(title,channelTitle,liveBroadcastContent))'})
 if(cursor)url.searchParams.set('pageToken',cursor)
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),6500)
 try{
  const result=await fetch(url,{redirect:'error',signal:controller.signal,headers:{'X-Goog-Api-Key':apiKey}})
  if(!result.ok)return reply({error:'unavailable'},503)
  const data=await result.json()
  const items=[]
  const seen=new Set()
  const decode=text=>String(text||'').slice(0,300).replace(/&(amp|lt|gt|quot|#39);/g,(_,key)=>
   ({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[key]))
  for(const item of data.items||[]){
   const id=item.id?.videoId
   if(typeof id!=='string'||!/^[\w-]{11}$/.test(id)||seen.has(id))continue
   seen.add(id)
   items.push({id,title:decode(item.snippet?.title),channel:decode(item.snippet?.channelTitle),
    live:item.snippet?.liveBroadcastContent==='live'})
  }
  return reply({items,next:data.nextPageToken!==cursor?data.nextPageToken||'':''})
 }catch{return reply({error:'unavailable'},503)}
 finally{clearTimeout(timer)}
}
// Forward only the current video and transport state. Room, WebRTC and queue
// data are private to their original display.
function screenGroup(row,now,display=false){
 if(!row.peer)return null
 const role=row.lead===row.id?'lead':'follower'
 const live=now-row.peerSeen<35000
 const peer=JSON.parse(row.peerState)
 const group={role,live,label:row.peerLabel.slice(-4),peer:row.peer,sound:!!row.sound,
  phase:['blocked','error','playing','loading','paused','ended'].includes(peer?.phase)?peer.phase:'idle'}
 if(display&&role==='follower'&&live&&peer?.dual===1){
  group.track=null
  if(peer.now && typeof peer.now.id==='string' && /^[\w-]{11}$/.test(peer.now.id)){
   const elapsed=peer.phase==='playing'?Math.min(4,Math.max(0,now-row.peerSeen)/1000):0
   group.track={
    id:peer.now.id,rev:Number.isSafeInteger(peer.rev)?peer.rev:0,
    title:typeof peer.now.title==='string'?peer.now.title.slice(0,150):'',
    channel:typeof peer.now.channel==='string'?peer.now.channel.slice(0,80):'',
    position:Math.min(604800,Math.max(0,Number(peer.position)||0)+elapsed),
    playing:peer.playing===true && ['playing','loading'].includes(peer.phase),
    volume:Math.max(0,Math.min(100,Number(peer.volume)||0)), muted:!group.sound||!!peer.muted
   }
  }
 }
 return group
}
export async function relay(req,db,path,apiKey){
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return deny()
 const max=path==='sync'?160000:path==='remote'?16000:4096
 if(Number(req.headers.get('content-length'))>max)return deny()
 const buf=await req.text()
 if(new TextEncoder().encode(buf).length>max)return deny()
 let b
 try{b=JSON.parse(buf)}catch{return deny()}
 if(!idOK(b?.key))return deny()
 const key=await digest(b.key)
 const now=Date.now()
 const q=(sql,...a)=>db.prepare(sql).bind(...a)
 const rate=async n=>{
  const ip=req.headers.get('cf-connecting-ip')||'unknown'
  const tag=await digest(ip+'|'+path+'|'+Math.floor(now/60000))
  const a=await q('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(k) DO UPDATE SET attempts=attempts+1 RETURNING attempts',tag,now+120000).first()
  return a.attempts<=n
 }
 if(path==='new'){
  if(!await rate(30))return reply({error:'slow'},429)
  const id=hex(),invite=hex(), hashed=await digest(invite)
  await db.batch([q('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE seen<? OR (guest IS NULL AND seen<?) LIMIT 50)',now-pairedTTL,now-1800000),q('DELETE FROM limits WHERE until<?',now)])
  for(let i=0;i<4;i++){
   const code=String(10000000+crypto.getRandomValues(new Uint32Array(1))[0]%90000000)
   const r=await q("INSERT OR IGNORE INTO rooms (id,code,owner,invite,seen,state) VALUES(?,?,?,?,?,'{}')",id,code,key,hashed,now).run()
   if(r.meta.changes)return reply({id,code,invite})
  }
  return reply({error:'busy'},503)
 }
 if(path==='join'){
  if(!await rate(16))return reply({error:'slow'},429)
  if(idOK(b.id)&&idOK(b.invite)){
   const a=await q('UPDATE rooms SET guest=?, waiting=NULL WHERE id=? AND invite=? AND (guest IS NULL OR guest=?) AND seen>? RETURNING id',key,b.id,await digest(b.invite),key,now-35000).first()
   return a?reply({id:a.id}):deny()
  }
  if(typeof b.code!=='string'||!/^\d{8}$/.test(b.code))return deny()
  const a=await q('UPDATE rooms SET waiting=?, requested=? WHERE code=? AND guest IS NULL AND seen>? AND (waiting IS NULL OR waiting=? OR requested<?) RETURNING id',key,now,b.code,now-35000,key,now-45000).first()
  return a?reply({id:a.id,waiting:true,check:key.slice(-4).toUpperCase()}):deny()
 }
 if(!idOK(b.id))return deny()
 const id=b.id
 const a=await q(`SELECT r.*,p.lead,p.sound,peer.id AS peer,peer.code AS peerLabel,
   peer.seen AS peerSeen,peer.state AS peerState FROM rooms r
   LEFT JOIN screen_pairs p ON r.id=p.lead OR r.id=p.follower
   LEFT JOIN rooms peer ON peer.id=CASE WHEN r.id=p.lead THEN p.follower ELSE p.lead END
   WHERE r.id=? AND r.seen>? AND (r.guest IS NOT NULL OR r.seen>?)`,id,now-pairedTTL,now-1800000).first()
 if(!a)return deny()
// Link two independently approved guests. One conditional insert rules out
// races, chains and loops. Neither display receives the other room's key.
 if(path==='link'){
  if(a.guest!==key||!idOK(b.other?.id)||!idOK(b.other?.key)||b.other.id===id)return deny()
  const second=await digest(b.other.key)
  const result=await q(`INSERT INTO screen_pairs(lead,follower)
    SELECT l.id,f.id FROM rooms l,rooms f
    WHERE l.id=? AND l.guest=? AND f.id=? AND f.guest=?
    AND l.seen>? AND f.seen>? AND json_extract(l.state,'$.dual')=1 AND json_extract(f.state,'$.dual')=1
    AND NOT EXISTS (SELECT 1 FROM screen_pairs WHERE lead IN (l.id,f.id) OR follower IN (l.id,f.id))`,
    id,key,b.other.id,second,now-35000,now-35000).run()
  if(!result.meta.changes)return reply({error:'pair'},409)
  return reply({ok:true})
 }
 if(path==='unlink'){
  if(a.guest!==key&&a.owner!==key)return deny()
  await q('DELETE FROM screen_pairs WHERE lead=? OR follower=?',id,id).run()
  return reply({ok:true})
 }
 if(path==='sound'){
  if(a.guest!==key||typeof b.on!=='boolean'||!idOK(b.other))return deny()
  const result=await q('UPDATE screen_pairs SET sound=? WHERE lead=? AND follower=?',b.on?1:0,id,b.other).run()
  return result.meta.changes?reply({ok:true}):deny()
 }
 if(path==='search'){
  if(a.guest!==key)return deny()
  if(!apiKey)return reply({error:'disabled'},503)
  if(!await rate(10))return reply({error:'slow'},429)
  return searchVideos(b,apiKey)
 }
 if(path==='remote'){
  if(a.waiting===key&&a.requested>now-45000)return reply({waiting:true})
  if(a.guest!==key)return deny()
  const live=now-a.seen<35000
  if(b.command){
   const c=clean(b.command)
   if(!c||!idOK(b.nonce)||!live)return reply({error:'command'},409)
   await q('INSERT OR IGNORE INTO events(room,at,nonce,command) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND guest=?) AND (SELECT count(*) FROM events WHERE room=?)<120',id,now,b.nonce,JSON.stringify(c),id,key,id).run()
  }
  return reply({live,group:screenGroup(a,now),search:!!apiKey,label:a.code.slice(-4),state:live?JSON.parse(a.state):{}})
 }
 if(a.owner!==key)return deny()
 if(path==='resume'){
  if(!a.guest)return deny()
  await db.batch([q('DELETE FROM events WHERE room=?',id),q("UPDATE rooms SET seen=?,state='{}' WHERE id=? AND owner=?",now,id,key)])
  return reply({paired:true,label:a.code.slice(-4)})
 }
 if(path==='end'){
  await q('DELETE FROM rooms WHERE id=? AND owner=?',id,key).run()
  return reply({ok:true})
 }
 if(path!=='sync')return deny()
 if(a.waiting&&b.decision&&b.decision===a.waiting.slice(-4).toUpperCase()){
  await q('UPDATE rooms SET guest=?,waiting=NULL WHERE id=? AND waiting=? AND requested>? AND guest IS NULL',b.allow===true?a.waiting:null,id,a.waiting,now-45000).run()
 }
 const state=b.state?JSON.stringify(b.state):a.state
 const writes=[]
 if(now-a.seen>10000)writes.push(q('DELETE FROM events WHERE room=? AND at<?',id,now-20000))
 if(b.ack>0&&Number.isSafeInteger(b.ack))writes.push(q('DELETE FROM events WHERE room=? AND seq<=?',id,b.ack))
 if(state!==a.state||now-a.seen>10000)writes.push(q('UPDATE rooms SET seen=?,state=? WHERE id=?',now,state,id))
 if(writes.length)await db.batch(writes)
 const events=a.guest?(await q('SELECT seq,nonce,command FROM events WHERE room=? AND seq>? AND at>? ORDER BY seq LIMIT 30',id,Number.isSafeInteger(b.after)?b.after:0,now-20000).all()).results:[]
 return reply({group:screenGroup(a,now,true),paired:!!a.guest,check:a.waiting&&a.requested>now-45000?a.waiting.slice(-4).toUpperCase():null,events})
}
