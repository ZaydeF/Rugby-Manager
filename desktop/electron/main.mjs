import {app, BrowserWindow, Menu, dialog, ipcMain, screen} from 'electron'
import {join, resolve} from 'node:path'
import {isGamePage, load, resources, save, settings, validateURL} from './settings.mjs'

app.setName('Rugby Manager')
app.setAppUserModelId('nz.rugbymanager.desktop')
let window, server
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!window || window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => server?.close())
  app.whenReady().then(launch).catch(error => {
    dialog.showErrorBox('Rugby Manager could not start', error.message)
    app.quit()
  })
}

async function launch() {
  const paths = resources(app.isPackaged, process.resourcesPath, resolve(import.meta.dirname, '../..'))
  const {startServer} = await import(paths.game)
  const running = await startServer({port: 0})
  server = running.server
  const url = validateURL(server, running.url)
  const file = join(app.getPath('userData'), 'display.json')
  const prefs = load(file)
  const area = screen.getPrimaryDisplay().workAreaSize
  let timer
  function persist() {
    clearTimeout(timer)
    try { save(file, prefs) } catch (error) { console.error('Display settings:', error.message) }
  }
  function remember() {
    if (!window.isFullScreen() && !window.isMinimized()) {
      prefs.maximized = window.isMaximized()
      if (!prefs.maximized) [prefs.width, prefs.height] = window.getSize()
    }
    clearTimeout(timer)
    timer = setTimeout(persist, 300)
  }

  Menu.setApplicationMenu(null)
  window = new BrowserWindow({
    show: false, title: 'Rugby Manager', backgroundColor: '#091629', icon: paths.icon,
    minWidth: 960, minHeight: 600,
    width: Math.min(area.width, prefs.width), height: Math.min(area.height, prefs.height),
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'), partition: 'rugby-local',
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, webviewTag: false, zoomFactor: prefs.zoom / 100
    }
  })
  const wc = window.webContents
  const trusted = event => event.sender === wc && event.senderFrame === wc.mainFrame &&
    isGamePage(event.senderFrame?.url, url)
  wc.session.setPermissionRequestHandler((_wc, _permission, done) => done(false))
  wc.session.setPermissionCheckHandler(() => false)
  wc.setWindowOpenHandler(() => ({action: 'deny'}))
  function guard(event, target) {
    if (!isGamePage(event.url ?? target, url)) event.preventDefault()
  }
  wc.on('will-navigate', guard)
  wc.on('will-redirect', guard)
  wc.on('will-attach-webview', e => e.preventDefault())
  wc.on('page-title-updated', e => e.preventDefault())
  wc.setAudioMuted(prefs.muted)

  function display() {
    return {fullscreen: prefs.fullscreen, zoom: prefs.zoom, muted: prefs.muted}
  }
  function apply(patch) {
    if (typeof patch?.fullscreen === 'boolean') {
      prefs.fullscreen = patch.fullscreen
      window.setFullScreen(prefs.fullscreen)
    }
    if (Number.isInteger(patch?.zoom)) {
      prefs.zoom = Math.min(150, Math.max(75, patch.zoom))
      wc.setZoomFactor(prefs.zoom / 100)
    }
    if (typeof patch?.muted === 'boolean') {
      prefs.muted = patch.muted
      wc.setAudioMuted(prefs.muted)
    }
    persist()
    return display()
  }
  function menu() {
    Menu.buildFromTemplate([
      {label: 'Fullscreen', accelerator:'F11', type:'checkbox', checked:prefs.fullscreen,
        click: () => apply({fullscreen:!prefs.fullscreen})},
      {label: 'Interface size · ' + prefs.zoom + '%', submenu: [75,85,90,100,110,125,150].map(zoom =>
        ({label:zoom+'%', type:'radio', checked:prefs.zoom===zoom, click:()=>apply({zoom})}))},
      {label: 'Mute game audio', type:'checkbox', checked:prefs.muted, click:()=>apply({muted:!prefs.muted})},
      {type:'separator'},
      {label:'Restore defaults', click:()=>apply({fullscreen:false, zoom:100, muted:false})},
      {label:'Exit Rugby Manager', accelerator:'Alt+F4', click:()=>window.close()}
    ]).popup({window})
  }
  ipcMain.on('rm:views', event => {event.returnValue = trusted(event) ? prefs.views : null})
  ipcMain.on('rm:save-views', (event, views) => {
    if (trusted(event)) { prefs.views = settings({views}).views; persist() }
  })
  ipcMain.handle('rm:settings', (event, patch) => trusted(event) ? (patch ? apply(patch) : display()) : null)
  ipcMain.handle('rm:menu', event => { if (trusted(event)) menu() })
  wc.on('before-input-event', (event, key) => {
    if (key.type !== 'keyDown' || key.isAutoRepeat) return
    if (key.key === 'F11' || (key.alt && key.key === 'Enter')) apply({fullscreen:!prefs.fullscreen})
    else if (key.control && key.key === ',') menu()
    else if (key.control && ['+', '=', '-', '0'].includes(key.key))
      apply({zoom: key.key === '0' ? 100 : prefs.zoom + (key.key === '-' ? -5 : 5)})
    else return
    event.preventDefault()
  })
  wc.on('context-menu', (_e, params) => {
    if (!params.isEditable && !params.selectionText) menu()
    else Menu.buildFromTemplate([{role:'cut'}, {role:'copy'}, {role:'paste'}, {role:'selectAll'}]).popup({window})
  })
  window.on('resize', remember)
  window.on('close', persist)
  window.on('enter-full-screen', () => {prefs.fullscreen = true; persist()})
  window.on('leave-full-screen', () => {prefs.fullscreen = false; persist()})
  await window.loadURL(url)
  if (prefs.maximized) window.maximize()
  if (prefs.fullscreen) window.setFullScreen(true)
  window.show()
}
