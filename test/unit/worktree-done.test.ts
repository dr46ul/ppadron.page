import type { Worktree } from '~~/scripts/worktree-done'
import { describe, expect, it } from 'vitest'
import { objections } from '~~/scripts/worktree-done'

/** A worktree whose one commit was merged in PR 7, with nothing left in it but generated files. */
function worktree(overrides: Partial<Worktree> = {}): Worktree {
  return {
    branch: 'feat/logo',
    head: 'b2',
    status: '!! .husky/_/\n!! .nuxt/\n!! node_modules/\n',
    merged: [
      {
        number: 7,
        commits: ['a1', 'b2'],
      },
    ],
    ...overrides,
  }
}

describe('objections to removing a worktree', () => {
  it('has none when its work is merged and only generated files are left', () => {
    expect(objections(worktree())).toEqual([])
  })

  it('has none when the PR gained a commit on GitHub after the last one here', () => {
    expect(objections(worktree({
      merged: [
        {
          number: 7,
          commits: ['b2', 'c3'],
        },
      ],
    }))).toEqual([])
  })

  it('objects when no PR from the branch was merged', () => {
    expect(objections(worktree({ merged: [] }))).toEqual(['no merged PR from feat/logo'])
  })

  it('objects to a commit made after the merge', () => {
    expect(objections(worktree({ head: 'd4' }))).toEqual(['d4 is in no merged PR from feat/logo (#7)'])
  })

  it('objects to a worktree on no branch, whose PR cannot be looked up', () => {
    expect(objections(worktree({ branch: undefined }))).toEqual(['it is on no branch'])
  })

  it('names every changed, untracked and ignored file that would be lost', () => {
    expect(objections(worktree({ status: ' M app/app.vue\n?? notes.md\n!! .env\n!! coverage/\n' })))
      .toEqual(['it holds files that are nowhere else:\n   M app/app.vue\n  ?? notes.md\n  !! .env'])
  })

  it('does not take a file named like a generated folder for one', () => {
    expect(objections(worktree({ status: '!! coverage.log\n' })))
      .toEqual(['it holds files that are nowhere else:\n  !! coverage.log'])
  })
})
