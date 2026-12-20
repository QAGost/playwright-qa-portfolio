/**
 * Utility-service and test-tooling configuration. This first object holds
 * the URL of the utility/helper services; `perfTrendsConfig` and
 * `mutationConfig` below configure test tooling.
 *
 * For API endpoints, use enums from `enums/` folder.
 */
export const utilityConfig = {
    /** Utility service base URL — from `process.env.UTILITY_URL` (declared in `env/.env.example`). */
    baseUrl: process.env.UTILITY_URL!,
};

/**
 * Performance-trend push to Grafana Cloud (plan `plans/perf-trends.md`).
 * Optional: with an empty URL the perf-trends reporter pushes nothing. The
 * user id and token are credentials and stay env-only
 * (`GRAFANA_METRICS_USER`, `GRAFANA_METRICS_TOKEN`).
 */
export const perfTrendsConfig = {
    /** Influx line-protocol push endpoint — from `process.env.GRAFANA_METRICS_URL` (declared in `env/.env.example`). */
    metricsUrl: process.env.GRAFANA_METRICS_URL ?? '',
    /** A push that takes longer is abandoned with a warning, so it delays a run by this much at most. */
    pushTimeoutMs: 10_000,
    /** Limit for one timed UI action; above the 10 s default, so a slow site is measured, not failed. */
    actionTimeoutMs: 20_000,
};

/**
 * Network mutants for the test-reviewer (`fixtures/mutation/mutants.ts`,
 * run by `scripts/run-mutants.mjs`): which fault a mutant injects.
 */
export const mutationConfig = {
    /** Mutant id for this run — from `process.env.MUTANT`; empty means no mutation. */
    mutant: process.env.MUTANT ?? '',
    /** Factor a mutant multiplies prices by */
    priceFactor: 2,
    /** Text a mutant appends to names, so a changed name is visible in traces */
    nameSuffix: ' (mutant)',
    /** HTTP status a mutant returns for a rejected login or a missing token */
    unauthorizedStatus: 401,
    /** HTTP status a mutant returns for a missing resource */
    notFoundStatus: 404,
    /** HTTP status a mutant returns to simulate a server failure */
    serverErrorStatus: 500,
};
