// One local preview process per workshop. Never serve the repository or a directory listing.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { readFileSync, realpathSync, lstatSync, writeFileSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

const self = fileURLToPath(import.meta.url)
const root = realpathSync(join(dirname(self), '..'))
const local = 'http://127.0.0.1:5173'
const marker = 'northbank-preview-v1'
const names = ['briefing', 'policy', 'friday', 'register', 'what-if', 'review']
function origin() {
  if (process.env.CODESPACES !== 'true') return local
  const { CODESPACE_NAME: name, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: domain } = process.env
  if (!/^[a-z0-9-]+$/i.test(name || '') || !/^[a-z0-9.-]+$/i.test(domain || '')) {
    throw Error('Codespaces forwarding details missing. Check the Workshop preview in Ports.')
  }
  return `https://${name}-5173.${domain}`
}
function page(n) {
  const path = join(root, 'my-work', n, 'index.html')
  if (realpathSync(path) !== path) throw Error('Linked previews are unsupported.')
  const html = readFileSync(path)
  if (!html.length) throw Error('Empty preview.')
  return html
}
// Browser changes belong to the learner too. Only the private preview gets
// this bridge. Downloads, imports and Lavish never write back to the server.
function inBrowser(saved, key) {
  window.workshopData = saved.data
  let revision = saved.revision
  let sending = false,
    latest,
    failed = false
  window.keepWork = async (data) => {
    const note = document.getElementById('backup')
    if (!note || failed) return
    latest = JSON.stringify(data)
    if (sending) return
    sending = true
    note.textContent = 'Saving…'
    try {
      while (latest) {
        const body = latest
        latest = null
        const reply = await fetch('session', {
          method: 'POST',
          body,
          keepalive: true,
          headers: { 'Content-Type': 'application/json', 'X-Workshop': key, 'If-Match': revision },
        })
        if (!reply.ok) throw Error()
        revision = await reply.text()
      }
      note.textContent =
        'Saved in this Codespace. Ask Codex “Is my work on GitHub?” before you leave.'
    } catch {
      failed = true
      note.textContent = 'Could not save this tab. Keep it open and ask for help before refreshing.'
    } finally {
      sending = false
    }
  }
}
const key = randomUUID()
const sessionFile = (n) => join(root, 'my-work', n, 'session.json')
const bounded = (v, max) => Number.isInteger(v) && v >= 0 && v <= max
function valid(n, data) {
  if (!data || Array.isArray(data) || typeof data !== 'object') return false
  if (n === '5') {
    const { model, pattern, start, extra, desks, values } = data
    return (
      Object.keys(data).length === 6 &&
      bounded(model, 5) &&
      bounded(pattern, 1) &&
      bounded(start, 40) &&
      bounded(extra, 20) &&
      [1, 2].includes(desks) &&
      Array.isArray(values) &&
      values.length === (model < 4 ? 0 : 4) &&
      values.every((v) => bounded(v, 100000))
    )
  }
  const { selected, lists } = data
  return (
    Object.keys(data).length === 2 &&
    typeof selected === 'string' &&
    lists &&
    Object.hasOwn(lists, selected) &&
    Object.entries(lists).every(
      ([id, rows]) =>
        /^(training|equipment|enquiries|membership|bookings|projects|rota)-[01]$/.test(id) &&
        Array.isArray(rows) &&
        rows.length <= 200 &&
        rows.every(
          (r) =>
            Array.isArray(r) &&
            r.length === 4 &&
            r
              .slice(0, 2)
              .every(
                (v) =>
                  typeof v === 'string' &&
                  v.length <= 80 &&
                  v.trim() &&
                  !/[,"\r\n\0]/.test(v) &&
                  !/^[-+=@]/.test(v.trim()),
              ) &&
            typeof r[2] === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(r[2]) &&
            Number.isFinite(Date.parse(r[2])) &&
            new Date(r[2]).toISOString().startsWith(r[2]) &&
            ['Open', 'Done'].includes(r[3]),
        ),
    )
  )
}
function readSession(n) {
  const path = sessionFile(n)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return { revision: 'new', data: null }
  if (!stat.isFile() || stat.size > 70000 || realpathSync(path) !== path) throw Error()
  const saved = JSON.parse(readFileSync(path, 'utf8'))
  if (!valid(n, saved.data) || typeof saved.revision !== 'string') throw Error()
  return saved
}
async function keep(n, req, res) {
  // An old tab can never overwrite a newer save. No user-supplied file paths.
  const allowed = [local, 'http://localhost:5173', origin()]
  if (
    !allowed.includes(req.headers.origin) ||
    req.headers['x-workshop'] !== key ||
    req.headers['content-type'] !== 'application/json'
  )
    return res.writeHead(403).end()
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 60000) return res.writeHead(413).end()
      chunks.push(chunk)
    }
    const data = JSON.parse(Buffer.concat(chunks))
    if (!valid(n, data)) return res.writeHead(400).end()
    const path = sessionFile(n)
    if (realpathSync(dirname(path)) !== dirname(path)) throw Error()
    if (readSession(n).revision !== req.headers['if-match']) return res.writeHead(409).end()
    const revision = randomUUID()
    const temp = path + '.' + revision
    writeFileSync(temp, JSON.stringify({ revision, data }) + '\n', { flag: 'wx', mode: 0o600 })
    renameSync(temp, path)
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(revision)
  } catch {
    res.writeHead(400).end()
  }
}
function interactive(html, n) {
  const json = JSON.stringify(readSession(n)).replaceAll('<', '\\u003c')
  const js = '<script>(' + inBrowser.toString() + ')(' + json + ',"' + key + '")</script>'
  return html.toString().replace('</head>', () => js + '</head>')
}

function serve() {
  const hosts = new Set(['127.0.0.1:5173', 'localhost:5173', new URL(origin()).host])
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!hosts.has(req.headers.host)) return res.writeHead(403).end()
    const edit = /^\/([45])\/session$/.exec(req.url)
    if (req.method === 'POST' && edit) {
      idle.refresh()
      return keep(edit[1], req, res)
    }
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(403).end()
    if (req.url === '/health') return res.end(marker)
    if (req.url === '/') {
      try {
        const n = readFileSync(join(root, 'my-work', '.last'), 'utf8').trim()
        if (/^[1-6]$/.test(n)) return res.writeHead(302, { Location: '/' + n + '/' }).end()
      } catch {
        /* Use the explicit link if there is no last activity. */
      }
    }
    const route = /^\/([1-6])\/(download)?$/.exec(req.url)
    if (!route) return res.writeHead(404).end()
    try {
      const html = page(route[1])
      if (route[2])
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${names[Number(route[1]) - 1]}.html"`,
        )
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      )
      res.end(!route[2] && ['4', '5'].includes(route[1]) ? interactive(html, route[1]) : html)
      idle.refresh()
    } catch {
      res.writeHead(404).end('Ask your assistant to reopen this exercise.')
    }
  })
  const idle = setTimeout(() => server.close(), 30 * 60 * 1000).unref()
  server.on('error', () => {
    process.exitCode = 1
  })
  server.listen(5173, '127.0.0.1')
}

async function ready() {
  const response = await fetch(local + '/health', {
    signal: AbortSignal.timeout(1500),
    redirect: 'manual',
  }).catch(() => null)
  if (!response) return false
  if (!response.ok || (await response.text()) !== marker)
    throw Error(
      '5173 is busy. Leave that app running and use the Lavish review or download the HTML file.',
    )
  return true
}
async function open(n) {
  if (!/^[1-6]$/.test(n ?? '')) throw Error('Choose an exercise from 1 to 6.')
  const base = origin()
  const current = page(n)
  if (!(await ready())) {
    const child = spawn(process.execPath, [self, 'serve'], { detached: true, stdio: 'ignore' })
    child.unref()
    for (let i = 0; i < 25 && !(await ready()); i++) await wait(100)
  }
  if (!(await ready())) throw Error('Preview could not start. Check the Codespace and retry.')
  const response = await fetch(`${local}/${n}/download`, {
    signal: AbortSignal.timeout(2000),
    redirect: 'manual',
  })
  if (!response.ok || !Buffer.from(await response.arrayBuffer()).equals(current))
    throw Error('Preview does not match this exercise. Check which app owns port 5173.')
  const live = await fetch(`${local}/${n}/`, { method: 'HEAD', signal: AbortSignal.timeout(2000) })
  if (!live.ok) throw Error('Ask Troubleshoot to check your saved exercise. Keep this Codespace.')
  console.log(`Preview URL: ${base}/${n}/\nDownload URL: ${base}/${n}/download`)
}
if (process.argv[2] === 'serve') serve()
else
  open(process.argv[2]).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
