const $ = selector => document.querySelector(selector)
const { action, listen } = window.launcher
const orb = $('#orb')
const pin = location.hash === '#pin'
if (pin) {
  document.body.className = 'pin'
  $('main').hidden = true
  orb.hidden = false
  $('#orb img').draggable = false
  orb.onclick = () => action('open')
} else {
  let start, moved
  orb.onpointerdown = event => {
    orb.setPointerCapture(event.pointerId)
    start = event
    moved = false
    action('dragStart')
  }
  orb.onpointermove = event => {
    if (!start) return
    if (Math.hypot(event.screenX - start.screenX, event.screenY - start.screenY) > 4) moved = true
    if (moved) action('drag')
  }
  orb.onlostpointercapture = () => {
    start = null
    action('dragEnd')
  }
  orb.onclick = event => { if (!moved || !event.detail) action('open') }
}
for (let i = 1; i <= 9; i++) $('#key').add(new Option('F' + i))
$('#key').onchange = event => action('key', event.target.value)
for (const button of document.querySelectorAll('[data-act]'))
  button.onclick = () => action(button.dataset.act)
$('form').onsubmit = event => {
  event.preventDefault()
  action('copy', $('input').value)
  $('form button').textContent = 'Copied'
}
$('input').oninput = () => { $('form button').textContent = 'Copy link' }
listen(state => {
  const playing = state.mode === 'play'
  orb.hidden = !playing
  $('main').hidden = playing
  for (const id of ['loading', 'offline', 'menu']) $('#' + id).hidden = state.mode !== id
  $('#orb img').hidden = state.fps
  $('#orb span').textContent = state.fps ? state.rate + ' FPS' : ''
  $('#key').value = state.key
  for (const key of ['full', 'potato', 'fps', 'leave', 'pin'])
    $('[data-act=' + key + ']').setAttribute('aria-pressed', String(state[key]))
  if (state.wayland) {
    $('[data-act=pin]').disabled = true
    $('[data-act=pin]').textContent = 'Desktop button unavailable on Wayland'
  }
  if (!playing) $('[data-act=resume]').textContent = 'Resume  ·  ' + state.key
})
