// The dev container runs this for a learner's own private copy. No credentials
// are stored here. Only the normal Codespaces git and gh credentials are used.
import { execFileSync, spawn } from 'node:child_process'
import {
  existsSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
  statSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

const file = fileURLToPath(import.meta.url)
const root = realpathSync(dirname(dirname(file)))
const repo = process.env.GITHUB_REPOSITORY || ''
const template = 'iblalrakha/workshop'
const templateId = 1334106954
const checkpoint = 'workshop: save exercises'
const privateCopy =
  'Use this template → Create a new repository. Choose your own account and Private, then open that copy in Codespaces.'
const trouble = 'Keep this Codespace. Ask Troubleshoot to check saving.'
const wrongPlace = 'The project or branch changed. ' + trouble
const conflict = 'There is other work to review. ' + trouble
const sensitive = 'A file needs a privacy check. ' + trouble
const offline = 'GitHub has not confirmed this save. I will retry. Keep this Codespace.'
const inactive = 'Automatic saving is not running. ' + trouble
const local = 'Only in this Codespace. '
const personal =
  process.env.CODESPACES === 'true' &&
  /^[a-z\d-]+\/[a-z\d_.-]+$/i.test(repo) &&
  repo.toLowerCase() !== template &&
  repo.split('/')[0].toLowerCase() === process.env.GITHUB_USER?.toLowerCase()
const cmd = process.argv[2] || 'status'
const opts = {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe'],
  encoding: 'utf8',
  timeout: 20000,
  env: {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GH_PROMPT_DISABLED: '1',
    GIT_LITERAL_PATHSPECS: '1',
  },
}
const git = (...args) => execFileSync('git', args, opts).trimEnd()
const split = (data) => data.split('\0').filter(Boolean)
const paths = ['my-work', '.agents/skills/my-review', '.claude/skills/my-review']
const plan = 'workshop/PLAN.md'
const pause = (reason) => {
  throw new Error(reason)
}

// Unknown files, imports and classroom infrastructure are outside the save set.
function exercise(path) {
  if (path === 'my-work/.last' || /^\.(agents|claude)\/skills\/my-review\/SKILL\.md$/.test(path))
    return true
  const pair = /^my-work\/([1-7])\/(.+)$/.exec(path)
  if (!pair) return false
  const [, n, name] = pair
  if (
    /^(first|next)\/[\w.-]+\.(txt|csv|md|json)$/.test(name) &&
    existsSync(join(root, 'workshop/activities', n, name))
  )
    return true
  // The 100 files, supplier folders and workbook regenerate from the supplied pack.
  if (n === '7')
    return (
      /^(First|Update)\/(Review\.csv|Exceptions\.csv|Summary\.txt)$/.test(name) ||
      name === 'draft.md'
    )
  if (/^(index\.html|take-home\.md)$/.test(name)) return true
  if ('1236'.includes(n) && /^(report\.mjs|style\.css|results\.json)$/.test(name)) return true
  if (n === '1') return name === 'memory.md'
  if (n === '2') return /^drafts\/[\w .()-]+\.(md|txt)$/i.test(name)
  if (n === '3')
    return /^(friday\.mjs|template\.csv|(first|next)-(clean|exceptions)\.csv)$/.test(name)
  if (n === '6') return name === 'rules.md'
  return name === 'session.json'
}
function changed() {
  return [...new Set(split(git('ls-files', '-moz', '--', ...paths)).filter(exercise))].sort()
}
function checkText(text) {
  if (
    text.includes('\0') ||
    /-----BEGIN [\w ]*PRIVATE KEY-----|(?:github_pat_|gh[pousr]_|sk-)[\w-]{16,}|AKIA[A-Z0-9]{16}|(?:password|api[_-]?key|access[_-]?token|secret)\s*["']?\s*[:=]\s*["']?[^\s"'<>]{8,}|https?:\/\/[^\s/]+:[^\s/]+@/i.test(
      text,
    )
  )
    pause(sensitive)
}
function checkPath(path) {
  if (
    /(^|\/)(\.env(?:$|\.)|\.workshop-local|\.lavish|\.git(?:hub)?\/|node_modules|secrets?(?:\/|\.)|credentials?(?:\/|\.)|\.npmrc|\.ssh|\.codex|\.devcontainer)|\.(key|pem|pfx|p12|kdbx)$/i.test(
      path,
    ) ||
    (/^\.(agents|claude)\//.test(path) &&
      !/^\.(agents|claude)\/skills\/(my-review|brain)\//.test(path))
  )
    pause(sensitive)
}
function verifyDestination(branch) {
  if (
    !personal ||
    git('rev-parse', '--show-toplevel') !== root ||
    !branch ||
    git('branch', '--show-current') !== branch
  )
    pause(wrongPlace)
  for (const option of [[], ['--push']]) {
    const url = git('remote', 'get-url', '--all', ...option, 'origin').toLowerCase()
    const expected = 'https://github.com/' + repo.toLowerCase()
    if (url !== expected && url !== expected + '.git') pause(wrongPlace)
  }
  const data = JSON.parse(
    execFileSync('gh', ['api', '--hostname', 'github.com', 'repos/' + repo], opts),
  )
  if (
    data.private !== true ||
    data.fork ||
    data.is_template ||
    data.id === templateId ||
    data.owner?.type !== 'User' ||
    data.full_name?.toLowerCase() !== repo.toLowerCase() ||
    data.permissions?.push === false ||
    (data.template_repository && data.template_repository.id !== templateId)
  )
    pause(privateCopy)
  if (data.default_branch !== branch) pause(wrongPlace)
}
function remote(ref) {
  const result = git('ls-remote', '--refs', 'origin', ref)
  const [sha, branch] = result.split('\t')
  if (branch !== ref || !/^[a-f0-9]{40}$/.test(sha)) pause(conflict)
  return sha
}
// A normal push sends every intervening commit. Reject unrelated history,
// merges, unexpected paths and secrets even if a previous push was interrupted.
function verifyHistory(base, tip) {
  if (base === tip) return
  try {
    git('merge-base', '--is-ancestor', base, tip)
  } catch {
    pause(conflict)
  }
  for (const rev of git('rev-list', base + '..' + tip).split('\n')) {
    const title = git('show', '-s', '--format=%s', rev)
    const names = split(
      git('diff-tree', '--no-commit-id', '--name-only', '-r', '-z', '--no-renames', rev),
    )
    if (!names.length || git('show', '-s', '--format=%P', rev).includes(' ')) pause(conflict)
    if (title === checkpoint) {
      if (!names.every(exercise)) pause(conflict)
    } else if (title === 'workshop: approve plan') {
      if (names.length !== 1 || names[0] !== plan) pause(conflict)
    } else if (title === 'workshop: remember note') {
      if (!names.every((p) => /^second-brain\/Memory\/(?:daily\/)?[\w-]+\.md$/.test(p)))
        pause(conflict)
    } else if (!/^workshop: complete W\d+\b/.test(title) || !names.includes(plan)) pause(conflict)
    checkText(git('show', '-s', '--format=%B', rev))
    for (const path of names) {
      checkPath(path)
      const entry = git('ls-tree', rev, '--', path)
      if (!entry) continue // reviewed project deletion
      if (
        !/^100(644|755) blob /.test(entry) ||
        Number(git('cat-file', '-s', rev + ':' + path)) > 1000000
      )
        pause(sensitive)
      checkText(git('show', rev + ':' + path))
    }
  }
}

function sync(gitDir) {
  const branch = git('branch', '--show-current')
  const ref = 'refs/heads/' + branch
  verifyDestination(branch)
  const base = remote(ref)
  const current = git('rev-parse', 'HEAD')
  verifyHistory(base, current)
  if (
    [
      'MERGE_HEAD',
      'REBASE_HEAD',
      'rebase-merge',
      'rebase-apply',
      'CHERRY_PICK_HEAD',
      'REVERT_HEAD',
      'index.lock',
    ].some((f) => existsSync(join(gitDir, f))) ||
    git('diff', '--cached', '--name-only', '-z')
  )
    pause(conflict)
  const files = changed()
  if (files.length) {
    for (const path of files) {
      const full = join(root, path)
      if (
        !existsSync(full) ||
        realpathSync(full) !== full ||
        !statSync(full).isFile() ||
        statSync(full).size > 1000000
      )
        pause(sensitive)
      checkPath(path)
      checkText(readFileSync(full, 'utf8'))
    }
    if (git('rev-parse', 'HEAD') !== current || git('symbolic-ref', 'HEAD') !== ref) pause(conflict)
    git('add', '--intent-to-add', '--force', '--', ...files)
    git('commit', '--only', '-m', checkpoint, '--', ...files)
  }
  const tip = git('rev-parse', 'HEAD')
  if (tip !== base) {
    verifyHistory(base, tip)
    verifyDestination(branch)
    git(
      '-c',
      'push.followTags=false',
      '-c',
      'push.recurseSubmodules=no',
      'push',
      'origin',
      tip + ':' + ref,
    )
    if (remote(ref) !== tip) pause(offline)
  }
  return {
    head: tip,
    branch,
    ok: true,
    message:
      tip !== base || git('ls-tree', 'HEAD', '--', 'my-work', plan, 'second-brain/Memory')
        ? 'Saved to GitHub. https://github.com/' + repo + '/commit/' + tip
        : 'Ready to save workshop work to your private GitHub copy.',
  }
}

function report(error) {
  const reason = [wrongPlace, privateCopy, conflict, sensitive, offline].includes(error.message)
    ? error.message
    : offline
  return { ok: false, message: local + reason }
}
function fingerprint() {
  const changes = changed().map((path) => {
    const st = statSync(join(root, path), { throwIfNoEntry: false })
    return [path, st?.size, st?.mtimeMs]
  })
  return JSON.stringify([git('rev-parse', 'HEAD'), git('branch', '--show-current'), changes])
}
async function watch(dir, state) {
  let last,
    done,
    retry = 0,
    record
  while (true) {
    try {
      const now = fingerprint()
      if (last !== undefined && now !== last) {
        done = undefined
        retry = 0
        record = { ok: false, pending: true, message: 'Saving your work…' }
      } else if (now !== done && Date.now() >= retry) {
        try {
          record = sync(dir)
          done = JSON.stringify([record.head, record.branch, []])
        } catch (error) {
          record = report(error)
          retry = Date.now() + 30000
        }
      }
      last = done || now
      if (record.ok && record.head !== git('rev-parse', 'HEAD')) done = undefined
    } catch {
      record = report(new Error(conflict))
      done = undefined
    }
    writeFileSync(
      state + '.new',
      JSON.stringify({ ...record, repo, at: Date.now(), pid: process.pid }),
      { mode: 0o600 },
    )
    renameSync(state + '.new', state)
    await wait(2000)
  }
}
async function main() {
  if (!personal) return console.log(local + privateCopy)
  const dir = git('rev-parse', '--absolute-git-dir'),
    state = join(dir, 'workshop-save.json')
  if (cmd === 'start') {
    const child = spawn(
      'flock',
      ['-n', '-F', join(dir, 'workshop-save.lock'), process.execPath, file, 'watch'],
      { detached: true, stdio: 'ignore', cwd: root },
    )
    child.on('error', () => console.log(inactive))
    child.unref()
    return
  }
  if (cmd === 'watch') return watch(dir, state)
  if (cmd === 'once') return console.log(sync(dir).message)
  if (!['status', 'wait'].includes(cmd)) throw Error('Unknown command')
  for (let i = 0; ; i++) {
    let data
    try {
      data = JSON.parse(readFileSync(state, 'utf8'))
    } catch {}
    const fresh = data?.repo === repo && Date.now() - data.at < 45000
    if (
      fresh &&
      data.ok &&
      git('branch', '--show-current') === data.branch &&
      git('rev-parse', 'HEAD') === data.head &&
      !changed().length
    ) {
      if (
        git('diff', '--cached', '--name-only', '-z') ||
        git('status', '--porcelain', '--', plan, 'second-brain/Memory')
      )
        return console.log(local + conflict)
      return console.log(data.message)
    }
    if (fresh && !data.ok && !data.pending) return console.log(data.message)
    if (cmd === 'status' || i >= 24)
      return console.log(fresh ? 'Saving is not confirmed yet. Keep this Codespace.' : inactive)
    await wait(500)
  }
}
main().catch((e) => console.log(report(e).message))
