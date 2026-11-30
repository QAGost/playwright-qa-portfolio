---
description: Write the tests for one priority of plans/<name>.md (test-writer agent), then have them checked independently (test-reviewer agent) and report both
argument-hint: <name> <priority P1-P5>
model: sonnet
---

# /codetest $ARGUMENTS

The first word of `$ARGUMENTS` is `<name>`, the second is `<priority>`. Running this command is my
approval of the `<priority>` slice of `plans/<name>.md`.

1. **Check.** If `<name>` or `<priority>` is missing, or `<priority>` is not one of `P1`-`P5`, ask
   and stop. If `plans/<name>.md` does not exist, say to run `/page <name>` first and stop.
2. **Write.** Use the `test-writer` subagent (`.claude/agents/test-writer.md`, Sonnet) with this
   prompt: "Name: `<name>`. Priority: `<priority>`. Follow your instructions."
3. **Relay.** If it returned a question, show it to me and stop. Once I answer, start
   `test-writer` again with the name, the priority and my answer.
4. **List the files** the writer created or changed, from `git status --porcelain` (not from its
   report).
5. **Review.** Use the `test-reviewer` subagent (`.claude/agents/test-reviewer.md`, Opus) with
   only this prompt: "Plan: `plans/<name>.md`. Priority: `<priority>`. Files: <the list from
   step 4>. Follow your instructions." Never pass on the writer's report, reasoning or
   test results: the reviewer must reach its own verdict.
6. **Report both, side by side:** the writer's report, then the reviewer's verdict and findings
   verbatim. Where they disagree (the writer says green, the reviewer found a surviving mutant,
   a flaky run or an unchecked step), say so first.
7. **Stop.** Fix nothing the reviewer found unless I ask. Do not commit; ask first.
