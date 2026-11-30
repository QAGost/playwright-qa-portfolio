---
description: Explore one page of practicesoftwaretesting.com and write a P1-P5 test plan to plans/<name>.md (no test code), via the test-planner agent
argument-hint: <name>
model: sonnet
---

# /page $ARGUMENTS

If `$ARGUMENTS` is empty, ask which page to explore and stop.

1. **Plan.** Use the `test-planner` subagent (`.claude/agents/test-planner.md`, Opus) with this
   prompt: "Page name: `$ARGUMENTS`. Follow your instructions." Add nothing else.
2. **Relay.** If it returned a question instead of a plan, show me the question and stop. Once I
   answer, start `test-planner` again with the page name and my answer.
3. **Report** what it returned: the plan path, the scenario count per priority, the likely defects
   and business-rule mismatches, the confidence score and the open questions.
4. **Stop for review.** Ask me to review `plans/$ARGUMENTS.md`. Do not continue to `/codetest`.
