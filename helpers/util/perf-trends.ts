import { ApiEndpoints } from '../../enums/app/app';
import {
    PerfAnnotations,
    PerfMeasurements,
    PerfSampleKinds,
} from '../../enums/util/perf';
import type { PerfSample } from '../../fixtures/api/schemas/util/perfSampleSchema';

/*
 * Pure functions behind the perf-trends reporter (plan `plans/perf-trends.md`):
 * endpoint templating, per-run aggregation and Influx line protocol. No I/O,
 * so `perf-trends.test.ts` covers them without a network or a browser.
 */

/** One data point per series and run, as the reporter pushes it. */
export type PerfPoint = {
    measurement: PerfMeasurements;
    tags: Record<string, string>;
    fields: { median_ms: number; max_ms: number; count: number };
};

const ID_PLACEHOLDER = '{id}';
const UNKNOWN_ENDPOINT = 'other';
/** Longest first, so `/users/login` wins over `/users`. */
const KNOWN_ENDPOINTS = Object.values(ApiEndpoints).sort(
    (a, b) => b.length - a.length
);
const SUB_RESOURCE = /^[a-z][a-z-]*$/;
const ORIGIN = /^https?:\/\/[^/]+/i;
const STATUS_CLASS_DIVISOR = 100;

/**
 * Wraps a timing sample as a test annotation, the channel from a test to the reporter.
 *
 * @param sample - The sample to record.
 * @returns The annotation to push onto `testInfo.annotations`.
 */
export function perfAnnotation(sample: PerfSample): {
    type: string;
    description: string;
} {
    return {
        type: PerfAnnotations.SAMPLE,
        description: JSON.stringify(sample),
    };
}

/**
 * Turns a request URL into its endpoint template, so one endpoint is one
 * series whatever the ids, valid or not. The path is matched against
 * `ApiEndpoints`; what follows the endpoint alternates id, sub-resource, id.
 * Every label therefore comes from a fixed set, never from test input.
 *
 * @param url - The path or absolute URL the request was sent to.
 * @returns The template, e.g. `/users/{id}` for `/users/01JX...?x=1`, or
 * `other` for a path missing from `ApiEndpoints`.
 */
export function endpointTemplate(url: string): string {
    const path = url.replace(ORIGIN, '').split(/[?#]/)[0];
    const endpoint = KNOWN_ENDPOINTS.find(
        (known) => path === known || path.startsWith(`${known}/`)
    );
    if (!endpoint) return UNKNOWN_ENDPOINT;
    const rest = path.slice(endpoint.length).split('/').filter(Boolean);
    const template = rest.map((segment, index) =>
        index % 2 === 1 && SUB_RESOURCE.test(segment) ? segment : ID_PLACEHOLDER
    );
    return [endpoint, ...template].join('/');
}

/**
 * Groups an HTTP status into its class, so error answers form their own series.
 *
 * @param status - The HTTP status code.
 * @returns The class, e.g. `2xx` for 201.
 */
export function statusClass(status: number): string {
    return `${Math.floor(status / STATUS_CLASS_DIVISOR)}xx`;
}

/**
 * Median of a non-empty list, rounded to whole milliseconds.
 *
 * @param values - The durations in milliseconds.
 * @returns The median.
 */
export function median(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const value =
        sorted.length % 2 === 0
            ? (sorted[middle - 1] + sorted[middle]) / 2
            : sorted[middle];
    return Math.round(value);
}

/**
 * Aggregates one run's samples into one point per series: median, max and count.
 *
 * @param samples - Every sample from the run's passing test results.
 * @param source - Where the run happened, e.g. `ci-schedule`; becomes the `source` tag.
 * @returns One point per series, in a stable order.
 */
export function aggregateSamples(
    samples: PerfSample[],
    source: string
): PerfPoint[] {
    const groups = new Map<
        string,
        {
            measurement: PerfMeasurements;
            tags: Record<string, string>;
            ms: number[];
        }
    >();
    for (const sample of samples) {
        const measurement =
            sample.kind === PerfSampleKinds.API
                ? PerfMeasurements.API
                : PerfMeasurements.ACTION;
        const tags: Record<string, string> =
            sample.kind === PerfSampleKinds.API
                ? {
                      endpoint: sample.endpoint,
                      method: sample.method,
                      source,
                      status_class: statusClass(sample.status),
                  }
                : { metric: sample.metric, source };
        const key = `${measurement}|${JSON.stringify(tags)}`;
        const group = groups.get(key) ?? { measurement, tags, ms: [] };
        group.ms.push(sample.ms);
        groups.set(key, group);
    }
    return [...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, group]) => ({
            measurement: group.measurement,
            tags: group.tags,
            fields: {
                median_ms: median(group.ms),
                max_ms: Math.round(Math.max(...group.ms)),
                count: group.ms.length,
            },
        }));
}

/**
 * Escapes a tag key or value for Influx line protocol: backslashes, commas,
 * equals signs and spaces. A line break would end the line early and cannot be
 * escaped, so it becomes a space.
 *
 * @param value - The raw tag key or value.
 * @returns The escaped text.
 */
export function escapeTag(value: string): string {
    return value.replace(/[\r\n]+/g, ' ').replace(/([\\,= ])/g, '\\$1');
}

/**
 * Formats points as Influx line protocol, one line per point, tags sorted by key.
 * No timestamp: Grafana stamps each line on arrival, at the end of the run.
 *
 * @param points - The aggregated points.
 * @returns The request body for the Influx push endpoint.
 */
export function toLineProtocol(points: PerfPoint[]): string {
    return points
        .map((point) => {
            const tags = Object.keys(point.tags)
                .sort()
                .map((key) => `${escapeTag(key)}=${escapeTag(point.tags[key])}`)
                .join(',');
            const fields = Object.entries(point.fields)
                .map(([key, value]) => `${key}=${value}`)
                .join(',');
            return `${point.measurement},${tags} ${fields}`;
        })
        .join('\n');
}
