import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export function resources(packaged, resourcesPath, root) {
  return {
    game: pathToFileURL(join(packaged ? resourcesPath : root, 'local-game', 'play.mjs')).href,
    icon: join(packaged ? resourcesPath : join(root, 'out', 'icons'), 'icon.png')
  }
}

export function validateURL(server, url) {
  const addr = server.address()
  if (!addr || addr.address !== '127.0.0.1' || !addr.port ||
      String(url) !== 'http://127.0.0.1:' + addr.port + '/play') {
    throw new Error('The game did not start on a private local port.')
  }
  return String(url)
}

const slot = /^(?:legacy|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

export function isGamePage(candidate, base) {
  try {
    const target = new URL(candidate)
    if (target.origin !== new URL(base).origin || target.username || target.password ||
        target.pathname !== '/play') return false
    const params = target.searchParams
    if (!params.size) return true
    if (params.getAll('slot').length !== 1 || !slot.test(params.get('slot'))) return false
    return params.size === 1 || (params.size === 2 && params.get('resume') === '1')
  } catch { return false }
}

export function settings(value) {
  const valid = (n, min, max, fallback) => Number.isInteger(n) && n >= min && n <= max ? n : fallback
  return {
    width: valid(value?.width, 960, 12000, 1440),
    height: valid(value?.height, 600, 8000, 900),
    maximized: value?.maximized !== false,
    fullscreen: value?.fullscreen === true,
    zoom: valid(value?.zoom, 75, 150, 100),
    muted: value?.muted === true,
    views: Object.fromEntries(Object.entries(value?.views || {}).filter(([key, val]) =>
      /^(srm-view-.{1,180}|rugby-last-manager|rugby-view-.{1,180})$/.test(key) &&
      typeof val === 'string' && val.length < 65536).slice(0, 250))
  }
}

export function load(file) {
  try { return settings(JSON.parse(readFileSync(file, 'utf8'))) }
  catch { return settings() }
}

export function save(file, value) {
  writeFileSync(file + '.tmp', JSON.stringify(settings(value)), {mode: 0o600})
  renameSync(file + '.tmp', file)
}
