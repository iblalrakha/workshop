import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { report } from './report.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const week = process.argv[2]
if (!/^[a-zA-Z0-9_-]+$/.test(week ?? '')) throw Error('Choose the input folder, e.g. first.')
const dir = join(root, week)
const teams = readdirSync(dir)
  .filter((f) => f.endsWith('.csv'))
  .sort()
if (!teams.length) throw Error('No CSV files in this return.')
if (['first', 'next'].includes(week) && teams.length !== 6)
  throw Error('The demo expects six team files. Restore the missing return before reporting.')
const seen = new Map(),
  issues = [],
  claimed = new Map()
const problem = (source, why) => issues.push([source, why])

function date(s) {
  const iso = s.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return
  const parsed = new Date(iso)
  if (!isNaN(parsed) && parsed.toISOString().startsWith(iso)) return iso
}
const count = (s) => (/^\d+$/.test(s) && Number.isSafeInteger(+s) ? +s : null)

for (const file of teams) {
  const rows = readFileSync(join(dir, file), 'utf8').trimEnd().split(/\r?\n/)
  const names = rows
    .shift()
    .trim()
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
  const columns = [
    ['id', 'ref', 'ticket', 'request', 'case'],
    ['date', 'day', 'when'],
    ['completed', 'done', 'closed', 'resolved'],
  ].map((options) => names.findIndex((k) => options.includes(k)))
  if (columns.includes(-1) || names.length !== 3)
    throw Error(`Check the three column headings in ${file}.`)
  rows.forEach((row, i) => {
    if (!row.trim()) return
    const source = `${file} row ${i + 2}`
    const cells = row.split(',').map((val) => val.trim())
    if (cells.length !== 3 || row.includes('"')) throw Error(`Check CSV layout at ${source}.`)
    const [rawId, rawDate, rawCount] = columns.map((i) => cells[i])
    const id = rawId.toUpperCase(),
      completed = count(rawCount)
    if (id === 'TOTAL') {
      if (claimed.has(file)) throw Error(`Two totals in ${file}.`)
      claimed.set(file, { completed, source })
      return
    }
    if (!id) return problem(source, 'Missing ID')
    if (!seen.has(id)) seen.set(id, [])
    seen.get(id).push({ file, source, date: date(rawDate), completed })
  })
}

const clean = [],
  totals = new Map(teams.map((f) => [f, 0]))
for (const [id, records] of seen) {
  const row = records[0]
  if (records.some((r) => r.date !== row.date || r.completed !== row.completed)) {
    problem(records.map((r) => r.source).join(' + '), `Conflicting versions of ${id} held out`)
    continue
  }
  for (const copy of records.slice(1)) problem(copy.source, `Duplicate ${id}, first at ${row.source}`)
  if (!row.date || row.completed === null) {
    problem(row.source, `${id} missing or invalid ${!row.date ? 'date' : 'count'}`)
    continue
  }
  totals.set(row.file, totals.get(row.file) + row.completed)
  clean.push([id, row.date, row.completed, row.source])
}
for (const [file, { completed, source }] of claimed) {
  if (completed !== totals.get(file))
    problem(source, `Declared ${completed ?? 'invalid'}, accepted ${totals.get(file)}`)
}
const total = clean.reduce((sum, r) => sum + r[2], 0)
function csv(rows) {
  return (
    rows
      .map((row) =>
        row
          .map((cell) => {
            const safe = String(cell).replace(/^(?=\s*[=+@-])/, "'")
            return '"' + safe.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n') + '\r\n'
  )
}
const output = {
  'clean.csv': csv([['ID', 'Date', 'Completed', 'Source'], ...clean]),
  'exceptions.csv': csv([['Source', 'Reason'], ...issues]),
}
for (const [name, data] of Object.entries(output)) writeFileSync(join(root, week + '-' + name), data)
report(
  {
    headline: `${total} known completions`,
    summary: `${week === 'first' ? '11 September' : week === 'next' ? '18 September' : week} · ${clean.length} accepted rows across ${teams.length} teams · ${issues.length} checks to review. Unknown counts are excluded.`,
    items: teams.map((file) => ({
      title: `${file.slice(0, -4)} · ${totals.get(file)}`,
      detail:
        issues
          .filter(([s]) => s.includes(file + ' row '))
          .map((r) => r.join(' — '))
          .join('. ') || 'No row issues found.',
      evidence: week + '/' + file,
      action: issues.some(([s]) => s.includes(file + ' row '))
        ? 'Check the flagged rows with the team.'
        : 'Retain the source for comparison.',
    })),
  },
  output,
  teams.map((file) => ({ name: file.slice(0, -4), value: totals.get(file) })),
)
console.log(JSON.stringify({ week, total, accepted: clean.length, issues }, null, 2))
