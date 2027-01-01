import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const base = dirname(fileURLToPath(import.meta.url)),
  workshop = join(base, '../..')
const tmp = mkdtempSync(join(tmpdir(), 'workshop-tests-'))
after(() => rmSync(tmp, { recursive: true, force: true }))
function copy() {
  const dir = mkdtempSync(join(tmp, 'lesson-'))
  for (const p of ['activities', 'practice.mjs', 'preview.mjs', 'TOUR.md'])
    cpSync(join(workshop, p), join(dir, 'workshop', p), { recursive: true })
  const run = (...args) =>
    execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  return {
    cmd: (...args) => run('workshop/practice.mjs', ...args),
    run,
    file: (p) => join(dir, p),
    read: (p) => readFileSync(join(dir, p), 'utf8'),
    write: (p, v) => writeFileSync(join(dir, p), v),
  }
}

test('tour, drill-down and independent starts preserve a live project and learner edits', () => {
  const { cmd, read, write, file } = copy()
  write('workshop/PLAN.md', 'Status: IN PROGRESS')
  const tour = cmd('tour')
  assert.equal(tour.match(/^\d\. /gm).length, 7)
  assert.match(tour, /Second Brain/)
  for (const level of ['Beginner', 'Intermediate', 'Advanced']) assert(tour.includes(level))
  assert.match(cmd('status'), /No numbered/)
  assert(!existsSync(file('my-work')))
  const prompts = readFileSync(join(workshop, 'PRESENT.md'), 'utf8')
  for (const n of [4, 1, 7, 6, 2, 3, 5]) {
    const work = 'my-work/' + n
    assert(prompts.includes('| ' + n + ' |'))
    assert(read('workshop/activities/' + n + '/LESSON.md').length > 250)
    cmd('start', n)
    assert(!existsSync(file(work + '/next')))
    assert.equal(JSON.parse(cmd('status')).last, String(n))
    write(work + '/first/own.txt', 'keep')
    cmd('next', n)
    cmd('start', n)
    assert.equal(read(work + '/first/own.txt'), 'keep')
    assert.equal(JSON.parse(cmd('status')).next, true)
    assert.equal(read('workshop/PLAN.md'), 'Status: IN PROGRESS')
  }
  assert.throws(() => cmd('start', '../'))
  assert.throws(() => cmd('start', '8'))
})

test('holiday and policy evidence, deliberate memory, second-round isolation and safe re-entry', () => {
  const { cmd, read, write, file } = copy()
  cmd('start', 1)
  const messages = read('my-work/1/first/inbox.txt').match(/^M\d\d /gm)
  assert.equal(new Set(messages).size, 47)
  assert.equal(read('my-work/1/first/meetings.md').match(/^## H/gm).length, 6)
  assert.equal(read('my-work/1/first/projects.md').match(/^## /gm).length, 3)
  write('my-work/1/memory.md', 'A fictional note')
  cmd('start', 1)
  cmd('next', 1)
  assert.equal(read('my-work/1/memory.md'), 'A fictional note')
  assert.match(read('my-work/1/next/late-mail.txt'), /M48/)
  cmd('start', 2)
  assert.match(read('my-work/2/first/register.md'), /R21/)
  cmd('next', 2)
  assert.match(read('my-work/2/next/register-addendum.md'), /R22/)
  symlinkSync(file('my-work/1'), file('my-work/5'))
  assert.throws(() => cmd('start', 5))
})

test('teaching creates matching reusable instructions only on request, preserving unrelated skills', () => {
  const { cmd, read, write, file } = copy()
  cmd('start', 6)
  const path = '.agents/skills/my-review/SKILL.md'
  assert(!existsSync(file(path)))
  write('my-work/6/rules.md', 'My custom limit')
  cmd('teach', 6)
  cmd('teach', 6)
  assert.equal(read(path), read('.claude/skills/my-review/SKILL.md'))
  assert.match(read(path), /my-work\/6\/rules\.md/)
  assert.equal(read('my-work/6/rules.md'), 'My custom limit')
  cmd('next', 6)
  assert.equal(read('my-work/6/next/cases.md').match(/^## /gm).length, 3)
  write(path, 'An existing skill')
  assert.throws(() => cmd('teach', 6))
  assert.equal(read(path), 'An existing skill')
})

test('two Friday packs reconcile to an independent grouped calculation, including actual zeroes', () => {
  const { cmd, read, run, write } = copy()
  cmd('start', 3)
  cmd('next', 3)
  for (const week of ['first', 'next']) {
    const summary = JSON.parse(run('my-work/3/friday.mjs', week))
    const groups = new Map()
    for (const name of ['Advice', 'Bookings', 'Community', 'Design', 'Events', 'Facilities']) {
      for (const line of read('my-work/3/' + week + '/' + name + '.csv')
        .trim()
        .split('\n')
        .slice(1, -1)) {
        const [id, , value] = line.split(',')
        if (!groups.has(id)) groups.set(id, new Set())
        groups.get(id).add(value)
      }
    }
    const valid = [...groups.values()].filter((values) => values.size === 1 && !values.has(''))
    assert.equal(
      summary.total,
      valid.reduce((sum, v) => sum + Number([...v][0]), 0),
    )
    assert.equal(summary.accepted, valid.length)
    assert.equal(summary.issues.length, week === 'first' ? 4 : 6)
    assert(summary.issues.some(([, why]) => why.startsWith('Duplicate')))
    const data = read('my-work/3/' + week + '-clean.csv')
    assert.equal(data.trim().split('\n').length, valid.length + 1)
    assert.match(data, /"0"/)
    assert.match(read('my-work/3/' + week + '-exceptions.csv'), /Declared/)
    assert.match(read('my-work/3/index.html'), /Download clean.csv/)
  }
  write('my-work/3/first/Advice.csv', 'Ref,When,Unknown\nBAD,31/02/2026,0')
  assert.throws(() => run('my-work/3/friday.mjs', 'first'))
})

test('all six portable results pass the actual Lavish static validator and preserve source text safely', () => {
  const { cmd, read, run, write, file } = copy()
  for (const n of [1, 2, 3, 4, 5, 6]) {
    cmd('start', n)
    const path = 'my-work/' + n + '/'
    if (n === 3) run(path + 'friday.mjs', 'first')
    if ([1, 2, 6].includes(n)) {
      write(path + 'results.json', '{}')
      assert.throws(() => cmd('render', n))
      write(
        path + 'results.json',
        JSON.stringify({
          headline: 'Title',
          summary: 'Summary',
          items: [
            { title: 'Item', detail: '</script><b>Example</b>', action: 'Verify', evidence: 'Sample' },
          ],
        }),
      )
      cmd('render', n)
      assert.match(read(path + 'index.html'), /&lt;\/script&gt;/)
    }
    const html = read(path + 'index.html')
    assert(!/\/\* (DATA|STYLE) \*\/|https?:\/\//.test(html))
    run(join(workshop, 'scripts/prepare-lavish-static.mjs'), file(path + 'index.html'))
    write(path + 'index.html', 'Personalised')
    cmd('start', n)
    assert.equal(read(path + 'index.html'), 'Personalised')
  }
})
