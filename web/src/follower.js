// The lead owns the queue, shuffle and repeat. Follow the resolved clip
// instead of replaying commands that can choose different items per screen.
export function follower(model,apply,position) {
  const s=model.s
  let previous=null, lastCorrection=0, saved=null
  function pause() {
    if(s.now && s.playing)apply(model.dispatch({op:'pause'}))
  }
  return (group,now=Date.now())=>{
    if(group?.role!=='follower'){
      if(saved){
        pause()
        Object.assign(s,saved)
        saved=previous=null
        apply('volume')
      }
      return
    }
    if(!saved)saved={volume:s.volume,muted:s.muted}
    const track=group.track
    if(!group.live || !track){
      pause()
      previous=null
      return
    }
    const fresh=!previous||previous.id!==track.id||previous.rev!==track.rev||s.now?.id!==track.id
    const soundChanged=s.muted!==track.muted||s.volume!==track.volume
    s.muted=track.muted
    s.volume=track.volume
    if(fresh){
      model.dispatch({op:'load',link:track.id})
      Object.assign(s.now,{title:track.title,channel:track.channel,start:track.position})
      s.position=track.position
      s.playing=track.playing
      previous=track
      lastCorrection=now
      apply('load')
      return
    }
    if(soundChanged)apply('volume')
    const changed=track.playing!==previous.playing
    previous=track
    if(!track.playing)pause()
    if(s.phase==='error'||s.phase==='blocked')return
    const current=position()
    const tolerance=track.playing?1.4:0.45
    if(Number.isFinite(current)&&Math.abs(current-track.position)>tolerance&&
       (changed||now-lastCorrection>1800)&&s.phase!=='loading'){
      s.position=track.position
      lastCorrection=now
      apply('seek')
    }
    if(track.playing && !s.playing && s.phase!=='ended')apply(model.dispatch({op:'play'}))
  }
}
