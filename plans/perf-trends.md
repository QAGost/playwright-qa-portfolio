# Plan: API response-time trends in Grafana

- Layer: observability over the existing API suite. No new tests and no assertions on timings:
  the suite records how long each API call took, and a dashboard shows whether that drifts.
- Source of samples: the scheduled CI run of `playwright.yml` (`--project=api`), every 6 hours
  from 06:17 UTC (decision B).
- Destination: Grafana Cloud, free tier (10k active series, 14 days metrics retention, no card;
  checked 2026-12-10 on grafana.com/pricing).
- Status: Reviewed 2026-12-10; decisions A to E taken by the repo owner (recommendations
  accepted). Grafana token secret and the URL and user variables are set on the repository.
  Built 2026-12-11 (branch `feat/perf-trends`): API timing, the `measure` fixture with its first
  use in the login spec, the reporter and its unit tests, the 6-hour schedule. Checked locally:
  a fake token is rejected by Grafana with 401, and a local sink received the expected lines.
  The first manual CI run with the real token (2026-12-13) pushed 5 series from 16 samples.
  Next: the dashboard (`docs/grafana/`) and its README link, after a few days of data.

## Why, and why now

1. **Slow is a defect users feel before anything fails.** Functional tests pass at 200 ms and at
   2 s. A trend catches the slow creep that no assertion is set up to see.
2. **It is the monitoring half of the performance story.** The k6 repository answers "how does
   it behave under load?". This answers "did a normal call get slower this week?". Both can feed
   one Grafana dashboard.
3. **It costs the test code nothing.** Every API call in the suite already goes through one
   function (`fixtures/api/plain-function.ts`), so timing is measured in one place and no spec
   changes.

## Who uses this, and what they need

| User                          | Need                                       | Must work                                             |
| ----------------------------- | ------------------------------------------ | ----------------------------------------------------- |
| The QA owner (me)             | See a slowdown early, per endpoint         | A per-endpoint chart over the last 14 days            |
| A developer of the app        | Know which call got slower, and since when | Endpoint and method on every series; run time stamped |
| A reviewer of this repository | See the pattern working without an account | A public dashboard link in the README                 |
| Anyone running the suite      | Nothing changes for them                   | No push and no failure without the Grafana settings   |

## Design

```
playwright.yml (scheduled and manual runs only)
  └─ npx playwright test --project=api
       ├─ apiRequest() times each call ─▶ test annotation {method, endpoint, status, ms}
       └─ perf-trends reporter (onEnd)
            ├─ keeps passing results only
            ├─ groups by method + endpoint + status class, takes median, max, count
            └─ POSTs one batch (Influx line protocol) to Grafana Cloud ─▶ dashboard, alert
```

1. **Measure at the single choke point.** `apiRequest()` in `fixtures/api/plain-function.ts`
   wraps the `request.get/post/...` call with a monotonic clock and returns the duration with the
   status and body. The `apiRequest` fixture records it as a test annotation (`type: 'perf'`,
   `kind: 'api'`; the `measure` fixture below writes `kind: 'action'`).
   Specs do not change. Built 2026-12-11: the example helper fixture (`createdResource`) calls
   `plain-function.ts` directly and is not timed; a real helper fixture would record the
   `durationMs` the function now returns.
2. **Name endpoints by template, not by URL.** `/users/01JX.../` becomes `/users/{id}`, and the
   query string is dropped, so one endpoint is one series whatever the ids. The path is matched
   against `ApiEndpoints` in `enums/app/app.ts`, so an invalid id in a negative test cannot add a
   series; a path missing from the enum is labelled `other`.
3. **Aggregate per run, in a custom reporter** (`reporters/perf-trends.ts`, registered in
   `playwright.config.ts`). It reads the annotations in `onTestEnd` from passing results only,
   and in `onEnd` sends one data point per
   endpoint: `median_ms`, `max_ms`, `count`. A run where the site is down sends nothing.
   Changed while building (2026-12-11): a passing retry counts too. Each attempt times its own
   calls, so a clean retry is a valid sample; only a failed attempt is dropped, because its
   timings describe the failure (timeouts). The first plan dropped every retry.
4. **Push only from scheduled and manual runs.** The reporter is a no-op unless all three Grafana
   values are set, and the workflow passes them only when `github.event_name` is `schedule` or
   `workflow_dispatch` (manual runs need write access; they are how the first push is checked).
   Local runs, pull requests (forks get no secrets anyway) and the Azure pipeline never push. A
   failed push logs a warning and never fails the run.
5. **Dashboard and alert live in Grafana**, exported as JSON into `docs/grafana/` so they are
   reviewed like code.

## What gets measured

Labels on every point: `method`, `endpoint`, `status_class` (`2xx`, `4xx`, `5xx`), `source`
(`ci-schedule`). Roughly 10 endpoints × 3 values × 2 status classes, about 60 series, far below
the 10k limit.

| Endpoint (from `ApiEndpoints`)      | Why it matters                                |
| ----------------------------------- | --------------------------------------------- |
| `POST /users/login`                 | Every session starts here                     |
| `GET /users/me`                     | The call behind every logged-in page          |
| `POST /users/register`              | New customers                                 |
| `GET /products`, `/products/search` | Browsing, the most common traffic             |
| `POST /carts`, `/invoices`          | Money paths, once the suite covers them in CI |

Error answers (`4xx`) are kept as their own series: a 401 that takes 3 s is a finding too, but it
must not blur the `2xx` trend.

**What this is not: UI load time.** An API timing is the backend's share of a user action. A UI
login also loads the page, starts the app, draws the form and, after the click, loads and draws
the account page. A front-end slowdown (a bigger bundle, slow rendering, a slow third-party
script) shows up there and never in the API trend. The next section covers that half.

## UI action timings: the `measure` fixture

The user-facing metric is **time from an action until the element the user waits for is
visible**: click "Login", stop the clock when the account page heading appears. A fixture makes
that explicit in the spec:

```ts
await measure(PerfMetrics.UI_LOGIN, async () => {
    await loginPage.submit(user);
    await accountPage.heading.waitFor({ state: 'visible' });
});
await expect(accountPage.heading).toBeVisible();
```

Design rules:

1. **No `page` dependency.** The fixture asks for no other fixture, so an API test that uses it
   never launches a browser (CI installs none).
2. **Time with `locator.waitFor()`, assert after.** `expect(...).toBeVisible()` re-checks at
   growing intervals (100, 250, 500 ms…), which can add hundreds of milliseconds to the timing;
   `waitFor` returns as soon as the element appears.
3. **Time only the action.** The clock starts at the action and stops at the locator; data setup
   and navigation to the starting page stay outside.
4. **One annotation per sample, written at once:** `type: 'perf'`, the same type as the API
   timings, with `{ kind: 'action', metric, ms }`. One reporter ships both, and drops samples from
   failed attempts (it reads the attempt's status, so the sample needs no retry field).
5. **Visible in reports.** The action runs inside `test.step('<metric> (timed)')`, so it appears
   by name in the HTML report and the trace.
6. **Repo rules.** `fixtures/perf/perf-fixture.ts`, merged into `fixtures/pom/test-options.ts`
   (specs import only from there); metric names in a `PerfMetrics` enum in `enums/util/perf.ts`;
   the fixture returns the action's result, so it can wrap any call.

**Where UI timings are pushed.** Only from a consistent machine; laptop numbers vary with Wi-Fi
and load and would make the trend meaningless. Today the UI runs on laptops only (Cloudflare
blocks CI runners), so UI timings go to the HTML report and are not pushed. Two routes to a
consistent source, to try in this order:

1. **Grafana Synthetic Monitoring browser check:** a k6 browser script (same idea: click, wait for
   the locator) runs from Grafana's probes on a schedule and writes into the same stack. Open
   question: whether Cloudflare challenges the probes. One trial check settles it.
2. **The Docker copy of the app in CI** (pending Testsmith's answer): the Playwright UI specs run on
   the scheduled CI run, and `measure` samples are pushed like the API ones, labelled
   `kind="action"`.

## Dashboard and alert

- **Panels:** per endpoint, the per-run median with the 14-day range shaded; a table of this week's
  median against last week's, sorted by change.
- **Alert (later, phase 2):** the 7-day median of an endpoint more than 30 % above the previous 7
  days, three days running. It notifies by email and never fails a build. The 14-day retention
  fits that comparison exactly. The 30 % and three days are starting values to tune against real
  noise.
- **Public view:** a shared (public) dashboard link in the README, so reviewers see live data.

## How to read it honestly

- **One sample source.** GitHub's runners are in Azure data centres; timings are "as seen from CI",
  network included. That is consistent day to day, which is what a trend needs, but it is the
  backend's share of an action, not what a customer in a browser sees (see "What this is not").
- **Connection time is included.** Each test opens its own connection, so its first call also pays
  for the connection setup. Adding or removing tests changes that mix and can shift a line without
  the site getting slower; check the `count` field before reading a step as a slowdown.
- **A demo site I do not control.** A slowdown here is a signal to show the pattern, not a finding
  to fix. On a real product the same setup points at staging, and an alert opens a ticket.
- **Few points.** Four runs a day give about 56 points per endpoint in the retention window:
  enough for a trend, still thin for percentiles. The 95th percentile on the dashboard is a
  smoothing aid, not a service-level figure.

## Out of scope

- **Pushing UI timings** until a consistent source exists (see the `measure` section). The fixture
  itself is in scope. Page-load metrics (Navigation Timing, Web Vitals) wait for the same.
- **Load:** k6, separate repository. Pushing k6 results to the same Grafana stack is a k6-repo task.
- **Failing builds on timings:** trends only. A timing assertion against a third-party site would
  fail on network weather.
- **History beyond 14 days:** see question A.

## Decisions

**A to E decided 2026-12-10: the repo owner accepted all five recommendations.** The questions
follow for the record.

- **A. History beyond 14 days?** Recommended: not now. 14 days shows the pattern and fits the
  alert. Later option: each scheduled run also appends its summary to a `perf-data` branch as JSON
  lines, and Grafana reads that file through its Infinity data source for unlimited history. Cost:
  that job needs `contents: write`, which OpenSSF Scorecard may score down.
- **B. Run more often?** Recommended: every 6 hours instead of daily, for about 56 points per
  endpoint in 14 days. Load stays gentle (about 15 API calls per run). Alternative: keep daily.
- **C. Push format.** Recommended: Influx line protocol to Grafana Cloud's metrics push endpoint:
  plain text over one HTTPS POST, no new dependency. Alternative: OTLP over HTTP (more standard,
  needs the OpenTelemetry SDK). Endpoint checked 2026-12-10 without credentials: the Influx path
  `/api/v1/push/influx/write` sits on the stack's Prometheus host and answers 401 (a made-up path
  answers 404; a separate `influx-` host does not exist). Remote write (`/api/prom/push`) needs
  Protobuf and Snappy, so it is the fallback, not the default. Whether the token and payload are
  accepted is the first build step: one manual run.
- **D. Where the reporter lives.** Recommended: a new top-level `reporters/` folder (it is not a
  helper or a fixture). It needs a small unit test (endpoint templating and line formatting),
  run in the Lint workflow like `lint/quarantine.test.mjs`.
- **E. Variable names.** Proposed: `GRAFANA_METRICS_URL` and `GRAFANA_METRICS_USER` as
  repository Actions **variables** (not sensitive, visible in logs for debugging), and
  `GRAFANA_METRICS_TOKEN` as a repository **secret** (access policy scoped to the stack,
  `metrics:write` only). All three are listed in `env/.env.example` as optional. Set on the
  repository 2026-12-10: the secret by the repo owner, the two variables through the GitHub CLI.

## Proposal

- Scope: `plans/perf-trends.md` only; code follows after review. Then: `plain-function.ts` and
  `api-request-fixture.ts` (timing and annotation), the `measure` fixture
  (`fixtures/perf/perf-fixture.ts`, `fixtures/pom/test-options.ts`, `enums/util/perf.ts`) and a
  first use in the login spec, `reporters/perf-trends.ts` and its unit test,
  `playwright.config.ts` (register the reporter), `playwright.yml` (Grafana values on schedule
  and manual runs; cron every 6 hours), `env/.env.example`, `docs/grafana/` (dashboard JSON),
  README (link and a short section).
- Confidence: 8 (high)
- Rationale:
    - +: one existing choke point for every API call; no spec changes.
    - +: the free tier covers the volume by two orders of magnitude.
    - +: push is opt-in by configuration, so nothing changes for local runs, PRs or forks.
    - +: decisions A to E taken; endpoint, user id and token in place.
    - +: token and payload accepted by the first manual run (2026-12-13).
- Unknowns: whether Cloudflare
  lets Grafana's Synthetic Monitoring probes through (settled by one trial check, and only
  affects when UI timings are pushed).
