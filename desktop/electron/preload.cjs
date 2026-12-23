/* eslint-disable @typescript-eslint/no-require-imports */
const {contextBridge, ipcRenderer} = require('electron')

// An ephemeral origin gets a fresh storage area every launch. Carry over
// presentation preferences only; career data belongs to the save service.
if (process.isMainFrame && location.pathname === '/play') {
  const initial = ipcRenderer.sendSync('rm:views')
  if (initial) {
    for (const [key, value] of Object.entries(initial)) localStorage.setItem(key, value)
    let previous = JSON.stringify(initial)
    function flush() {
      const views = Object.fromEntries(Object.keys(localStorage)
        .filter(key => /^(srm-view-|rugby-view-|rugby-last-manager$)/.test(key))
        .map(key => [key, localStorage.getItem(key)]))
      const next = JSON.stringify(views)
      if (next !== previous) {
        ipcRenderer.send('rm:save-views', views)
        previous = next
      }
    }
    setInterval(flush, 1500)
    window.addEventListener('pagehide', flush)
    contextBridge.exposeInMainWorld('rugbyDesktop', {
      getSettings: () => ipcRenderer.invoke('rm:settings'),
      setFullscreen: value => ipcRenderer.invoke('rm:settings', {fullscreen:value}),
      setZoom: percent => ipcRenderer.invoke('rm:settings', {zoom:percent}),
      setMuted: value => ipcRenderer.invoke('rm:settings', {muted:value}),
      openSettings: () => ipcRenderer.invoke('rm:menu')
    })
  }
}
