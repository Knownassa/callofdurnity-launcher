(() => {
  if (location.origin !== 'https://callofdurniti.com' || window !== top) return
  const command = action => window.__TAURI_INTERNALS__.invoke('controls', {action})

  // Install before the game registers capture listeners. With the menu closed,
  // leave the original wheel event and its default action entirely intact.
  let popup
  addEventListener('wheel', event => {
    if (!popup || popup.hidden) return
    event.stopImmediatePropagation()
  }, {capture:true, passive:true})

  // Some game dialogs put the scrollable list beside a static preview.
  // Only help over dead space, never replace native scrolling or game input.
  addEventListener('wheel', event => {
    if (!popup?.hidden || document.pointerLockElement || event.defaultPrevented ||
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    const target = event.target
    if (!(target instanceof Element) || target.closest('input,select,textarea,canvas,[contenteditable]')) return
    const panel = target.closest('.st-shell,.pzp-card,.sc-panel,.card,.rr,.lb,.rm-sheet,.updating')
    if (!panel) return
    const scrollable = el => el.scrollHeight > el.clientHeight + 1 &&
      /^(auto|scroll)$/.test(getComputedStyle(el).overflowY)
    for (let el = target; el; el = el.parentElement) {
      if (scrollable(el)) return
      if (el.scrollWidth > el.clientWidth + 1 && /^(auto|scroll)$/.test(getComputedStyle(el).overflowX)) return
    }
    const candidates = [...panel.querySelectorAll(
      '.st-rows,.pzp-side,.sbody,.cbody,.rbody,.cxbody,.hlines,.cl-table,.rm-rail,.box'
    )].filter(scrollable)
    if (candidates.length !== 1) return
    const list = candidates[0]
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientHeight : 1
    const before = list.scrollTop
    setTimeout(() => {
      if (popup.hidden && !event.defaultPrevented && list.isConnected && list.scrollTop === before)
        list.scrollTop += event.deltaY * units
    })
  }, {passive:true})

  document.addEventListener('DOMContentLoaded', async () => {
    // Centering an overflowing flex column can put the first line above scrollTop 0.
    const alignment = document.createElement('style')
    alignment.textContent = '.pzp-card .pzp-side { justify-content: flex-start !important; justify-content: safe center !important }'
    document.head.append(alignment)
    const host = document.createElement('div')
    const root = host.attachShadow({mode:'closed'})
    root.innerHTML = `<style>
:host { all:initial; position:fixed; inset:0; z-index:2147483647; pointer-events:none;
  color-scheme:dark; color:#fafafa; font:15px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;
  user-select:none; -webkit-user-select:none }
* { box-sizing:border-box }
[hidden] { display:none!important }
button,input,select { font:inherit; color:inherit; border:none; background:none; min-width:0 }
button,summary,select,input[type=checkbox] { cursor:pointer }
button:focus-visible,input:focus-visible,summary:focus-visible,select:focus-visible { outline:2px solid #83bfff; outline-offset:2px }
button { font-weight:550; border-radius:10px; padding:9px 12px }
button:hover,summary:hover { background:#ffffff12 }
button:active { opacity:.72 }
#bar { position:absolute; inset:0 0 auto; display:flex; align-items:center; height:32px; z-index:2;
  background:#18191dfc; border-bottom:1px solid #ffffff16; pointer-events:auto; font-size:12px }
#handle { flex:1; line-height:31px; padding-left:14px; cursor:move; touch-action:none; color:#d3d4da; white-space:nowrap; overflow:hidden }
#bar button { width:40px; height:31px; padding:0; font-size:16px; border-radius:0 }
#bar [data-window=quit]:hover { background:#bf3641 }
#orb { pointer-events:auto; position:absolute; width:52px; height:52px; padding:0; touch-action:none;
  background:#1c1d22; border:1px solid #ffffff36; border-radius:18px; color:#63f9c4; font-size:12px }
#orb b { display:block; font-size:34px; line-height:1; transform:translateY(6px) }
main { position:absolute; inset:32px 0 0; display:flex; background:#080a105c; pointer-events:auto;
  padding:8px 10px; overflow:auto; overscroll-behavior:contain; touch-action:pan-y }
section { margin:auto; flex:none; width:min(368px,100%); padding:18px; border-radius:22px;
  background:#1c1c1e; border:1px solid #ffffff1a; animation:appear .15s ease-out }
@keyframes appear { from { opacity:0; transform:translateY(5px) } }
h1 { font-size:23px; letter-spacing:-.5px; margin:0 }
p { color:#bcbcc4; font-size:13px; margin:4px 0 14px }
.primary { width:100%; background:#0967d9; padding:11px; font-size:16px }
.primary:hover { background:#1672e0 }
.group { margin-top:12px; background:#2c2c2e; border-radius:14px }
label,summary { display:flex; gap:8px; align-items:center; justify-content:space-between; min-height:43px; padding:7px 12px }
label+label { border-top:1px solid #ffffff17 }
label { cursor:pointer }
input[type=checkbox] { appearance:none; -webkit-appearance:none; background:#56565b; width:44px; height:26px;
  flex:none; margin:0; padding:3px; border-radius:20px; transition:background .14s }
input[type=checkbox]::after { content:''; display:block; height:20px; width:20px; border-radius:50%; background:white; transition:transform .14s }
input:checked { background:#30ae5a }
input:checked::after { transform:translateX(18px) }
label:has(:disabled) { opacity:.55 }
select { background:#404044; padding:4px 7px; border-radius:7px }
summary { list-style:none; border-radius:14px }
summary::-webkit-details-marker { display:none }
summary::after { content:'›'; font-size:20px; color:#aeaeb2 }
details[open] summary::after { transform:rotate(90deg) }
form { display:flex; gap:4px; padding:4px 10px 10px }
form button { color:#76baff; flex:none }
form input,#link { border-radius:9px; background:#19191c; padding:8px; width:100%; user-select:text; -webkit-user-select:text }
[data-act=quit] { margin-top:10px; width:100%; color:#ff827a }
@media (max-height:600px) {
  section { padding:12px 14px }
  label,summary { min-height:36px; padding:5px 10px }
  .group { margin-top:8px }
  p { margin-bottom:8px }
}
@media (prefers-reduced-motion:reduce) { * ,*::after { animation:none!important; transition:none!important } }
</style>
<div id="bar" hidden>
 <div id="handle">Durniti Desktop</div>
 <button data-window="minimize" title="Minimize">−</button>
 <button data-window="maximize" title="Maximize or restore">□</button>
 <button data-window="full" title="Toggle fullscreen (F11)">⛶</button>
 <button data-window="quit" title="Close">×</button>
</div>
<button id="orb" aria-label="Open launcher"><b>⌃</b><span></span></button>
<main hidden>
<section role="dialog" aria-modal="true" aria-labelledby="title">
<h1 id="title">Game menu</h1>
<p><span id="audio"></span> Live matches keep running.</p>
<button data-act="resume" class="primary">Resume</button>
<div class="group">
<label>Fullscreen<input role="switch" type="checkbox" data-act="full"></label>
<label>Potato mode · 960×540<input role="switch" type="checkbox" data-act="potato"></label>
<label>Show FPS<input role="switch" type="checkbox" data-act="fps"></label>
<label id="gpuRow" hidden><span id="gpuText">Graphics card · next launch</span><select id="gpu"></select></label>
<label id="flickerRow" hidden><span id="flickerText">Stop flickering · next launch</span><input role="switch" type="checkbox" id="flicker"></label>
</div>
<div class="group">
<label>Release mouse<select id="key"></select></label>
<label>Mute and open on leave<input role="switch" type="checkbox" data-act="leave"></label>
<label><span id="pinText">Desktop button</span><input role="switch" type="checkbox" data-act="pin"></label>
</div>
<details class="group"><summary>Invite a friend</summary>
<form><input required maxlength="6" pattern="[a-zA-Z0-9]{1,6}" placeholder="Room code" aria-label="Room code"><button>Copy link</button></form>
<input id="link" hidden readonly aria-label="Invite link">
</details>
<button data-act="quit">Quit launcher</button>
</section>
</main>
`
    document.documentElement.append(host)
    const $ = selector => root.querySelector(selector)
    const menu = $('main'), orb = $('#orb')
    popup = menu
    let drag, frame, mode='full'
    const bar = $('#bar')
    const handle = $('#handle')
    let moving
    // Reveal without a hit-test strip over the game. Keep visible in the launcher menu.
    addEventListener('pointermove', e => {
      if (!menu.hidden || moving || drag) return
      if (bar.hidden && e.clientY > 8) return
      if (document.pointerLockElement || e.clientY > 32) bar.hidden = true
      else if (!e.buttons && e.clientY <= (mode==='full' ? 3 : 8)) bar.hidden = false
    }, {passive:true})
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) bar.hidden = true
    })
    handle.onpointerdown = e => {
      if (e.button !== 0) return
      moving = [e.clientX, e.clientY]
      handle.setPointerCapture(e.pointerId)
    }
    handle.onpointermove = e => {
      if (!moving || Math.hypot(e.clientX-moving[0], e.clientY-moving[1]) < 3) return
      moving = null
      if (mode !== 'full') command('drag')
    }
    handle.onlostpointercapture = () => { moving = null }
    handle.onpointercancel = handle.onlostpointercapture
    handle.ondblclick = () => $('[data-window=maximize]').click()
    for (const control of root.querySelectorAll('[data-window]')) {
      control.setAttribute('aria-label', control.title)
      control.onclick = async () => {
        const action = control.dataset.window
        if (action === 'full') return button('full').click()
        if (await command(action) && action === 'maximize') {
          mode = 'normal'
          paint()
        }
      }
    }
    const settings = {x:.97,y:.18,leave:true,key:'F2',fps:false,pin:false}
    const store = 'knownassa.desktop.v1'
    try {
      const saved = JSON.parse(localStorage.getItem(store))
      for (const k in settings)
        if (typeof saved?.[k] === typeof settings[k]) settings[k] = saved[k]
    } catch {}
    function save() {
      try {localStorage.setItem(store, JSON.stringify(settings))} catch {}
    }
    function place() {
      orb.style.left = settings.x * Math.max(0,innerWidth-52)+'px'
      orb.style.top = settings.y * Math.max(0,innerHeight-52)+'px'
    }
    addEventListener('resize',place)
    place()
    const button = name => $('[data-act='+name+']')
    function paint() {
      for (const k of ['leave','fps','pin','potato','full'])
        button(k).checked = settings[k] ?? (mode === (k==='potato'?'small':k))
      button('resume').textContent = 'Resume · '+settings.key
    }
    function measure() {
      cancelAnimationFrame(frame)
      $('#orb b').hidden = settings.fps
      $('#orb span').textContent = settings.fps ? '…' : ''
      if (!settings.fps) return
      let then = performance.now(), n = 0
      function tick(now) {
        n++
        if (now-then>=1000) {
          $('#orb span').textContent = Math.round(n*1000/(now-then))+' FPS'
          n=0
          then=now
        }
        frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
    }
    function openMenu() {
      document.exitPointerLock?.()
      if (!menu.hidden) return
      menu.hidden=false
      bar.hidden=false
      menu.scrollTop=0
      orb.hidden=true
      $('#audio').textContent='Checking audio…'
      command('mute').catch(()=>false).then(ok=>{
        $('#audio').textContent=ok?'Muted.':'Native mute unavailable. Audio may continue.'
      })
      button('resume').focus({preventScroll:true})
    }
    function resume() {
      menu.hidden=true
      bar.hidden=true
      orb.hidden=false
      command('sound')
      command('hide')
      window.focus()
    }
    addEventListener('keydown',e=>{
      if (e.code===settings.key || e.code==='F11') {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.repeat) return
        if (e.code==='F11') button('full').click()
        else if (menu.hidden) openMenu()
        else resume()
      } else if (!menu.hidden && e.target!==host) e.stopImmediatePropagation()
    }, true)
    for (const type of ['keydown','keyup','mousedown','mouseup','click','pointerdown','pointerup'])
      root.addEventListener(type,e=>e.stopPropagation())
    orb.onpointerdown=e=>{
      drag={x:e.clientX,y:e.clientY,dx:e.clientX-orb.offsetLeft,dy:e.clientY-orb.offsetTop}
      orb.setPointerCapture(e.pointerId)
    }
    orb.onpointermove=e=>{
      if (!drag || (!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)) return
      drag.moved=true
      const clamp=v=>Math.max(0,Math.min(1,v))
      settings.x=clamp((e.clientX-drag.dx)/Math.max(1,innerWidth-52))
      settings.y=clamp((e.clientY-drag.dy)/Math.max(1,innerHeight-52))
      place()
    }
    orb.onpointerup=()=>{ if (drag?.moved) save(); else openMenu(); drag=null }
    orb.onpointercancel=()=>{drag=null}
    orb.onclick=e=>{if (!e.detail) openMenu()}
    addEventListener('launcher-blur',()=>{
      moving=null
      if (menu.hidden) bar.hidden=true
      if (settings.leave) openMenu()
      if (settings.pin) command('pin')
    })
    addEventListener('launcher-focus',()=>command('hide'))
    document.addEventListener('mouseleave',e=>{
      if (e.isTrusted && settings.leave && !document.pointerLockElement && !drag) openMenu()
    })
    for(let i=1;i<10;i++) $('#key').add(new Option('F'+i))
    $('#key').value=settings.key
    $('#key').onchange=e=>{settings.key=e.target.value;save();paint()}
    for(const k of ['leave','fps','pin']) button(k).onclick=()=>{
      settings[k]=!settings[k]
      if(k==='fps') measure()
      save()
      paint()
    }
    for(const k of ['full','potato']) button(k).onclick=async()=>{
      const target=k==='full'?'full':'small'
      const next=mode===target?'normal':target
      if (await command(next)) mode=next
      paint()
    }
    button('quit').onclick=()=>command('quit')
    button('resume').onclick=resume
    $('form').onsubmit=async e=>{
      e.preventDefault()
      const code=$('form input').value.toUpperCase()
      if (!/^[A-Z0-9]{1,6}$/.test(code)) return
      const link=$('#link')
      link.hidden=false
      link.value='https://callofdurniti.com/?room='+code
      link.select()
      link.scrollIntoView({block:'nearest'})
      try {await navigator.clipboard.writeText(link.value);$('form button').textContent='Copied'}
      catch { $('form button').textContent='Copy manually' }
    }
    $('form input').oninput=()=>{$('#link').hidden=true;$('form button').textContent='Copy link'}
    $('details').ontoggle = () => {
      if ($('details').open) $('form').scrollIntoView({block:'nearest'})
    }
    paint()
    measure()
    // Linux only: other systems report no flicker setting, so the rows stay hidden.
    const graphics = change => window.__TAURI_INTERNALS__.invoke('graphics',
      {choice:null, flicker:null, ...change})
    graphics().then(([cards, chosen, flicker]) => {
      if (flicker === null) return
      const fix = $('#flicker')
      let fixed = flicker
      fix.checked = fixed
      $('#flickerRow').hidden = false
      fix.onchange = async () => {
        try {
          fixed = (await graphics({flicker:fix.checked}))[2]
          $('#flickerText').textContent = 'Saved · restart to apply'
        } catch {
          $('#flickerText').textContent = 'Could not save the setting'
        }
        fix.checked = fixed
      }
      if (!cards.length) return
      const select = $('#gpu')
      select.add(new Option('Automatic','auto'))
      for (const [id, name] of cards) select.add(new Option(name, id))
      select.value = chosen
      $('#gpuRow').hidden = false
      let saved = chosen
      select.onchange = async () => {
        try {
          saved = (await graphics({choice:select.value}))[1]
          $('#gpuText').textContent = 'Saved · restart to apply'
        } catch {
          $('#gpuText').textContent = 'Could not save the card'
        }
        select.value = saved
      }
    }).catch(()=>{})
    if (!(await command('ready'))) {
      settings.pin=false
      button('pin').disabled=true
      $('#pinText').textContent='Desktop button unavailable on Wayland'
      paint()
    }
  },{once:true})
})()
