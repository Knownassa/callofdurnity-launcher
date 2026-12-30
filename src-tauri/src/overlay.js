(() => {
  if (location.origin !== 'https://callofdurniti.com' || window !== top) return
  const command = action => window.__TAURI_INTERNALS__.invoke('controls', {action})
  document.addEventListener('DOMContentLoaded', async () => {
    const host = document.createElement('div')
    const root = host.attachShadow({mode:'closed'})
    root.innerHTML = `<style>
* { box-sizing:border-box }
:host { all:initial; margin:0; color:#f4f6ff; font:15px system-ui,sans-serif; user-select:none }
[hidden] { display:none!important }
main { height:100vh; display:grid; place-items:center; background:#080c1ac9; overflow:auto }
section { width:min(388px,96vw); background:#14192c; padding:26px; border:1px solid #363d54; border-radius:22px; box-shadow:0 16px 70px #0006 }
header,label,.row,form { display:flex; align-items:center; gap:10px }
label { justify-content:space-between }
header { color:#63f9c4; font:bold 12px monospace; letter-spacing:2px }
header b { width:36px }
h1 { margin:18px 0 4px; letter-spacing:-1px }
p { color:#bec6de; margin:0 0 20px; font-size:14px }
button,select,input { color:inherit; font:inherit; border:0; border-radius:10px; padding:12px; background:#252c44; margin:4px 0; min-width:0 }
button { width:100%; cursor:pointer; font-weight:600; font-size:14px }
button:hover,summary:hover { background:#35405e }
.primary,.primary:hover { background:#63f9c4; color:#101728; font-size:16px }
button[aria-pressed=true] { color:#63f9c4; box-shadow:inset 0 0 0 1px currentColor }
button:disabled { color:#aaa }
summary { cursor:pointer; padding:12px 6px; border-bottom:1px solid #32394e }
[data-act=quit] { background:transparent; color:#ffa699; margin-top:12px }
#orb { margin:0; padding:0; width:52px; height:52px; background:#12162b; border:2px solid #63f9c4; border-radius:16px; touch-action:none; display:grid; place-items:center; color:#63f9c4; font:bold 14px monospace }
#orb img { width:42px; pointer-events:none }
#orb span:empty { display:none }

:host { position:fixed; inset:0; z-index:2147483647; pointer-events:none }
main,#orb { pointer-events:auto }
#orb { position:absolute; font-size:14px }
#orb b { font-size:36px; transform:translateY(6px) }
#link { width:100% }
</style>
<button id="orb" aria-label="Open launcher"><b>⌃</b><span></span></button>
<main hidden>
<section>
<header><b>⌃</b> DURNITI &nbsp; / &nbsp; DESKTOP</header>
<div id="menu">
<h1>Game menu</h1>
<p><span id="audio"></span> Live matches keep running.</p>
<button data-act="resume" class="primary">Resume</button>
<div class="row"><button data-act="full">Fullscreen</button><button data-act="potato">Potato · 960×540</button></div>
<details><summary>Settings</summary>
<label>Release mouse <select id="key"></select></label>
<button data-act="leave">Mute and open on blur or mouse leave</button>
<button data-act="fps">FPS estimate</button>
<button data-act="pin">Desktop button while away</button>
</details>
<details><summary>Invite a friend</summary>
<form><input required maxlength="6" pattern="[a-zA-Z0-9]{1,6}" placeholder="Room code" aria-label="Room code"><button>Copy link</button></form><input id="link" hidden readonly aria-label="Invite link">
</details>
</div>
<button data-act="quit">Quit launcher</button>
</section>
</main>
`
    document.documentElement.append(host)
    const $ = selector => root.querySelector(selector)
    const menu = $('main'), orb = $('#orb')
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
    let drag, frame, mode='full'
    const button = name => $('[data-act='+name+']')
    function paint() {
      for (const k of ['leave','fps','pin','potato','full'])
        button(k).setAttribute('aria-pressed', String(settings[k] ?? (mode === (k==='potato'?'small':k))))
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
      orb.hidden=true
      $('#audio').textContent='Checking audio…'
      command('mute').catch(()=>false).then(ok=>{
        $('#audio').textContent=ok?'Muted.':'Native mute unavailable. Audio may continue.'
      })
      button('resume').focus()
    }
    function resume() {
      menu.hidden=true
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
    for (const type of ['keydown','keyup','mousedown','mouseup','click','wheel','pointerdown','pointerup'])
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
      try {await navigator.clipboard.writeText(link.value);$('form button').textContent='Copied'}
      catch { $('form button').textContent='Copy manually' }
    }
    $('form input').oninput=()=>{$('#link').hidden=true;$('form button').textContent='Copy link'}
    paint()
    measure()
    if (!(await command('ready'))) {
      settings.pin=false
      button('pin').disabled=true
      button('pin').textContent='Desktop button unavailable on Wayland'
      paint()
    }
  },{once:true})
})()
