// Isolated world. No IPC API is exposed to the site.
const { ipcRenderer } = require('electron')
ipcRenderer.on('unlock', () => document.exitPointerLock())
window.addEventListener('mouseout', event => {
  if (event.isTrusted && !event.relatedTarget && !document.pointerLockElement)
    ipcRenderer.send('edge')
})
let frame
ipcRenderer.on('measure', (_, enabled) => {
  cancelAnimationFrame(frame)
  if (!enabled) return
  let start = performance.now()
  let count = 0
  function tick(now) {
    count++
    if (now - start >= 1000) {
      ipcRenderer.send('rate', Math.round(count * 1000 / (now - start)))
      start = now
      count = 0
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
})
