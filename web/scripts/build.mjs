import {build} from 'esbuild'
import {existsSync,readFileSync as read,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
for(const dir of ['.openai','server','drizzle'])mkdirSync('dist/'+dir,{recursive:true})
for(const f of ['.openai/hosting.json','drizzle/0000_rooms.sql','drizzle/0001_screen_pairs.sql'])if(f!=='.openai/hosting.json'||existsSync(f))copyFileSync(f,'dist/'+f)
const assets={}
for(const [file,mime] of Object.entries({'index.html':'text/html','eq.html':'text/html','remote.html':'text/html','style.css':'text/css','ui.css':'text/css','manifest.webmanifest':'application/manifest+json','sky.svg':'image/svg+xml','icon.svg':'image/svg+xml','beam.png':'image/png'})){
 const route=file==='index.html'?'/':file==='eq.html'?'/eq':file==='remote.html'?'/remote':'/'+file
 assets[route]=[mime,read('assets/'+file,file.endsWith('png')?'base64':'utf8')]
}
for(const apk of ['Beam-1.8-Android.apk','Beam-1.9-Android.apk','Beam-1.9.1-Android.apk','Beam-1.9.2-Android.apk']){
 if(existsSync('assets/'+apk))assets['/'+apk]=['application/vnd.android.package-archive',read('assets/'+apk,'base64')]
}
for(const name of ['catalog','screen','phone','eq']){
 const out=await build({entryPoints:['src/'+name+'.js'],bundle:true,minify:true,target:'es2019',charset:'utf8',write:false,platform:'browser'})
 const f=out.outputFiles[0]
 assets['/'+name+'.js']=['text/javascript',name==='catalog'?gzipSync(f.contents).toString('base64'):f.text]
}
writeFileSync('dist/server/index.js',read('src/relay.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';\n'+read('src/worker.js','utf8'))
