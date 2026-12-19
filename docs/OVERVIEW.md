# Overview: how this repository fits together

A one-page map. The [README](../README.md) has the reasoning and the findings.

**In one sentence:** one Playwright test suite for a public demo shop. The API tests run in CI; the
UI tests run on a developer's machine, because the shop's bot protection challenges CI runners.

## From an idea to a merged test

1. **Explore and plan.** Look at the live page, then write a plan in [`plans/`](../plans/): who uses
   it, what has to work, and scenarios ranked P1 (most important) to P5.
2. **Write the tests**, highest priority first.
3. **Run them locally.** This is the only place the UI tests run.
4. **Commit.** A pre-commit hook checks the changed files for lint, formatting and the project rules.
5. **Open a pull request.** GitHub runs the checks below. `main` accepts nothing without one.
6. **Merge** when the required checks are green.

AI agents can do steps 1 and 2 and help when a test fails. A person approves each result:

| Command                    | What it does                                            |
| -------------------------- | ------------------------------------------------------- |
| `/page <name>`             | Explores a page and writes the plan                     |
| `/codetest <name> <P1-P5>` | Writes the tests; a second agent reviews them           |
| `/heal <test>`             | Finds out why one test fails and proposes a fix         |
| `/issue <finding>`         | Drafts a bug report for a finding a person has verified |

## What runs, and when

| What                   | What it checks                                                          | When                                       | Blocks a merge?                     |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------- |
| **Lint**               | Code rules, types, formatting, unit tests                               | Pull requests, `main`                      | Yes                                 |
| **Security**           | Leaked secrets, vulnerable packages, unsafe code                        | Pull requests, `main`, weekly              | Yes                                 |
| **Playwright Tests**   | The API tests; scheduled and manual runs also send timings to Grafana   | Pull requests, `main`, every 6 hours       | Yes                                 |
| **Reusable API Tests** | The same API tests, for other repositories                              | When another repository calls it           | Yes, in the [demo repository][gate] |
| **Azure pipeline**     | The same API tests, with results in Azure DevOps                        | Pull requests, `main`, daily               | No                                  |
| **Auto-triage**        | When the API tests fail, an AI agent says why: test, app or environment | After a failed Playwright Tests run        | No                                  |
| **Skill Lint**         | The rule files the AI agents follow                                     | When those files or version numbers change | No                                  |
| **Scorecard**          | Supply-chain security score, shown as a badge                           | `main`, weekly                             | No                                  |
| **UI tests**           | Login, search, product page, checkout                                   | Locally, by hand                           | No                                  |

**Reusable API Tests shows no runs here, and that is normal.** GitHub lists them under the repository
that made the call: see [cross-repo-quality-gate][gate].

[gate]: https://github.com/QAGost/cross-repo-quality-gate/actions

## Where things are

| Folder                        | What is in it                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [`plans/`](../plans/)         | Test plans. Start here to see why a test exists                                                                               |
| [`tests/app/`](../tests/app/) | The tests: `api/`, `functional/` (one feature), `e2e/` (a whole journey)                                                      |
| [`pages/`](../pages/)         | Page objects: how to find and use things on each page                                                                         |
| [`fixtures/`](../fixtures/)   | What each test gets handed: page objects, API client, timing. [`test-options.ts`](../fixtures/pom/test-options.ts) joins them |
| `fixtures/api/schemas/`       | The exact shape each API response must have                                                                                   |
| [`helpers/`](../helpers/)     | Plain functions, such as creating the test user or finding a product in stock                                                 |
| [`test-data/`](../test-data/) | Generated data (`factories/`) and fixed sets (`static/`)                                                                      |
| [`enums/`](../enums/)         | Page addresses, API paths and messages, each written once                                                                     |
| [`reporters/`](../reporters/) | Sends API timings to Grafana ([plan](../plans/perf-trends.md))                                                                |
| [`docs/`](../docs/)           | Bug reports and the [checklist of findings](manual-verification.md)                                                           |
| [`.claude/`](../.claude/)     | The agents, commands and rules they follow. [`AGENTS.md`](../AGENTS.md) holds the main rules                                  |

## Commands you need

```bash
npx playwright test                    # everything, UI included
npx playwright test --project=api      # API tests only, as in CI
npx playwright test <file> --headed    # one file, with the browser visible
npx playwright show-report             # open the last report
npm run lint                           # code rules
```

## When something is red

- **A UI test:** run it again first. The shop is shared and resets its data every hour, at about the
  full hour, so a run that crosses it can fail. Still red: `/heal <test>`.
- **The API tests in CI:** the shop's API may be down. Re-run the job; if it stays red, the API
  changed or a test broke.
- **A test marked `test.fail()` that now "unexpectedly passes":** good news. The shop fixed a known
  bug, so remove the mark.
- **Lint:** run `npm run lint` and `npx prettier --write .`, then commit the result.
