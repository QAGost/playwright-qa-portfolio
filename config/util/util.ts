/**
 * Utility service configuration object.
 * Contains URL configuration for utility/helper services.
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
