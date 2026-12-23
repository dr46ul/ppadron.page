# Worktrees

Where a git worktree goes in this repo, and why the location is not negotiable.

## The rule

**Every worktree lives under `.worktrees/<name>/` at the root of the main
checkout.** Not `.claude/worktrees/`, not a sibling directory, not `/tmp`.

```bash
git worktree add .worktrees/<name> -b <branch>
```

One directory means one ignore entry per tool, and every tool that walks the
repository already has it:

| Tool                       | Where `.worktrees` is ignored                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| git                        | `.gitignore`                                                                                                                             |
| ESLint (`pnpm lint`)       | `ignores` in `eslint.config.js`                                                                                                          |
| Nuxt / Vite dev server     | `ignore` in `nuxt.config.ts`                                                                                                             |
| vue-tsc (`pnpm typecheck`) | Nothing to add: Nuxt's generated tsconfigs, and the test directories `nuxt.config.ts` adds to them, are all anchored paths, never `**/*` |
| Vitest (`pnpm test`)       | Nothing to add: every project's `include` is anchored to `test/<project>/`                                                               |
| lint-staged                | Nothing to add: it only sees staged files, and nothing under `.worktrees` is ever staged                                                 |

A worktree anywhere else is a full second copy of the repo that `eslint .`
would lint on the wrong branch and the Vite watcher would react to. That is
what happened with `.claude/worktrees/` before this rule existed.

## Claude Code

Claude Code's own default is `.claude/worktrees/`, and there is no setting to
change it, so `.claude/settings.json` registers a `WorktreeCreate` hook that
replaces the default. It is shared with the repo, so it applies to
`claude --worktree <name>`, the `EnterWorktree` tool, subagents with
`isolation: "worktree"` and background sessions alike.

- `.claude/hooks/worktree-create.sh` creates `.worktrees/<name>` on a
  `worktree-<name>` branch from the remote default branch, mirroring Claude
  Code's default, then runs `pnpm install --frozen-lockfile` so lint,
  typecheck and tests work immediately. If the install fails, it removes the
  worktree and fails too. Called from inside a worktree, it still
  resolves the main checkout, so worktrees never nest.
- `.claude/hooks/worktree-remove.sh` removes the worktree and its
  `worktree-<name>` branch. It refuses any path outside `.worktrees/`.
- `.claude/hooks/guard-git.ts`, a `PreToolUse` hook on Bash, covers what the
  two above never see: it denies a `git worktree add` typed into Bash whose
  path is outside `.worktrees/`, and asks before a `git switch` or a branch
  `git checkout` on a tree with uncommitted changes, which the switch would
  carry along. The main checkout often holds work of Pavel's in progress, so
  a task unrelated to it belongs in a worktree.

Because a `WorktreeCreate` hook replaces Claude Code's git handling entirely,
`.worktreeinclude` and the `worktree.*` settings (`baseRef`, `sparsePaths`,
`symlinkDirectories`) are not applied. If one of those is ever needed, add it
to the create script.

## Cleaning up

Once the PR is merged, run `pnpm worktree:done <name>`. It removes the worktree
and its branch, then brings `main` up to date if the main checkout is clean and
on it. It refuses when anything would be lost, and names what: a commit in no
merged PR, a changed or untracked file, or an ignored one that no tool writes
again, such as `.env`.

`<name>` is the folder under `.worktrees/`, not the branch, and the command works
from any checkout. For a merged PR (paths shortened here):

```console
$ pnpm worktree:done error-page
Removed …/.worktrees/error-page and feat/error-page.
main is at 635e710 feat: make the error page look like the Session (#241)
```

If the PR is still open, nothing is touched:

```console
$ pnpm worktree:done error-page
Left …/.worktrees/error-page alone:
- no merged PR from feat/error-page
```

A commit made after the merge is refused too, as
`<commit> is in no merged PR from feat/error-page (#241)`.

So are files that exist only there, listed the way
`git status --porcelain --ignored` prints them (`??` untracked, ` M` changed,
`!!` ignored). Move or delete them, then run it again:

```console
$ pnpm worktree:done error-page
Left …/.worktrees/error-page alone:
- it holds files that are nowhere else:
  ?? notes.md
  !! .env
```

`git worktree list` shows what exists. For a worktree that never had a PR, look
at what it holds first, then `git worktree remove --force .worktrees/<name>`.
`git worktree prune` clears entries whose directory is already gone.
