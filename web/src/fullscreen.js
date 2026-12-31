// Keep the player in its original DOM position so switching sizes never reloads
// the YouTube iframe or interrupts a tab being captured for EQ.
export function setupFullscreen(doc) {
  const frame = doc.getElementById('frame')
  const button = doc.getElementById('full')
  const back = doc.getElementById('exitWindow')
  const active = () => doc.fullscreenElement || doc.webkitFullscreenElement
  let expanded = false
  let pending = false

  function fitWindow(on) {
    if (expanded === on) return
    expanded = on
    doc.documentElement.classList.toggle('window-player', on)
    if (back) back.hidden = !on
    if (!active()) (on ? back : button)?.focus({preventScroll:true})
  }

  async function toggle() {
    if (pending) return
    if (expanded) return fitWindow(false)
    pending = true
    try {
      if (active()) {
        const leave = doc.exitFullscreen || doc.webkitExitFullscreen
        if (leave) await leave.call(doc)
        return
      }
      // Request synchronously during the user's click or keypress.
      if (frame.requestFullscreen) {
        await frame.requestFullscreen({navigationUI:'hide'})
      } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen()
      } else {
        fitWindow(true)
      }
    } catch {
      if (!active()) fitWindow(true)
    } finally {
      pending = false
    }
  }

  button.onclick = toggle
  if (back) back.onclick = () => fitWindow(false)
  doc.addEventListener('webkitfullscreenerror', e => {
    if (e.target === frame && !active()) fitWindow(true)
  })
  doc.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.isComposing ||
        e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    if (e.key === 'Escape' && expanded && !active()) {
      fitWindow(false)
      return
    }
    if ((e.code !== 'KeyF' && e.key !== 'f') || e.target?.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return
    if (!active() && !expanded && !button.getClientRects().length) return
    e.preventDefault()
    toggle()
  })
}
