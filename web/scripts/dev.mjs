import {createServer} from 'node:http'
import {database} from './sqlite.mjs'
import './build.mjs'
const {default:worker}=await import('../dist/server/index.js')
const DB=database()
const arg=(key,def)=>process.argv.includes(key)?process.argv[process.argv.indexOf(key)+1]:def
createServer(async(req,res)=>{
 try{
 const chunks=[]
 for await(const c of req)chunks.push(c)
 const r=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),{DB,YOUTUBE_API_KEY:process.env.YOUTUBE_API_KEY})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch(err){console.error(err.message);res.writeHead(500);res.end()}
}).listen(Number(arg('--port',process.env.PORT||4173)),arg('--host','0.0.0.0'))
