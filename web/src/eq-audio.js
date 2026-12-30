// The EQ runs in a second window, so its output is never part of the input tab.
export const captureOptions = {
  video: {displaySurface:'browser', frameRate:{ideal:1,max:2}},
  audio: {suppressLocalAudioPlayback:true,echoCancellation:false,noiseSuppression:false,autoGainControl:false},
  selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude',surfaceSwitching:'exclude',systemAudio:'exclude'
}

export const validLevels = values =>
  Array.isArray(values) && values.length===3 && values.every(v=>Number.isInteger(v)&&Math.abs(v)<=6)

export function verifyInput(stream,handle,origin){
  const [video]=stream.getVideoTracks()
  const [audio]=stream.getAudioTracks()
  const selected=video?.getCaptureHandle?.()
  if(!handle||video?.readyState!=='live'||video.getSettings().displaySurface!=='browser'||
     selected?.handle!==handle||selected?.origin!==origin)throw Error('wrongTab')
  if(audio?.readyState!=='live')throw Error('noAudio')
  if(audio.getSettings().suppressLocalAudioPlayback===false)throw Error('duplicate')
  return {video,audio}
}

export function createEQ(context,input){
  const bands=[['lowshelf',180],['peaking',1000],['highshelf',4200]].map(([type,hz])=>{
    const filter=context.createBiquadFilter()
    filter.type=type
    filter.frequency.value=hz
    filter.Q.value=0.8
    filter.gain.value=0
    return filter
  })
  // Keep flat EQ at unity. Catch peaks when a band is boosted.
  const limiter=context.createDynamicsCompressor()
  limiter.threshold.value=0
  limiter.knee.value=0
  limiter.ratio.value=20
  limiter.attack.value=0.002
  limiter.release.value=0.12
  const nodes=[input,...bands,limiter]
  nodes.forEach((node,i)=>node.connect(nodes[i+1]||context.destination))
  return {
    set(levels){
      if(!validLevels(levels))return
      const now=context.currentTime
      bands.forEach((filter,i)=>{
        const gain=filter.gain
        if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now)
        else gain.cancelScheduledValues(now)
        gain.setTargetAtTime(levels[i],now,0.012)
      })
    },
    disconnect(){for(const node of nodes)node.disconnect()}
  }
}

export function routeTab({context,stream,handle,origin,onStop}){
  let graph,closed=false
  function stop(reason){
    if(closed)return
    closed=true
    graph?.disconnect()
    for(const track of stream.getTracks())track.stop()
    context.close().catch(()=>{})
    onStop(reason)
  }
  try{
    const {video,audio}=verifyInput(stream,handle,origin)
    // getDisplayMedia requires a video track. No frame is rendered, read or sent.
    video.enabled=false
    video.addEventListener('capturehandlechange',()=>{
      try{verifyInput(stream,handle,origin)}catch{stop('wrongTab')}
    })
    for(const track of [video,audio])track.addEventListener('ended',()=>stop('ended'))
    context.addEventListener('statechange',()=>{
      if(context.state!=='running')stop('interrupted')
    })
    graph=createEQ(context,context.createMediaStreamSource(stream))
    return {stop,set:graph.set}
  }catch(e){stop(e.message);return null}
}
