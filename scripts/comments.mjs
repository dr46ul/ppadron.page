/**
 * Fails on a comment over three lines of prose that this change touched.
 *   pnpm comments          the staged change (the pre-commit hook)
 *   pnpm comments <base>   everything since <base> (CI, on a pull request)
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import process from 'node:process'

const MAX_LINES = 3

const base = process.argv[2]
const diff = execFileSync('git', [
  'diff',
  ...(base
    ? [`${base}...HEAD`]
    : ['--cached']),
  '--unified=0',
  '--diff-filter=AM',
  '--',
  '*.ts',
  '*.vue',
  '*.js',
  '*.mjs',
], { encoding: 'utf8' })

const added = new Map()
let file
for (const line of diff.split('\n')) {
  const path = line.match(/^\+\+\+ b\/(.*)/)?.[1]
  if (path)
    file = path
  const hunk = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/)
  if (hunk) {
    const start = Number(hunk[1])
    const lines = added.get(file) ?? new Set()
    for (let n = start; n < start + Number(hunk[2] ?? 1); n++)
      lines.add(n)
    added.set(file, lines)
  }
}

// Prose only: the delimiters, blank lines and an @example and what follows it
// are not counted, so a short reason with a worked example still passes.
function comments(source) {
  const lines = source.split('\n')
  const found = []
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].trim()
    let end = i
    if (text.startsWith('/*')) {
      while (end < lines.length - 1 && !lines[end].includes('*/'))
        end++
    }
    else if (text.startsWith('//')) {
      while (end < lines.length - 1 && lines[end + 1].trim().startsWith('//'))
        end++
    }
    else {
      continue
    }
    const body = lines.slice(i, end + 1).map(line => line.trim().replace(/^(\/\*\*?|\*\/|\/\/|\*)/, '').replace(/\*\/$/, '').trim())
    const example = body.findIndex(line => line.startsWith('@example'))
    const prose = (example === -1
      ? body
      : body.slice(0, example)).filter(Boolean)
    found.push({ first: i + 1, last: end + 1, prose: prose.length })
    i = end
  }
  return found
}

const failures = []
for (const [path, lines] of added) {
  for (const { first, last, prose } of comments(readFileSync(path, 'utf8'))) {
    let touched = false
    for (let n = first; n <= last; n++)
      touched ||= lines.has(n)
    if (touched && prose > MAX_LINES)
      failures.push(`${path}:${first}  ${prose} lines of comment; keep the reason to ${MAX_LINES}`)
  }
}

if (failures.length) {
  console.error(failures.join('\n'))
  console.error('\nA comment carries one reason (.agents/rules/comments.md). Cut it, or let a clearer name say it.')
  process.exit(1)
}
