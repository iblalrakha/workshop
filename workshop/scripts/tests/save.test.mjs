// Exercises real git commits, pushes, fresh clones and failures. Only GitHub's
// identity/visibility response and the HTTPS transport are replaced for tests.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  readdirSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'workshop-backup-'))
  const home = join(dir, 'lesson'),
    remote = join(dir, 'origin.git')
  mkdirSync(home)
  const run = (where, command, args, env = {}) =>
    execFileSync(command, args, {
      cwd: where,
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, ...env },
    }).trim()
  const git = (...args) => run(home, 'git', args)
  const bare = (...args) => run(dir, 'git', ['--git-dir', remote, ...args])
  const write = (p, value) => {
    mkdirSync(dirname(join(home, p)), { recursive: true })
    writeFileSync(join(home, p), value)
  }
  for (const p of [
    'workshop/save.mjs',
    'workshop/practice.mjs',
    'workshop/activities',
    '.gitignore',
  ])
    cpSync(join(root, p), join(home, p), { recursive: true })
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Learner')
  git('config', 'user.email', 'learner@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  git('add', '--', '.gitignore', 'workshop')
  git('commit', '-qm', 'From template')
  git('clone', '-q', '--bare', home, remote)
  git('remote', 'add', 'origin', 'https://github.com/learner/my-workshop.git')
  const original = git('rev-parse', 'HEAD')
  const metadata = {
    id: 123,
    private: true,
    template_repository: { id: 1334106954 },
    full_name: 'learner/my-workshop',
    owner: { type: 'User' },
    permissions: { push: true },
    default_branch: 'main',
    fork: false,
    is_template: false,
  }
  const env = {
    CODESPACES: 'true',
    GITHUB_USER: 'learner',
    GITHUB_REPOSITORY: 'learner/my-workshop',
    PATH: dir + ':' + process.env.PATH,
    FAKE_REMOTE: remote,
    FAKE_REPO: JSON.stringify(metadata),
    GIT_ALLOW_PROTOCOL: 'file',
    GIT_AUTHOR_NAME: 'Learner',
    GIT_AUTHOR_EMAIL: 'learner@example.invalid',
    GIT_COMMITTER_NAME: 'Learner',
    GIT_COMMITTER_EMAIL: 'learner@example.invalid',
  }
  const real = run(home, 'which', ['git'])
  writeFileSync(
    join(dir, 'gh'),
    `#!/bin/sh
[ "$*" = 'api --hostname github.com repos/learner/my-workshop' ] || exit 1
echo "$FAKE_REPO"
`,
    { mode: 0o755 },
  )
  writeFileSync(
    join(dir, 'git'),
    `#!/bin/sh
case " $* " in
  *" push "*) [ -z "$DENY_PUSH" ] || exit 2 ;;
esac
case " $* " in
  *" ls-remote "*|*" push "*) exec "${real}" -c "url.$FAKE_REMOTE.insteadOf=https://github.com/learner/my-workshop.git" "$@" ;;
  *) exec "${real}" "$@" ;;
esac
`,
    { mode: 0o755 },
  )
  const save = (cmd = 'once', opts = {}) =>
    run(home, process.execPath, ['workshop/save.mjs', cmd], { ...env, ...opts })
  const lesson = (...args) => run(home, process.execPath, ['workshop/practice.mjs', ...args], env)
  const fresh = () => {
    const dest = join(dir, 'reopened')
    git('clone', '-q', remote, dest)
    return (p) => readFileSync(join(dest, p), 'utf8')
  }
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return { home, env, git, bare, write, metadata, save, lesson, original, fresh }
}
test('a new private copy saves exercises 1 to 6 and survives a fresh clone', (t) => {
  const { git, lesson, save, bare, write, original, fresh, home } = setup(t)
  assert.match(save(), /Ready/)
  assert.equal(git('rev-parse', 'HEAD'), original)
  for (let n = 1; n <= 6; n++) {
    lesson('start', n)
    lesson('next', n)
  }
  lesson('teach', 6)
  write('my-work/1/memory.md', 'Remember Rowan')
  write('my-work/2/drafts/test.md', 'Revised')
  write(
    'my-work/1/results.json',
    JSON.stringify({
      headline: 'Today',
      summary: 'News',
      items: [{ title: 'Hi', detail: 'Example', evidence: 'M01', action: 'Review' }],
    }),
  )
  lesson('render', 1)
  execFileSync(process.execPath, ['my-work/3/friday.mjs', 'first'], { cwd: home })
  write('my-work/4/session.json', '{"demo":true}')
  write('my-work/5/session.json', '{"start":5}')
  write('my-work/6/rules.md', 'My rules')
  for (const p of [
    'my-work/2/unrelated.txt',
    'my-work/1/first/private.txt',
    'my-work/1/.env',
    '.workshop-local/sessions/example',
    'unrelated.md',
  ])
    write(p, 'DO NOT SAVE')
  assert.match(save(), /Saved to GitHub/)
  const saved = bare('rev-parse', 'HEAD')
  const included = bare('ls-tree', '-r', '--name-only', 'HEAD').split('\n')
  for (const source of included.filter((s) =>
    /^workshop\/activities\/[1-6]\/(first|next)\//.test(s),
  )) {
    assert(included.includes(source.replace('workshop/activities/', 'my-work/')), source)
  }
  assert.notEqual(saved, original)
  assert.equal(saved, git('rev-parse', 'HEAD'))
  lesson('start', 6)
  assert.match(save(), /Saved to GitHub/)
  assert.equal(saved, bare('rev-parse', 'HEAD'))
  write('my-work/1/memory.md', 'Remember Maple')
  assert.match(save(), /Saved to GitHub/)
  const copy = fresh()
  assert.equal(copy('my-work/1/memory.md'), 'Remember Maple')
  for (const p of [
    'my-work/.last',
    'my-work/1/index.html',
    'my-work/2/drafts/test.md',
    'my-work/3/first-clean.csv',
    'my-work/4/index.html',
    'my-work/4/session.json',
    'my-work/5/session.json',
    'my-work/6/rules.md',
    '.agents/skills/my-review/SKILL.md',
    '.claude/skills/my-review/SKILL.md',
  ])
    assert(copy(p).trim())
  assert.doesNotMatch(
    bare('ls-tree', '-r', '--name-only', 'HEAD'),
    /unrelated|private\.txt|\.env|sessions/,
  )
})
test('wrong destination, missing permission and public copies do not publish', (t) => {
  const { git, lesson, save, bare, original, metadata } = setup(t)
  lesson('start', 4)
  for (const env of [
    { CODESPACES: 'false' },
    { GITHUB_USER: 'somebody' },
    { GITHUB_REPOSITORY: 'iblalrakha/workshop', GITHUB_USER: 'iblalrakha' },
    ...[
      { private: false },
      { template_repository: { id: 567 } },
      { permissions: { push: false } },
      { is_template: true },
      { fork: true },
      { full_name: 'learner/other' },
      { owner: { type: 'Organization' } },
    ].map((x) => ({ FAKE_REPO: JSON.stringify({ ...metadata, ...x }) })),
  ]) {
    assert.doesNotMatch(save('once', env), /Saved to GitHub/)
  }
  git('switch', '-qc', 'other')
  assert.match(save(), /branch changed/)
  git('switch', '-q', 'main')
  git('remote', 'set-url', '--push', 'origin', 'https://github.com/learner/other.git')
  assert.match(save(), /branch changed/)
  assert.equal(git('rev-parse', 'HEAD'), original)
  assert.equal(bare('rev-parse', 'HEAD'), original)
})
test('protects staged and unrelated pending work, symlinks, secrets and newer remote work', (t) => {
  const { git, lesson, save, bare, original, write, home } = setup(t)
  lesson('start', 1)
  write('personal.txt', 'untouched')
  git('add', 'personal.txt')
  assert.match(save(), /other work/)
  assert.equal(git('diff', '--cached', '--name-only'), 'personal.txt')
  git('commit', '-qm', 'Private work')
  assert.match(save(), /other work/)
  assert.equal(bare('rev-parse', 'HEAD'), original)
  const clean = setup(t)
  clean.lesson('start', 1)
  clean.write('my-work/1/memory.md', 'api_key=REDACTED_FAKE_KEY')
  assert.match(clean.save(), /privacy/)
  assert.equal(clean.bare('rev-parse', 'HEAD'), clean.original)
  symlinkSync(join(home, 'personal.txt'), join(clean.home, 'my-work/1/index.html'))
  clean.write('my-work/1/memory.md', 'ok')
  assert.match(clean.save(), /privacy/)
  const race = setup(t)
  race.lesson('start', 1)
  assert.match(race.save(), /Saved/)
  race.git('switch', '--detach', race.original)
  race.git('branch', '-f', 'main', race.original)
  race.git('switch', 'main')
  race.lesson('start', 3)
  assert.match(race.save(), /other work/)
  assert.notEqual(race.bare('rev-parse', 'HEAD'), race.original)
})
test('an interrupted push retries without duplicating commits, including approved project steps', (t) => {
  const { git, lesson, save, bare, original, write } = setup(t)
  lesson('start', 2)
  assert.match(save('once', { DENY_PUSH: 'yes' }), /Only in this Codespace/)
  const before = git('rev-parse', 'HEAD')
  assert.notEqual(before, original)
  assert.equal(bare('rev-parse', 'HEAD'), original)
  assert.match(save(), /Saved/)
  assert.equal(bare('rev-parse', 'HEAD'), before)
  write('workshop/PLAN.md', 'W01 TODO')
  git('add', 'workshop/PLAN.md')
  git('commit', '-qm', 'workshop: approve plan')
  assert.match(save(), /Saved/)
  write('workshop/PLAN.md', 'W01 DONE')
  write('app/index.html', 'My own project')
  git('add', 'workshop/PLAN.md', 'app/index.html')
  git('commit', '-qm', 'workshop: complete W01 first build')
  assert.match(save(), /Saved/)
  assert.equal(bare('show', 'HEAD:app/index.html'), 'My own project')
  write('second-brain/Memory/ABOUT.md', 'Fictional')
  git('add', 'second-brain/Memory/ABOUT.md')
  git('commit', '-qm', 'workshop: remember note')
  assert.match(save(), /Saved/)
  assert.equal(bare('show', 'HEAD:second-brain/Memory/ABOUT.md'), 'Fictional')
})
test('saves to the actual default branch, and blocks unreviewed intermediate commits', (t) => {
  const { git, save, bare, original, write, metadata, lesson } = setup(t)
  git('branch', '-m', 'course')
  bare('branch', '-m', 'course')
  const options = { FAKE_REPO: JSON.stringify({ ...metadata, default_branch: 'course' }) }
  lesson('start', 4)
  assert.match(save('once', options), /Saved/)
  const backed = bare('rev-parse', 'HEAD')
  assert.notEqual(backed, original)
  write('workshop/PLAN.md', 'Verified')
  write('.env', 'private')
  git('add', '-f', '--', '.env', 'workshop/PLAN.md')
  git('commit', '-qm', 'workshop: complete W01 test')
  git('rm', '-q', '.env')
  git('commit', '-qm', 'removed')
  assert.doesNotMatch(save('once', options), /Saved to GitHub/)
  assert.equal(bare('rev-parse', 'HEAD'), backed)
})
test('startup worker automatically pushes later edits and reports real status', async (t) => {
  const { home, lesson, write, bare, save } = setup(t)
  const container = JSON.parse(
    readFileSync(join(root, '.devcontainer/devcontainer.json'), 'utf8').replace(
      /^\s*\/\/.*$/gm,
      '',
    ),
  )
  assert.equal(container.postStartCommand.save, 'node workshop/save.mjs start')
  const readWorker = () =>
    JSON.parse(readFileSync(join(home, '.git/workshop-save.json'), 'utf8')).pid
  save('start')
  assert.match(save('wait'), /Ready/)
  const pid = readWorker()
  try {
    save('start')
    await wait(200)
    assert.equal(readWorker(), pid)
    lesson('start', 1)
    write('my-work/1/memory.md', 'First')
    assert.match(save('wait'), /Saved to GitHub/)
    assert.equal(bare('show', 'HEAD:my-work/1/memory.md'), 'First')
    write('my-work/1/memory.md', 'Second')
    assert.doesNotMatch(save('status'), /Saved to GitHub/)
    assert.match(save('wait'), /Saved to GitHub/)
    assert.equal(bare('show', 'HEAD:my-work/1/memory.md'), 'Second')
  } finally {
    process.kill(pid)
    await wait(100)
  }
})

test('exercise 7 preserves originals, verifies exceptions and restores the desktop from Git', (t) => {
  const { lesson, save, bare, home, fresh, write } = setup(t)
  const file = (name, cwd = home) => join(cwd, 'my-work/7', name)
  const read = (name) => readFileSync(file(name), 'utf8')
  const review = (round) =>
    execFileSync('python3', ['workshop/activities/7/office.py', round], {
      cwd: home,
      stdio: 'pipe',
    })
  lesson('start', 7)
  assert.equal(JSON.parse(lesson('status')).last, '7')
  const paths = read('first/Intake.csv')
    .trim()
    .split('\n')
    .slice(1)
    .map((row) => row.split(',')[0])
  assert.equal(new Set(paths).size, 100)
  assert(paths.every((name) => existsSync(file(name))))
  for (const folder of ['Desktop', 'Documents', 'Downloads'])
    assert(paths.some((name) => name.startsWith(folder + '/')))
  assert.equal(read('Documents/Accounts/Orders.csv'), read('first/Orders.csv'))
  assert.equal(read('Documents/Accounts/Payments.csv'), read('first/Payments.csv'))
  assert.notEqual(
    read('Desktop/Open day rota FINAL.csv'),
    read('Downloads/Open day rota FINAL (2).csv'),
  )
  assert(!existsSync(file('next')))
  assert(!existsSync(file('Downloads/Update.csv')))
  const invoice = 'Desktop/Foxglove INV-4106.csv'
  const original = read(invoice)
  assert.equal(original, read('Downloads/Foxglove INV-4106 (1).csv'))
  write('my-work/7/Downloads/private.csv', original)
  write('my-work/7/Desktop/Friday list.txt', 'Keep my notes')
  write('my-work/7/Documents/Saturn/Saturn.blend', 'My planet')
  write('my-work/7/Documents/Poster/Saturn.xcf', 'My poster')
  review('First')
  const first = read('First/Review.csv')
  assert.equal(first.trim().split('\n').length, 101)
  assert.equal(readdirSync(file('First/By supplier')).length, 6)
  for (const name of paths) assert(first.includes(',' + name + ','))
  assert.doesNotMatch(first, /private|rota|estimate/)
  assert.equal(read('First/Exceptions.csv').trim().split('\n').length, 16)
  assert.equal(first.match(/^Duplicate copy,/gm).length, 4)
  assert.equal(first.match(/^Conflicting copies,/gm).length, 2)
  assert.match(first, /Already paid,Beacon Travel,INV-4100/)
  assert.match(first, /Matched,Market Kitchen,INV-4100/)
  assert.match(read('First/Summary.txt'), /£38,716\.50/)
  // Losing a generated workbook must not invalidate the organised copy.
  rmSync(file('Desktop/Maple Rooms 4100.xlsx'))
  lesson('next', 7)
  assert(existsSync(file('Desktop/Maple Rooms 4100.xlsx')))
  assert.equal(read('Downloads/Update.csv'), read('next/Update.csv'))
  assert.equal(read('Desktop/Friday list.txt'), 'Keep my notes')
  review('Update')
  assert.equal(read('First/Review.csv'), first)
  assert.equal(read(invoice), original)
  assert.equal(read('Documents/Saturn/Saturn.blend'), 'My planet')
  assert.equal(read('Documents/Poster/Saturn.xcf'), 'My poster')
  assert.match(read('Update/Summary.txt'), /£37,904\.00/)
  assert.equal(read('Update/Exceptions.csv').trim().split('\n').length, 17)
  assert.match(read('Update/Review.csv'), /Already paid,Market Kitchen,INV-4100/)
  write('my-work/7/draft.md', 'Please confirm the amount on this fictional invoice.')
  assert.match(save(), /Saved to GitHub/)
  assert.doesNotMatch(
    bare('ls-tree', '-r', '--name-only', 'HEAD'),
    /my-work\/7\/(Inbox|Desktop|Documents|Downloads)\/|By supplier\/|Review\.xlsx|\.workshop-local\//,
  )
  const copy = fresh()
  assert.equal(copy('my-work/7/First/Review.csv'), first)
  assert.equal(copy('my-work/7/draft.md'), read('draft.md'))
  const cwd = join(dirname(home), 'reopened')
  execFileSync(process.execPath, ['workshop/practice.mjs', 'start', '7'], { cwd })
  assert.equal(copy('my-work/7/' + invoice), original)
  assert(!existsSync(file('Downloads/private.csv', cwd)))
  assert(!existsSync(file('Documents/Poster', cwd)))
  assert(!existsSync(file('Documents/Saturn', cwd)))
  assert.equal(copy('my-work/7/Downloads/Update.csv'), read('next/Update.csv'))
  execFileSync(
    'python3',
    [
      '-c',
      `
from openpyxl import load_workbook
invoice = load_workbook('my-work/7/Desktop/Maple Rooms 4100.xlsx')
assert invoice.active['B7'].value == 243
for name, count in [('First',15),('Update',16)]:
    wb = load_workbook(f'my-work/7/{name}/Review.xlsx')
    assert wb['Check first'].max_row == count + 2
    assert wb['All invoices'].max_row == 102
    assert wb['All invoices']['F3'].data_type == 'n'
`,
    ],
    { cwd },
  )
  write('my-work/7/Update/Review.xlsx', 'edited workbook')
  review('Update')
  assert.equal(read('Update/Review.xlsx'), 'edited workbook')
  write('my-work/7/First/Review.csv', 'keep my changes')
  assert.throws(() => review('First'))
  assert.equal(read('First/Review.csv'), 'keep my changes')
  const nested = setup(t)
  nested.lesson('start', 7)
  symlinkSync(home, join(nested.home, 'my-work/7/First'))
  assert.throws(() =>
    execFileSync('python3', ['workshop/activities/7/office.py', 'First'], {
      cwd: nested.home,
      stdio: 'pipe',
    }),
  )
  assert(!existsSync(join(home, 'By supplier')))
})

test('exercise 7 reads the visible originals, preserves edits and rejects linked inputs', (t) => {
  const { lesson, home, write } = setup(t)
  lesson('start', 7)
  const path = 'my-work/7/Downloads/Fern Supplies_4112.csv'
  const read = (name) => readFileSync(join(home, name), 'utf8')
  const edited = read(path).replace('227.00', '227.01')
  write(path, edited)
  lesson('start', 7)
  assert.equal(read(path), edited)
  const review = () =>
    execFileSync('python3', ['workshop/activities/7/office.py', 'First'], { cwd: home, stdio: 'pipe' })
  review()
  assert.match(read('my-work/7/First/Review.csv'), /Amount differs,Fern Supplies,INV-4112,.*227\.01/)
  rmSync(join(home, path))
  symlinkSync(join(home, 'my-work/7/first/Intake.csv'), join(home, path))
  assert.throws(() => lesson('start', 7))
  assert.throws(review)
})
