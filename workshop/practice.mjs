// The agent runs these small, local operations. No project plan or external services.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  lstatSync,
  constants,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = dirname(here),
  kits = join(here, 'activities'),
  home = join(root, 'my-work')
const [command, number] = process.argv.slice(2)
const read = (path) => readFileSync(path, 'utf8')

function check(path) {
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error('Unexpected link at ' + path)
}
function folder(path) {
  check(path)
  mkdirSync(path, { recursive: true })
}
function seed(from, to) {
  check(to)
  if (!existsSync(to)) copyFileSync(from, to, constants.COPYFILE_EXCL)
}

function application(kit, dir, n) {
  const file = join(dir, 'index.html')
  check(file)
  if (existsSync(file)) return
  const csv = (part, name) => read(join(kit, part, name)).trim()
  const data =
    n === '4'
      ? Object.fromEntries(
          readdirSync(join(kit, 'first'))
            .filter((name) => name.endsWith('.csv'))
            .map((name) => [name.slice(0, -4), ['first', 'next'].map((part) => csv(part, name))]),
        )
      : {
          models: JSON.parse(csv('first', 'models.json')),
          arrivals: ['first', 'next'].map((part) =>
            csv(part, 'arrivals.csv')
              .split('\n')
              .slice(1)
              .map((line) => Number(line.split(',')[1])),
          ),
        }
  const template = read(join(kit, n === '4' ? 'register.html' : 'queue.html'))
  const page = template
    .replace('/* STYLE */', () => read(join(kits, 'style.css')))
    .replace('/* DATA */', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  writeFileSync(file, page, { flag: 'wx' })
}

async function run() {
  if (command === 'tour') return console.log(read(join(here, 'TOUR.md')))
  check(home)
  const current = join(home, '.last')
  check(current)
  if (command === 'status') {
    const last = existsSync(current) ? read(current).trim() : ''
    if (!/^[1-7]$/.test(last)) return console.log('No numbered exercise selected.')
    const dir = join(home, last)
    check(dir)
    return console.log(
      JSON.stringify({
        last,
        first: existsSync(join(dir, 'first')),
        next: existsSync(join(dir, 'next')),
        preview: existsSync(join(dir, 'index.html')),
        ...(last === '7' && {
          reviewed: existsSync(join(dir, 'First', 'Summary.txt')),
          updated: existsSync(join(dir, 'Update', 'Summary.txt')),
        }),
      }),
    )
  }
  if (!/^[1-7]$/.test(number ?? '')) throw Error('Choose an exercise from 1 to 7.')
  const kit = join(kits, number),
    dir = join(home, number)
  check(dir)
  if (command === 'start' || command === 'next') {
    const phase = command === 'start' ? 'first' : 'next'
    if (phase === 'next' && !existsSync(join(dir, 'first')))
      throw Error('Start exercise ' + number + ' first.')
    folder(home)
    folder(dir)
    folder(join(dir, phase))
    for (const file of readdirSync(join(kit, phase)))
      seed(join(kit, phase, file), join(dir, phase, file))
    if (number === '7') execFileSync('python3', [join(kit, 'office.py'), 'prepare'])
    else if (number === '4' || number === '5') application(kit, dir, number)
    else for (const file of ['style.css', 'report.mjs']) seed(join(kits, file), join(dir, file))
    for (const file of ['memory.md', 'friday.mjs', 'rules.md', 'take-home.md', 'template.csv']) {
      if (existsSync(join(kit, file))) seed(join(kit, file), join(dir, file))
    }
    writeFileSync(current, number + '\n')
    return console.log(
      `Read workshop/activities/${number}/LESSON.md. Working files: my-work/${number}/${phase}/. Existing files kept.`,
    )
  }
  if (!existsSync(dir)) throw Error('Start exercise ' + number + ' first.')
  if (command === 'render' && ['1', '2', '6'].includes(number)) {
    for (const file of ['results.json', 'index.html', 'report.mjs', 'style.css'])
      check(join(dir, file))
    const { report } = await import(pathToFileURL(join(dir, 'report.mjs')))
    report(JSON.parse(read(join(dir, 'results.json'))))
    return console.log(`Rendered my-work/${number}/index.html`)
  }
  if (command === 'teach' && number === '6') {
    const source = join(kit, 'skill.md')
    const targets = ['.agents', '.claude'].map((provider) => {
      const skills = join(root, provider, 'skills')
      check(join(root, provider))
      check(skills)
      const target = join(skills, 'my-review', 'SKILL.md')
      check(dirname(target))
      check(target)
      if (existsSync(target) && read(target) !== read(source))
        throw Error(
          'A different my-review exists. Keep it and ask the learner before choosing another name.',
        )
      return target
    })
    for (const target of targets) {
      folder(dirname(target))
      seed(source, target)
    }
    return console.log(
      'Created or checked my-review for both providers. Open a fresh chat to test it.',
    )
  }
  throw Error('Choose tour, status, start N, next N, render N or teach 6.')
}
run().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
