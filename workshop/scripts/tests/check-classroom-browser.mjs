// Run in a disposable folder. Only the loopback classroom server is reachable by the page.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { launchBrowser } from './check-browser-loop.mjs'

const workshop = join(dirname(fileURLToPath(import.meta.url)), '../..')
const cwd = mkdtempSync(join(tmpdir(), 'northbank-browser-'))
const env = {
  ...process.env,
  CODESPACES: 'true',
  CODESPACE_NAME: 'demo',
  GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: 'app.github.dev',
}
const run = (...args) => execFileSync(process.execPath, args, { cwd, env, encoding: 'utf8' })
const origin = 'http://127.0.0.1:5173'
let server, browser
try {
  for (const p of ['activities', 'practice.mjs', 'preview.mjs'])
    cpSync(join(workshop, p), join(cwd, 'workshop', p), { recursive: true })
  for (const n of [1, 2, 3, 4, 5, 6]) {
    run('workshop/practice.mjs', 'start', n)
    if ([1, 2, 6].includes(n)) {
      writeFileSync(
        join(cwd, 'my-work', String(n), 'results.json'),
        JSON.stringify({
          headline: 'The morning update',
          summary: 'Three decisions',
          items: [
            { title: 'A test', action: 'Check', detail: '<b>plain text</b>', evidence: 'Record 1' },
          ],
        }),
      )
      run('workshop/practice.mjs', 'render', n)
    }
  }
  run('my-work/3/friday.mjs', 'first')
  server = spawn(process.execPath, ['workshop/preview.mjs', 'serve'], { env, cwd })
  for (let i = 0; i < 40; i++) {
    if (await fetch(origin + '/health').catch(() => null)) break
    await wait(50)
  }
  assert.equal(server.exitCode, null, '5173 unavailable. Leave the other app intact.')
  assert.equal(await (await fetch(origin + '/health')).text(), 'northbank-preview-v1')
  assert.equal((await fetch(origin + '/my-work/1/memory.md')).status, 404)
  assert.equal((await fetch(origin + '/4/', { method: 'POST' })).status, 403)
  browser = await launchBrowser()
  const page = await browser.newPage(),
    errors = []
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    if (req.url().startsWith(origin + '/') || /^(blob:|data:)/.test(req.url()))
      return req.continue()
    errors.push('Unexpected external request blocked')
    return req.abort()
  })
  page.on('pageerror', (error) => errors.push(error.message))
  const text = (selector) => page.$eval(selector, (node) => node.textContent)
  for (const n of [1, 2, 3, 4, 5, 6]) {
    assert.match(
      run('workshop/preview.mjs', n),
      new RegExp('https://demo-5173.app.github.dev/' + n + '/'),
    )
    const download = await fetch(origin + '/' + n + '/download')
    assert.match(download.headers.get('content-disposition'), /attachment/)
    assert.equal(
      await download.text(),
      readFileSync(join(cwd, 'my-work', String(n), 'index.html'), 'utf8'),
    )
    await page.goto(origin + '/' + n + '/')
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewport({ width, height: 850 })
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Overflow in exercise ${n} at ${width}px`,
      )
    }
    if ([1, 2, 3, 6].includes(n)) {
      await page.click('#toggle')
      assert.equal((await page.$$('details[open]')).length, 0)
      await page.click('#toggle')
      assert((await page.$$('details[open]')).length > 0)
      if (n === 3) {
        assert.equal((await page.$$('a[download]')).length, 2)
        await page.click('button[data-team="1"]')
        assert.equal((await page.$$('details[open]')).length, 1)
        assert.match(await text('details[open]'), /Bookings/)
      }
    }
    console.log('ok: preview, download and widths for ' + n)
  }

  const persisted = () =>
    page.waitForFunction(
      () => document.getElementById('backup')?.textContent.includes('Saved in this Codespace'),
      { timeout: 5000 },
    )
  const stateFile = (n) => readFileSync(join(cwd, 'my-work', String(n), 'session.json'), 'utf8')
  const sessionUrl = origin + '/4/session'
  assert.equal((await fetch(sessionUrl, { method: 'POST', body: '{}' })).status, 403)
  const stale = await browser.newPage()
  await stale.goto(origin + '/4/')
  await page.goto(origin + '/4/')
  const live = await (await fetch(origin + '/4/')).text()
  const key = live.match(/,"([a-f0-9-]{36})"\)<\/script>/)?.[1]
  assert(key)
  const headers = {
    Origin: origin,
    'X-Workshop': key,
    'Content-Type': 'application/json',
    'If-Match': 'new',
  }
  assert.equal(
    (await fetch(sessionUrl, { method: 'POST', headers, body: '{"path":"/tmp/bad"}' })).status,
    400,
  )
  assert.equal(
    (
      await fetch(sessionUrl, {
        method: 'POST',
        headers: { ...headers, Origin: 'https://example.invalid' },
        body: '{}',
      })
    ).status,
    403,
  )
  assert.equal(
    (await fetch(sessionUrl, { method: 'POST', headers, body: 'a'.repeat(62000) })).status,
    413,
  )
  const lists = await page.$$eval('#kind option', (nodes) => nodes.map((n) => n.value))
  assert.equal(lists.length, 7)
  for (const name of lists)
    for (const sample of ['0', '1']) {
      await page.select('#kind', name)
      await page.select('#sample', sample)
      assert.equal((await page.$$('#rows article')).length, 4)
      const source = readFileSync(
        join(cwd, 'workshop/activities/4', sample === '0' ? 'first' : 'next', name + '.csv'),
        'utf8',
      )
      assert((await text('#rows')).includes(source.split('\n')[1].split(',')[0]))
    }
  await page.select('#kind', 'training')
  await page.select('#sample', '0')
  await page.type('#query', 'Nia')
  assert.equal((await page.$$('#rows article')).length, 1)
  await page.click('#rows button')
  await page.select('#filter', 'Open')
  assert.equal((await page.$$('#rows article')).length, 0)
  await page.click('summary')
  await page.type('#name', 'Taylor')
  await page.type('#group', 'Maths')
  await page.$eval('#date', (input) => (input.value = '2026-09-15'))
  await page.click('#new button')
  assert.match(await text('#count'), /5 of 5/)
  const session = await page.createCDPSession()
  await session.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: cwd })
  await page.click('#save')
  const file = join(cwd, 'training.csv')
  await page.waitForFunction(() => document.getElementById('state').textContent.includes('Export'))
  for (let i = 0; i < 50; i++) {
    try {
      if (readFileSync(file).length) break
    } catch {}
    await wait(50)
  }
  assert.match(readFileSync(file, 'utf8'), /Nia Khan,First aid,2026-09-08,Done/)
  await persisted()
  const stored = stateFile(4)
  assert.equal(JSON.parse(stored).data.lists['training-0'].length, 5)
  await page.reload()
  assert.match(await text('#count'), /5 of 5/)
  assert.match(await text('#rows'), /Taylor/)
  await stale.click('#rows button')
  await stale.waitForFunction(() =>
    document.getElementById('backup').textContent.includes('Could not save'),
  )
  assert.equal(stateFile(4), stored)
  await stale.close()
  writeFileSync(file, readFileSync(file, 'utf8').replace('Taylor', 'BrowserOnly'))
  const picker = await page.$('#file')
  await picker.uploadFile(file)
  await page.waitForFunction(() =>
    document.getElementById('rows').textContent.includes('BrowserOnly'),
  )
  await page.click('#rows button')
  assert.equal(stateFile(4), stored)
  assert.doesNotMatch(await (await fetch(origin + '/4/download')).text(), /BrowserOnly|Taylor/)
  await page.click('#save')
  // The second download may still be writing training.csv. Keep the invalid fixture separate.
  const invalid = join(cwd, 'invalid-date.csv')
  writeFileSync(invalid, 'Learner,Course,Due,Status\nTaylor,Maths,2026-02-30,Open')
  await picker.uploadFile(invalid)
  await page.waitForSelector('#error:not(:empty)')
  assert.match(await text('#count'), /5 of 5/)
  console.log('ok: 14 samples, search, status, add, CSV round trip and invalid input')

  assert.equal(stateFile(4), stored)
  console.log(
    'ok: register edits survive refresh, stale tabs are rejected, imports stay in the browser',
  )
  await page.goto(origin + '/5/')
  for (const choice of ['0', '1']) {
    const counts = readFileSync(
      join(cwd, 'workshop/activities/5', choice === '0' ? 'first' : 'next', 'arrivals.csv'),
      'utf8',
    )
    const guests = counts
      .trim()
      .split('\n')
      .slice(1)
      .flatMap((row, i) => Array(Number(row.split(',')[1])).fill(i))
    await page.select('#pattern', choice)
    for (let start = 0; start <= 40; start += 5) {
      // Independent check: allocate sorted arrival times to individual service slots.
      const slots = Array.from({ length: 100 }, (_, i) => i).flatMap((i) =>
        i >= start && i < start + 20 ? [i, i] : [i],
      )
      const begins = guests.map((t) => {
        while (slots[0] < t) slots.shift()
        return slots.shift()
      })
      const wait = Math.max(...begins.map((v, i) => v - guests[i]))
      await page.$eval(
        '#start',
        (input, s) => {
          input.value = s
          input.dispatchEvent(new Event('input'))
        },
        start,
      )
      assert.equal(await text('#wait'), wait + ' min')
      assert.equal(await text('#inside'), begins.filter((t) => t < 60).length + ' / 80')
      assert.equal(
        await text('#slow'),
        String(begins.filter((t, i) => t < 60 && t - guests[i] > 10).length),
      )
    }
  }
  await page.click('#more')
  await page.$eval('#extra', (input) => {
    input.value = 20
    input.dispatchEvent(new Event('input'))
  })
  assert.equal((await page.$$('.guest')).length, 103)
  await page.click('#reset')
  assert.equal(await text('#extraValue'), '0')
  for (const [name, total] of [
    ['Clinic reception', 74],
    ['Contact centre', 76],
    ['Restaurant desk', 78],
  ]) {
    await page.select('#model', name)
    assert.equal((await page.$$('#people i')).length, total)
    await page.select('#pattern', '1')
    assert.equal((await page.$$('#people i')).length, total)
  }
  await page.select('#model', 'Small business')
  assert.match(await text('#outcome'), /£80.*50 places/)
  await page.click('#change')
  assert.match(await text('#outcome'), /£185.*70 places/)
  await page.$eval('#parameters input', (el) => {
    el.value = 10
    el.dispatchEvent(new Event('input'))
  })
  assert.match(await text('#outcome'), /cannot cover/)
  await page.select('#model', 'Project delivery')
  assert.match(await text('#outcome'), /7 days in total/)
  await page.click('#change')
  assert.match(await text('#outcome'), /9 days in total/)
  await persisted()
  await page.reload()
  assert.match(await text('#outcome'), /9 days in total/)
  assert.equal(JSON.parse(stateFile(5)).data.model, 5)
  await page.select('#model', 'Community event')
  assert.equal(await text('#inside'), '65 / 80')
  await page.select('#pattern', '1')
  await page.click('#more')
  await persisted()
  const result = await text('#inside')
  await page.reload()
  assert.equal(await text('#inside'), result)
  assert.equal(JSON.parse(stateFile(5)).data.desks, 2)
  assert.equal(await page.$eval('#pattern', (s) => s.value), '1')
  console.log('ok: calculator and staffing choices survive refresh')
  console.log('ok: all six models, including a loss and an impossible break-even point')
  assert.deepEqual(errors, [])
  console.log('ok: all 18 shifts and arrival patterns, extra desk, surge and reset')
} finally {
  if (browser) await browser.close()
  if (server) server.kill()
  rmSync(cwd, { recursive: true, force: true })
}
