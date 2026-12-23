/**
 * `pnpm worktree:done <name>` removes a worktree whose PR is merged, with its
 * branch, and brings `main` up to date. It refuses when that would lose
 * anything. Node runs this file directly, types stripped.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export interface Worktree {
  /** `undefined` on a detached HEAD. */
  branch: string | undefined
  head: string
  /** `git status --porcelain --ignored`. */
  status: string
  /** The merged PRs opened from the branch, with the commits each one held. */
  merged: { number: number, commits: string[] }[]
}

// What an install, a build or a test run writes again. Anything else git
// ignores, a filled-in `.env` above all, exists nowhere but here.
const GENERATED = new Set([
  '.husky/_/',
  '.nuxt/',
  '.output/',
  'coverage/',
  'node_modules/',
])

export function objections({ branch, head, status, merged }: Worktree): string[] {
  const found: string[] = []

  if (!branch)
    found.push('it is on no branch')
  else if (merged.length === 0)
    found.push(`no merged PR from ${branch}`)
  // Asked of all the PR's commits rather than its last: a suggestion applied on
  // GitHub adds one that was never pulled here, and nothing is lost with it.
  else if (!merged.some(({ commits }) => commits.includes(head)))
    found.push(`${head} is in no merged PR from ${branch} (${merged.map(({ number }) => `#${number}`).join(', ')})`)

  const lost = status.split('\n').filter(line => line && !(line.startsWith('!! ') && GENERATED.has(line.slice(3))))
  if (lost.length > 0)
    found.push(['it holds files that are nowhere else:', ...lost].join('\n  '))

  return found
}

function run(command: string, ...args: string[]) {
  return execFileSync(command, args, { encoding: 'utf8' })
}

function mergedFrom(branch: string): Worktree['merged'] {
  const prs: { number: number, commits: { oid: string }[] }[] = JSON.parse(
    run('gh', 'pr', 'list', '--head', branch, '--state', 'merged', '--json', 'number,commits'),
  )
  return prs.map(({ number, commits }) => ({
    number,
    commits: commits.map(({ oid }) => oid),
  }))
}

function main(name: string | undefined) {
  const root = dirname(run('git', 'rev-parse', '--path-format=absolute', '--git-common-dir').trim())
  // A bare name only: a path could climb out of .worktrees/.
  if (!name || !/^[\w-][\w.-]*$/.test(name)) {
    console.error('usage: pnpm worktree:done <name>, the folder under .worktrees/')
    return 1
  }

  const path = join(root, '.worktrees', name)
  // Without a `.git` of its own, git would answer for the main checkout.
  if (!existsSync(join(path, '.git'))) {
    console.error(`There is no worktree at ${path}.`)
    return 1
  }

  const branch = run('git', '-C', path, 'branch', '--show-current').trim() || undefined
  const against = objections({
    branch,
    head: run('git', '-C', path, 'rev-parse', 'HEAD').trim(),
    status: run('git', '-C', path, 'status', '--porcelain', '--ignored'),
    merged: branch
      ? mergedFrom(branch)
      : [],
  })
  if (!branch || against.length > 0) {
    console.error([`Left ${path} alone:`, ...against].join('\n- '))
    return 1
  }

  // The worktree may be where this was started from, and it is about to go.
  process.chdir(root)
  // No --force: git then checks for changed files once more by itself.
  run('git', 'worktree', 'remove', path)
  // -D, because a squash merge leaves the branch looking unmerged.
  run('git', 'branch', '-D', branch)
  console.log(`Removed ${path} and ${branch}.`)

  run('git', 'fetch', '--quiet', '--prune', 'origin')
  if (run('git', 'branch', '--show-current').trim() !== 'main' || run('git', 'status', '--porcelain')) {
    console.log('Left the main checkout as it is: it is not on a clean main.')
    return 0
  }
  run('git', 'merge', '--quiet', '--ff-only', 'origin/main')
  console.log(`main is at ${run('git', 'log', '-1', '--format=%h %s').trim()}`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv[2])
