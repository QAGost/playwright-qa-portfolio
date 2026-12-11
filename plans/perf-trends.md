# Plan: API response-time trends in Grafana

- Layer: observability over the existing API suite. No new tests and no assertions on timings:
  the suite records how long each API call took, and a dashboard shows whether that drifts.
- Source of samples: the scheduled CI run of `playwright.yml` (`--project=api`), every 6 hours
  from 06:17 UTC (decision B).
- Destination: Grafana Cloud, free tier (10k active series, 14 days metrics retention, no card;
  checked 2026-12-10 on grafana.com/pricing).
- Status: Reviewed 2026-12-10; decisions A to E taken by the repo owner (recommendations
  accepted). Grafana token secret and the URL and user variables are set on the repository. Next:
  build, starting with one manual push to confirm the endpoint accepts the token and payload.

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
            ├─ drops retried and failed attempts
            ├─ groups by method + endpoint + status class, takes median, max, count
            └─ POSTs one batch (Influx line protocol) to Grafana Cloud ─▶ dashboard, alert
```

1. **Measure at the single choke point.** `apiRequest()` in `fixtures/api/plain-function.ts`
   wraps the `request.get/post/...` call with a monotonic clock and returns the duration with the
   status and body. The `apiRequest` fixture records it as a test annotation (`type: 'perf'`).
   Specs do not change. Helper fixtures that call `plain-function.ts` directly record it the same
   way.
2. **Name endpoints by template, not by URL.** `/users/01JX.../` becomes `/users/{id}`, and the
   query string is dropped, so one endpoint is one series whatever the ids. Known paths come from
   `ApiEndpoints` in `enums/app/app.ts`.
3. **Aggregate per run, in a custom reporter** (`reporters/perf-trends.ts`, registered in
   `playwright.config.ts`). It reads the annotations in `onTestEnd`, keeps only the final passing
   attempt (a retry's time includes the failure), and in `onEnd` sends one data point per
   endpoint: `median_ms`, `max_ms`, `count`. A run where the site is down sends nothing.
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
  network included. That is consistent day to day, which is what a trend needs, but it is not what
  a customer in a browser sees.
- **A demo site I do not control.** A slowdown here is a signal to show the pattern, not a finding
  to fix. On a real product the same setup points at staging, and an alert opens a ticket.
- **Few points.** Four runs a day give about 56 points per endpoint in the retention window:
  enough for a trend, still thin for percentiles. The 95th percentile on the dashboard is a
  smoothing aid, not a service-level figure.

## Out of scope

- **UI timings** (page load, Web Vitals): the UI does not run in CI (Cloudflare). Revisit with the
  Docker copy of the app, through the browser's Navigation Timing API.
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
  `api-request-fixture.ts` (timing and annotation), `reporters/perf-trends.ts` and its unit test,
  `playwright.config.ts` (register the reporter), `playwright.yml` (Grafana values on schedule
  and manual runs; cron every 6 hours), `env/.env.example`, `docs/grafana/` (dashboard JSON),
  README (link and a short section).
- Confidence: 8 (high)
- Rationale:
    - +: one existing choke point for every API call; no spec changes.
    - +: the free tier covers the volume by two orders of magnitude.
    - +: push is opt-in by configuration, so nothing changes for local runs, PRs or forks.
    - +: decisions A to E taken; endpoint, user id and token in place.
    - -: the endpoint has only answered 401 without credentials; token and payload acceptance
      are confirmed by the first manual run.
- Unknowns: whether the first push is accepted (settled by one manual run).
