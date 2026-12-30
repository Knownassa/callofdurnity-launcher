const { app, BrowserWindow, WebContentsView, session, ipcMain, shell, screen, clipboard } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { origin, destination, invite, position } = require('./policy')

app.commandLine.appendSwitch('force_high_performance_gpu')
app.enableSandbox()
const local = name => path.join(__dirname, name)
const secure = { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true }
const prefs = { key: 'F2', potato: false, leave: true, fps: false, pin: false, x: .98, y: .15 }
const file = path.join(app.getPath('userData'), 'controls.json')
function save() {
  try { fs.writeFileSync(file, JSON.stringify(prefs)) }
  catch (error) { console.warn(error.message) }
}

app.whenReady().then(() => {
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    for (const key of Object.keys(prefs))
      if (typeof saved[key] === typeof prefs[key]) prefs[key] = saved[key]
  } catch { /* first launch */ }

  const wayland = process.platform === 'linux' &&
    Boolean(process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland')
  const isolated = session.fromPartition('persist:game')
  const win = new BrowserWindow({
    width: 1200, height: 760, minWidth: 480, minHeight: 460,
    frame: false, fullscreen: true, backgroundColor: '#12162b', icon: local('icon.png'),
    webPreferences: { ...secure, session: isolated, preload: local('game.js'),
      backgroundThrottling: false, devTools: false }
  })
  const game = win.webContents
  isolated.setPermissionCheckHandler((wc, permission, url) =>
    wc === game && destination(url) === 'game' && ['pointerLock', 'fullscreen'].includes(permission))
  isolated.setPermissionRequestHandler((wc, permission, reply, details) =>
    reply(wc === game && details.isMainFrame && destination(wc.getURL()) === 'game' &&
      ['pointerLock', 'fullscreen'].includes(permission)))
  isolated.on('will-download', event => event.preventDefault())
  function external(url) {
    if (destination(url) === 'browser') shell.openExternal(url).catch(console.warn)
  }
  game.on('will-navigate', (event, url) => {
    if (destination(url) !== 'game') {
      event.preventDefault()
      external(url)
    }
  })
  game.on('will-redirect', (event, url, inPlace, main) => {
    if (main && destination(url) !== 'game') {
      event.preventDefault()
      external(url)
    }
  })
  game.setWindowOpenHandler(({ url }) => {
    if (destination(url) !== 'deny') shell.openExternal(url).catch(console.warn)
    return { action: 'deny' }
  })

  const panel = new WebContentsView({ webPreferences: { ...secure, preload: local('bridge.js') } })
  win.contentView.addChildView(panel)
  panel.setBackgroundColor('#00000000')
  const ui = panel.webContents
  ui.on('will-navigate', event => event.preventDefault())
  ui.setWindowOpenHandler(() => ({ action: 'deny' }))
  let mode = 'loading', rate = 0, pin, drag, ready = false
  function draw() {
    if (win.isDestroyed()) return
    const [width, height] = win.getContentSize()
    panel.setBounds(mode === 'play'
      ? { ...position(prefs.x, prefs.y, width, height), width: 52, height: 52 }
      : { x: 0, y: 0, width, height })
    ui.send('state', { ...prefs, mode, rate, wayland, full: win.isFullScreen() })
  }
  function scale() {
    if (!ready) return
    if (!prefs.potato) return game.disableDeviceEmulation()
    const [width, height] = win.getContentSize()
    // Smaller desktop viewport, scaled back to fill the native surface.
    game.enableDeviceEmulation({
      screenPosition: 'desktop', screenSize: { width, height },
      viewPosition: { x: 0, y: 0 }, deviceScaleFactor: 1,
      viewSize: { width: Math.ceil(width * .75), height: Math.ceil(height * .75) },
      scale: 4 / 3
    })
  }
  function menu() {
    if (mode !== 'play') return
    mode = 'menu'
    game.setAudioMuted(true)
    game.send('unlock')
    draw()
    ui.focus()
  }
  function resume() {
    mode = 'play'
    draw()
    game.setAudioMuted(false)
    game.focus()
  }
  function toggle() {
    if (mode === 'menu') resume()
    else menu()
  }
  for (const wc of [game, ui]) {
    wc.on('before-input-event', (event, input) => {
      if (input.code === prefs.key || input.code === 'F11') {
        event.preventDefault()
        if (input.type !== 'keyDown' || input.isAutoRepeat) return
        if (input.code === 'F11') win.setFullScreen(!win.isFullScreen())
        else toggle()
      }
    })
  }
  win.on('blur', () => { if (prefs.leave) menu() })
  ipcMain.on('edge', event => {
    if (event.sender !== game || !prefs.leave || win.isDestroyed()) return
    // Entering the button also leaves the web view. Check native bounds.
    const b = win.getContentBounds(), p = screen.getCursorScreenPoint()
    if (p.x <= b.x || p.y <= b.y || p.x >= b.x + b.width - 1 || p.y >= b.y + b.height - 1) menu()
  })
  ipcMain.on('rate', (event, value) => {
    if (event.sender === game && prefs.fps && mode === 'play') {
      rate = value
      draw()
    }
  })
  function syncPin() {
    if (wayland || !prefs.pin || win.isFocused()) {
      pin?.destroy()
      pin = undefined
    } else if (!pin) {
      pin = new BrowserWindow({ width: 52, height: 52, frame: false, show: false,
        resizable: false, alwaysOnTop: true, skipTaskbar: true,
        webPreferences: { ...secure, preload: local('bridge.js') } })
      pin.webContents.on('will-navigate', event => event.preventDefault())
      pin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      pin.loadFile(local('index.html'), { hash: 'pin' })
      pin.showInactive()
    }
  }
  win.on('blur', syncPin)
  win.on('focus', syncPin)
  win.on('resize', () => { draw(); scale() })
  win.on('closed', () => {
    pin?.destroy()
    if (!ui.isDestroyed()) ui.close()
    app.quit()
  })

  ipcMain.on('action', (event, name, value) => {
    if (event.sender === pin?.webContents && name === 'open') {
      win.show()
      win.focus()
      menu()
      return
    }
    if (event.sender !== ui || event.senderFrame !== ui.mainFrame) return
    switch (name) {
      case 'quit': return app.quit()
      case 'retry': return load()
      case 'open': return menu()
      case 'resume': return resume()
      case 'full': return win.setFullScreen(!win.isFullScreen())
      case 'copy': {
        const link = invite(value)
        if (link) clipboard.writeText(link)
        return
      }
      case 'dragStart':
        drag = { ...screen.getCursorScreenPoint(), bounds: panel.getBounds() }
        return
      case 'drag': {
        if (!drag || mode !== 'play') return
        const p = screen.getCursorScreenPoint()
        const [w, h] = win.getContentSize()
        const clamp = n => Math.min(1, Math.max(0, n))
        prefs.x = clamp((drag.bounds.x + p.x - drag.x) / (w - 52))
        prefs.y = clamp((drag.bounds.y + p.y - drag.y) / (h - 52))
        draw()
        return
      }
      case 'dragEnd': drag = undefined; if (mode === 'play') game.focus(); break
      case 'key': if (/^F[1-9]$/.test(value)) prefs.key = value; break
      case 'leave': prefs.leave = !prefs.leave; break
      case 'pin': prefs.pin = !prefs.pin; syncPin(); break
      case 'potato': prefs.potato = !prefs.potato; scale(); break
      case 'fps': prefs.fps = !prefs.fps; game.send('measure', prefs.fps); break
      default: return
    }
    save()
    draw()
  })

  function offline() {
    if (win.isDestroyed()) return
    ready = false
    mode = 'offline'
    draw()
  }
  function load() {
    mode = 'loading'
    draw()
    game.loadURL(origin).catch(offline)
  }
  game.on('render-process-gone', offline)
  game.on('did-fail-load', (_, code, description, url, main) => {
    if (main && code !== -3) offline()
  })
  game.on('did-finish-load', () => {
    if (mode === 'offline' || destination(game.getURL()) !== 'game') return
    ready = true
    scale()
    game.send('measure', prefs.fps)
    if (mode === 'menu' || (prefs.leave && !win.isFocused())) {
      mode = 'play'
      menu()
    } else resume()
  })
  ui.loadFile(local('index.html')).then(load)
})
