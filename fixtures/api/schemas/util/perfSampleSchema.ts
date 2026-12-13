import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';
import { PerfMetrics, PerfSampleKinds } from '../../../../enums/util/perf';

/*
 * One timing sample, carried from a test to the perf-trends reporter as the
 * JSON description of a test annotation (plan `plans/perf-trends.md`).
 * Not an API response: the reporter parses the annotation with this schema,
 * because an annotation is a string boundary like a response body.
 */

/** One API call, recorded by the `apiRequest` fixture. */
export const ApiPerfSampleSchema = z.strictObject({
    kind: z.literal(PerfSampleKinds.API),
    method: z.string(),
    endpoint: z.string(),
    status: z.int(),
    ms: z.number().nonnegative(),
});

/** One user action, timed with the `measure` fixture. */
export const ActionPerfSampleSchema = z.strictObject({
    kind: z.literal(PerfSampleKinds.ACTION),
    metric: z.enum(PerfMetrics),
    ms: z.number().nonnegative(),
});

export const PerfSampleSchema = z.discriminatedUnion('kind', [
    ApiPerfSampleSchema,
    ActionPerfSampleSchema,
]);

export type ApiPerfSample = zOutput<typeof ApiPerfSampleSchema>;
export type ActionPerfSample = zOutput<typeof ActionPerfSampleSchema>;
export type PerfSample = zOutput<typeof PerfSampleSchema>;
