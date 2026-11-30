---
description: Diagnose one failing test and propose a fix as a diff (test-healer agent); applies it only after I reply "apply"
argument-hint: <spec file or test title>
model: sonnet
---

# /heal $ARGUMENTS

If `$ARGUMENTS` is empty, ask which spec or test title and stop.

1. **Diagnose.** Use the `test-healer` subagent (`.claude/agents/test-healer.md`, Opus, read-only)
   with this prompt: "Failing test: `$ARGUMENTS`. Follow your instructions."
2. **Show** its class, evidence, diff and validation commands as it returned them. If it says the
   test passes, is flaky, or is an app defect or an environment problem, report that and stop.
3. **Wait for "apply".** Edit nothing before I reply "apply"; then apply exactly the diff I saw,
   nothing more.
4. **Validate:** `npm run lint`, `npx tsc --noEmit`, `npx prettier --check .` and the test file with
   `--reporter=list --workers=1 --retries=0 --trace retain-on-failure`. For a fix to a test that
   asserts something, flip the expected value the healer named once, see the test go red, and
   restore it.
5. **If it is still red**, start `test-healer` again with the new failure (at most **3** attempts in
   all), show its new diff and wait for "apply" again.
6. **Report** the class, the files changed and the validator results. Ask before committing.

The healer's "Never" list applies to this session too: no change may weaken a test, and an app
defect never gets a test edited to match the bug.
