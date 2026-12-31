export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path.startsWith('/api/'))return relay(req,env.DB,path.slice(5),env.YOUTUBE_API_KEY)
  if(path==='/Beam-1.9.2-Android.apk'&&!Object.hasOwn(assets,path)&&['GET','HEAD'].includes(req.method)){
   return Response.redirect('https://raw.githubusercontent.com/poommyroboticcamera-netizen/YTRemote/8c0710d5868cd3e2df94aa91d6d5eb78322852de/Beam-1.9.2-Android.apk',302)
  }
  if(path==='/Beam-1.8-Android.apk'&&!Object.hasOwn(assets,path)&&['GET','HEAD'].includes(req.method)){
   return Response.redirect('https://raw.githubusercontent.com/poommyroboticcamera-netizen/YTRemote/270793fc1ad38ea23838c3663ac5e52ddd91f346/Beam-1.8-Android.apk',302)
  }
  if(['/Beam-1.9-Android.apk','/Beam-1.9.1-Android.apk'].includes(path)&&!Object.hasOwn(assets,path)&&['GET','HEAD'].includes(req.method)){
   return Response.redirect('https://beam-yt-remote.pgt1906.chatgpt.site'+path,302)
  }
  if(!Object.hasOwn(assets,path)||!['GET','HEAD'].includes(req.method))return new Response('Not found',{status:404})
  let [mime,body]=assets[path]
  const apk=mime==='application/vnd.android.package-archive'
  const binary=apk||mime==='image/png'
  if(req.method==='HEAD')body=null
  else if(path==='/catalog.js'||binary){
   const bytes=atob(body),arr=new Uint8Array(bytes.length)
   for(let i=0;i<arr.length;i++)arr[i]=bytes.charCodeAt(i)
   body=binary?arr:new Response(arr).body.pipeThrough(new DecompressionStream('gzip'))
  }
  return new Response(body,{headers:{
   ...(apk?{'content-disposition':'attachment; filename="'+path.slice(1)+'"'}:{}),
   'content-type':mime+(binary?'':'; charset=utf-8'),
   'referrer-policy':'strict-origin-when-cross-origin',
   'x-content-type-options':'nosniff',
   'x-frame-options':'DENY',
   'cache-control':path==='/catalog.js'?'public,max-age=86400':'no-cache'
  }})
 }
}
