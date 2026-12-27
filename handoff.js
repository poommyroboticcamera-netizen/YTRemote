'use strict'
// Short-lived transfers are kept in memory and scoped to the paired device and both LAN addresses.
const { randomBytes } = require('node:crypto')
module.exports = function transfers(clock = Date.now) {
  const grants = new Map()
  function issue(device, ws) {
    const now = clock()
    for (const [id, g] of grants) if (g.until <= now) grants.delete(id)
    let g = grants.get(device.id)
    if (!g || g.until - now < 45000 || g.ip !== ws.ip || g.address !== ws.address) {
      g = { ip: ws.ip, address: ws.address, code: randomBytes(24).toString('hex'), until: now + 120000 }
      grants.set(device.id, g)
    }
    return g.code
  }
  function accept(code, ws) {
    if (typeof code !== 'string' || !/^[a-f0-9]{48}$/.test(code)) return false
    for (const [id, g] of grants) {
      if (g.code !== code || g.ip !== ws.ip || g.address !== ws.address || g.until <= clock()) continue
      grants.delete(id)
      return true
    }
    return false
  }
  return { issue, accept, reset: () => grants.clear() }
}
