const origin = 'https://callofdurniti.com'
function destination(raw) {
  try {
    const u = new URL(raw)
    if (u.username || u.password || !['http:', 'https:'].includes(u.protocol)) return 'deny'
    return u.origin === origin ? 'game' : 'browser'
  } catch {
    return 'deny'
  }
}
function invite(code) {
  return /^[a-z0-9]{1,6}$/i.test(code) ? origin + '/?room=' + code.toUpperCase() : ''
}
function position(x, y, width, height) {
  return {
    x: Math.round(Math.max(0, width - 52) * Math.min(1, Math.max(0, x))),
    y: Math.round(Math.max(0, height - 52) * Math.min(1, Math.max(0, y)))
  }
}
module.exports = { origin, destination, invite, position }
