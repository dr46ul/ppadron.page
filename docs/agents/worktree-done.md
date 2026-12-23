# What `pnpm worktree:done` prints

`<name>` is the folder under `.worktrees/`, not the branch, and the command works
from any checkout. Paths are shortened here.

## The PR is merged

```console
$ pnpm worktree:done error-page
Removed …/.worktrees/error-page and feat/error-page.
main is at 635e710 feat: make the error page look like the Session (#241)
```

## The PR is still open

Nothing is touched. Run it again after the merge:

```console
$ pnpm worktree:done error-page
Left …/.worktrees/error-page alone:
- no merged PR from feat/error-page
```

## There is a commit the PR never held

One made after the merge, say. It needs a PR of its own, from a new branch:

```console
$ pnpm worktree:done error-page
Left …/.worktrees/error-page alone:
- <commit> is in no merged PR from feat/error-page (#241)
```

## There are files that exist only there

They are listed the way `git status --porcelain --ignored` prints them: `??`
untracked, ` M` changed, `!!` ignored. Look at what they hold, move what is worth
keeping, then run it again. Committing them does not help: the merged PR never
held that commit.

```console
$ pnpm worktree:done error-page
Left …/.worktrees/error-page alone:
- it holds files that are nowhere else:
  ?? notes.md
  !! .env
```
