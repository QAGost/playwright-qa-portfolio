import type { Reporter, TestResult } from '@playwright/test/reporter';
import { perfTrendsConfig } from '../config/util/util';
import { PerfAnnotations } from '../enums/util/perf';
import {
    PerfSampleSchema,
    type PerfSample,
} from '../fixtures/api/schemas/util/perfSampleSchema';
import { aggregateSamples, toLineProtocol } from '../helpers/util/perf-trends';

/**
 * Collects the timing samples tests record as `perf` annotations and pushes
 * one median/max/count point per series to Grafana Cloud at the end of the
 * run (plan `plans/perf-trends.md`).
 *
 * - Only passing results count: a failed attempt's timings describe the failure.
 * - Pushes only when `GRAFANA_METRICS_URL`, `_USER` and `_TOKEN` are all set,
 *   which CI does for scheduled and manual runs only. Everywhere else it is silent.
 * - Never fails the run: a rejected or slow push logs a warning.
 */
export default class PerfTrendsReporter implements Reporter {
    private readonly samples: PerfSample[] = [];

    onTestEnd(
        _test: unknown,
        result: Pick<TestResult, 'status' | 'annotations'>
    ): void {
        if (result.status !== 'passed') return;
        for (const annotation of result.annotations) {
            if (annotation.type !== PerfAnnotations.SAMPLE) continue;
            const parsed = PerfSampleSchema.safeParse(
                safeJson(annotation.description ?? '')
            );
            if (parsed.success) this.samples.push(parsed.data);
            else warn(`skipped a malformed sample: ${annotation.description}`);
        }
    }

    async onEnd(): Promise<void> {
        const url = perfTrendsConfig.metricsUrl;
        const user = process.env.GRAFANA_METRICS_USER ?? '';
        const token = process.env.GRAFANA_METRICS_TOKEN ?? '';
        if (!url || !user || !token || this.samples.length === 0) return;

        const source = process.env.GITHUB_EVENT_NAME
            ? `ci-${process.env.GITHUB_EVENT_NAME}`
            : 'local';
        const points = aggregateSamples(this.samples, source);
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`,
                    'Content-Type': 'text/plain',
                },
                body: toLineProtocol(points),
                signal: AbortSignal.timeout(perfTrendsConfig.pushTimeoutMs),
            });
            if (response.ok) {
                log(
                    `pushed ${points.length} series from ${this.samples.length} samples (${source})`
                );
            } else {
                warn(
                    `push rejected: HTTP ${response.status} ${await response.text()}`
                );
            }
        } catch (error) {
            warn(`push failed: ${String(error)}`);
        }
    }

    printsToStdio(): boolean {
        return false;
    }
}

/**
 * Parses JSON without throwing; the schema then rejects anything malformed.
 *
 * @param text - The annotation description.
 * @returns The parsed value, or `undefined` when the text is not JSON.
 */
function safeJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

function log(message: string): void {
    // eslint-disable-next-line no-console -- the push result belongs in the CI log
    console.log(`perf-trends: ${message}`);
}

function warn(message: string): void {
    // eslint-disable-next-line no-console -- a failed push is a warning, never a failure
    console.warn(`perf-trends: ${message}`);
}
