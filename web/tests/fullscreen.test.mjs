import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setupFullscreen} from '../src/fullscreen.js'

function display(){
  const events={}, classes=new Set()
  let focus
  const els={
    frame:{}, full:{focus(){focus='full'},getClientRects:()=>[{}]},
    exitWindow:{hidden:true,focus(){focus='exit'}}
  }
  const doc={
    getElementById:id=>els[id], addEventListener:(name,fn)=>events[name]=fn,
    documentElement:{classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name)}}}
  }
  setupFullscreen(doc)
  const key=(details={})=>events.keydown({key:'f',preventDefault(){},...details})
  return {...els,doc,events,key,focus:()=>focus,expanded:()=>classes.has('window-player')}
}

test('native fullscreen asks to hide browser UI inside the click and exits on F',async()=>{
  const {frame,full,doc,key,expanded}=display()
  let options
  frame.requestFullscreen=opts=>{options=opts;doc.fullscreenElement=frame;return Promise.resolve()}
  doc.exitFullscreen=()=>{doc.fullscreenElement=null}
  const click=full.onclick()
  assert.deepEqual(options,{navigationUI:'hide'})
  await click
  assert.equal(doc.fullscreenElement,frame)
  key()
  assert.equal(doc.fullscreenElement,null)
  assert.equal(expanded(),false)
})
test('blocked or missing fullscreen API uses an escapable window view and restores focus',async()=>{
  for (const blocked of [true,false]){
    const {frame,full,exitWindow,expanded,key,focus}=display()
    if(blocked)frame.requestFullscreen=async()=>{throw Error('denied')}
    await full.onclick()
    assert.ok(expanded())
    assert.equal(focus(),'exit')
    assert.equal(exitWindow.hidden,false)
    key({key:'Escape'})
    assert.equal(expanded(),false)
    assert.equal(focus(),'full')
    await full.onclick()
    exitWindow.onclick()
    assert.equal(expanded(),false)
    assert.equal(exitWindow.hidden,true)
  }
})
test('WebKit uses its own API and handles asynchronous denial',async()=>{
  const {doc,frame,full,events,expanded}=display()
  frame.webkitRequestFullscreen=()=>{doc.webkitFullscreenElement=frame}
  doc.webkitExitFullscreen=()=>{doc.webkitFullscreenElement=null}
  await full.onclick()
  assert.equal(doc.webkitFullscreenElement,frame)
  await full.onclick()
  assert.equal(doc.webkitFullscreenElement,null)
  events.webkitfullscreenerror({target:frame})
  assert.ok(expanded())
})
test('shortcuts respect Mac browser commands, input, key repeat, Thai layout and pending requests',async()=>{
  const {frame,key,full}=display()
  let calls=0,resolve
  frame.requestFullscreen=()=>{calls++;return new Promise(r=>{resolve=r})}
  for(const detail of [{ctrlKey:true,metaKey:true},{shiftKey:true,metaKey:true},{repeat:true},
    {isComposing:true},{target:{tagName:'INPUT'}},{target:{isContentEditable:true}}])key(detail)
  assert.equal(calls,0)
  key({key:'ด',code:'KeyF'})
  await full.onclick()
  assert.equal(calls,1)
  resolve()
})
