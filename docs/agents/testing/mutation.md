# Proving a test that starts green

A test for code that already works is green on its first run, so breaking the code
is the only proof it can fail.

1. **Commit the green change.** Each mutation is reverted with
   `git checkout -- <file>`, which restores `HEAD` and would delete uncommitted work.
2. **Break the code one way**, for each behaviour the new tests name. In a script,
   stop on a mutation that did not apply, or the run is against unbroken code:

   ```sh
   if git diff --quiet -- "$FILE"; then
     echo "mutation did not apply"
     return
   fi
   ```

3. **Run the tests, note which went red, then revert.**

Done when every new test has gone red for a mutation of the behaviour it names, and
the tree is clean and green again. Every mutation killing exactly the same tests
means the mutations are not applying.
