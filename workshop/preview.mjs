// One local preview process per workshop. Never serve the repository or a directory listing.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { readFileSync, realpathSync } from 'node:fs'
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
function serve() {
  const hosts = new Set(['127.0.0.1:5173', 'localhost:5173', new URL(origin()).host])
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!hosts.has(req.headers.host) || !['GET', 'HEAD'].includes(req.method))
      return res.writeHead(403).end()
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
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      )
      res.end(html)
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
  const response = await fetch(`${local}/${n}/`, {
    signal: AbortSignal.timeout(2000),
    redirect: 'manual',
  })
  if (!response.ok || !Buffer.from(await response.arrayBuffer()).equals(current))
    throw Error('Preview does not match this exercise. Check which app owns port 5173.')
  console.log(`Preview URL: ${base}/${n}/\nDownload URL: ${base}/${n}/download`)
}
if (process.argv[2] === 'serve') serve()
else
  open(process.argv[2]).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
