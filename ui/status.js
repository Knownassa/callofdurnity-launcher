const control = action => window.__TAURI_INTERNALS__.invoke('local', {action})
const retry = document.querySelector('#retry')
let timer
function failed() {
  document.querySelector('h1').textContent = 'Game unavailable'
  document.querySelector('p').textContent = 'Offline or taking too long. Check your connection.'
  retry.hidden = false
}
function wait() {
  clearTimeout(timer)
  document.querySelector('h1').textContent = 'Connecting…'
  document.querySelector('p').textContent = 'Opening Call of Durniti'
  retry.hidden = true
  timer = setTimeout(failed, navigator.onLine ? 25000 : 500)
}
wait()
retry.onclick = () => { wait(); control('retry').catch(failed) }
document.querySelector('#quit').onclick = () => control('quit')
document.querySelector('#back').onpointerdown = e => {
  control(Math.min(e.clientX, e.clientY, innerWidth-e.clientX, innerHeight-e.clientY)<9 ? 'drag' : 'return')
}
