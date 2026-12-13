/**
 * Test annotation types used by the performance-trend reporter
 * (`reporters/perf-trends.ts`, plan `plans/perf-trends.md`).
 */
export enum PerfAnnotations {
    SAMPLE = 'perf',
}

/**
 * Kinds of timing sample: one API call (recorded by the `apiRequest` fixture)
 * or one user action (timed with the `measure` fixture).
 */
export enum PerfSampleKinds {
    API = 'api',
    ACTION = 'action',
}

/**
 * User actions timed with the `measure` fixture; each member is one series in Grafana.
 */
export enum PerfMetrics {
    UI_LOGIN = 'ui_login',
}

/**
 * Influx measurement names the reporter writes; Grafana stores each field as
 * `<measurement>_<field>`, e.g. `perf_api_median_ms`.
 */
export enum PerfMeasurements {
    API = 'perf_api',
    ACTION = 'perf_action',
}
