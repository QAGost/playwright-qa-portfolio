import { test as base } from '@playwright/test';
import { PerfMetrics, PerfSampleKinds } from '../../enums/util/perf';
import { perfAnnotation } from '../../helpers/util/perf-trends';

/** Times one user action and records it for the perf-trends reporter. */
export type MeasureFn = <T>(
    metric: PerfMetrics,
    action: () => Promise<T>
) => Promise<T>;

/** Fixtures of the performance-trend layer (plan `plans/perf-trends.md`). */
export type PerfFixtures = {
    measure: MeasureFn;
};

/**
 * `measure` times an action until the element the user waits for is visible:
 * end the action with `locator.waitFor({ state: 'visible' })` and assert
 * afterwards, outside the timing (`expect` re-checks at growing intervals,
 * which would inflate the time). It asks for no other fixture, so an API test
 * that uses it never launches a browser.
 */
export const test = base.extend<PerfFixtures>({
    measure: async ({}, use, testInfo) => {
        const measure: MeasureFn = async (metric, action) =>
            base.step(`${metric} (timed)`, async () => {
                const start = performance.now();
                const result = await action();
                testInfo.annotations.push(
                    perfAnnotation({
                        kind: PerfSampleKinds.ACTION,
                        metric,
                        ms: Math.round(performance.now() - start),
                    })
                );
                return result;
            });
        await use(measure);
    },
});
