import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {isGamePage, load, resources, save, validateURL} from './electron/settings.mjs'
import {startServer} from './play.mjs'

test('only launcher and local career URLs are eligible for desktop IPC', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'rugby-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const {server, url} = await startServer({port:0, dir})
  t.after(() => server.close())
  assert.equal(validateURL(server, url), url)
  assert.throws(() => validateURL(server, url.replace('127.0.0.1', 'localhost')))
  assert.ok(isGamePage(url, url))
  for (const id of [randomUUID(), 'legacy']) {
    for (const suffix of ['', '&resume=1']) {
      const page = url + '?slot=' + id + suffix
      assert.ok(isGamePage(page, url))
      assert.equal((await fetch(page)).status, 200)
    }
  }
  for (const page of ['https://example.org/play', url.replace('/play','/api/career'),
    url + '?slot=legacy&slot=legacy', url + '?slot=../', url + '?slot=legacy&resume=0',
    url + '?slot=legacy&other=1', url + '?resume=1', 'invalid']) {
    assert.equal(isGamePage(page, url), false, page)
  }
})

test('installed game loads its own local-game outside the archive', () => {
  const packaged = join(tmpdir(), 'Rugby Manager', 'resources')
  const dev = join(tmpdir(), 'source')
  for (const installed of [true,false]) {
    const {game} = resources(installed, packaged, dev)
    assert.equal(fileURLToPath(game), join(installed ? packaged : dev,'local-game','play.mjs'))
  }
})

test('preferences survive restarts without copying careers or trusting bad settings', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rugby-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const file = join(dir, 'display.json')
  writeFileSync(file, '{broken')
  assert.equal(load(file).zoom, 100)
  save(file, {zoom: 250, muted:true, fullscreen:true, views:{career:'private','srm-view-tab':'stats'}})
  assert.deepEqual(load(file).views, {'srm-view-tab':'stats'})
  assert.equal(load(file).fullscreen, true)
  assert.equal(load(file).muted, true)
  assert.equal(load(file).zoom, 100)
})
