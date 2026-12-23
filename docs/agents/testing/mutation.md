# Proving a test can fail

A test written against code that already works is green from the start, which
proves nothing. Break the code one way at a time and check that the test goes
red — and that it is the one that catches it. `useSession.ts` was covered this
way; the mutations and what each killed are on issue #14, and `Terminal.vue`'s
25 on issue #18.

**Sometimes the mutation is the only proof there is.** An assertion added to
`ssr.test.ts` against Content the page already prints is green on its first run,
and no ordering of the work makes it red — the code it tests shipped long ago.
There is nothing to do but break the render one way at a time; `ssr.test.ts`'s
seven are on issue #29. The same applies to any assertion added to code that
already works.

**Commit the green change before you mutate, and make the script refuse to run
a mutation that did not apply.** A mutation script reverts each break with
`git checkout -- <file>`, which restores from `HEAD` — so if the code under test
is still only in the working tree, the first revert deletes it. Every later
mutation then edits a file that no longer contains what it was looking for,
silently changes nothing, and runs against unmutated code. The failures that
come back are real, identical for every mutation, and prove nothing; the tell is
that each "mutation" kills exactly the same tests. Guard it:

```sh
if git diff --quiet -- "$FILE"; then
  echo "mutation did not apply"
  return
fi
```

This cost a re-apply and one worthless run on issue #47, using a script copied
from issue #29 — where the code under test was already merged, so reverting was
safe there and destructive here.
