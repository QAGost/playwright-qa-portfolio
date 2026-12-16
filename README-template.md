# Agentic Playwright E2E with triage and self-healing

## Approach

[2–3 sentences: what I built, for which app, and why I scoped it this way in 3 hours.]

## How it works

1. Playwright E2E tests cover the critical user flows.
2. GitHub Actions runs them on every push [and on a schedule].
3. On failure, a triage step labels each failure:
    - PRODUCT_BUG: the app behaves wrongly. Stays red, reported with trace, screenshot and logs.
    - TEST_ISSUE: a locator or timing problem. Eligible for healing.
    - ENVIRONMENT: app down, network or config. Flagged and retried once, never healed.
4. The healer fixes TEST_ISSUE failures, re-runs the test, and reports the result.

## Guardrails

- Healing may change locators and waits only. It never changes assertions or expected values.
- At most 2 heal attempts per test; the healed test must pass on re-run.
- Every heal is logged: test, old and new locator, reason.
- Heals are proposed for human review [as a pull request], never committed automatically.
- A test that needs healing often is flagged for a person to look at.

## Demo

Three planted failures, one per category, and what the pipeline did with each:
| Planted failure | Expected | Result |
|---|---|---|
| Renamed button | Healed | [ ] |
| Wrong value shown | Stays red as product bug | [ ] |
| App URL wrong / server down | Flagged as environment | [ ] |

## What I'd do next

- [e.g. run in Azure Playwright Workspaces, an independent reviewer model on each heal, API/data checks after UI steps, dashboards]

## How AI was used

- Built with [Claude Code / model]; reviewed with [Gemini] as an independent second model.
- What I checked, and what I rejected or changed: [fill in]
