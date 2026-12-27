// Test double only. Production loads YouTube's official IFrame API.
window.YT = {
  Player: class {
    constructor(id, opts) {
      this.events = opts.events
      this.t = 0
      this.v = 75
      this.m = false
      this.state = -1
      setTimeout(() => this.events.onReady(), 5)
    }
    change(state) {
      this.state = state
      this.events.onStateChange({ data: state })
    }
    loadVideoById({ videoId, startSeconds }) {
      this.id = videoId
      this.t = startSeconds
      if (videoId === 'EEEEEEEEEEE') this.events.onError({ data: 150 })
      else if (videoId === 'FFFFFFFFFFF') this.events.onAutoplayBlocked()
      else this.change(1)
    }
    cueVideoById({ videoId, startSeconds }) {
      this.id = videoId
      this.t = startSeconds
      this.change(5)
    }
    getVideoData() {
      return { video_id: this.id }
    }
    getDuration() {
      return 240
    }
    getCurrentTime() {
      return this.t
    }
    getPlayerState() {
      return this.state
    }
    playVideo() {
      this.change(1)
    }
    pauseVideo() {
      this.change(2)
    }
    stopVideo() {
      this.state = -1
    }
    seekTo(t) {
      this.t = t
    }
    setVolume(v) {
      this.v = v
    }
    getVolume() {
      return this.v
    }
    mute() {
      this.m = true
    }
    unMute() {
      this.m = false
    }
    isMuted() {
      return this.m
    }
  },
}
window.onYouTubeIframeAPIReady()
