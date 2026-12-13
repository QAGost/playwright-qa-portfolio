import { expect, test } from '@playwright/test';
import { ApiEndpoints } from '../../enums/app/app';
import { PerfMetrics, PerfSampleKinds } from '../../enums/util/perf';
import {
    PerfSampleSchema,
    type ApiPerfSample,
} from '../../fixtures/api/schemas/util/perfSampleSchema';
import {
    aggregateSamples,
    endpointTemplate,
    escapeTag,
    median,
    perfAnnotation,
    statusClass,
    toLineProtocol,
} from './perf-trends';

/*
 * Unit tests of the perf-trends functions (project `unit`: no browser, no
 * network). The reporter itself is covered in `reporters/perf-trends.test.ts`.
 */

const ULID_ID = '01JXABCDEFGHJKMNPQRSTVWXYZ';
const UUID_ID = '3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b';

test.describe('endpointTemplate', () => {
    test('keeps a path without ids', () => {
        expect(endpointTemplate(ApiEndpoints.LOGIN)).toBe(ApiEndpoints.LOGIN);
    });

    test('replaces ULID, UUID and numeric segments', () => {
        expect(endpointTemplate(`${ApiEndpoints.USERS}/${ULID_ID}`)).toBe(
            `${ApiEndpoints.USERS}/{id}`
        );
        expect(
            endpointTemplate(`${ApiEndpoints.CARTS}/${UUID_ID}/product/7`)
        ).toBe(`${ApiEndpoints.CARTS}/{id}/product/{id}`);
    });

    test('gives every invalid id the same template', () => {
        const invalidIds = ['abc', '-1', '01JX', 'not a ulid', 'a\nb', 'A,b=c'];
        for (const id of invalidIds) {
            expect(endpointTemplate(`${ApiEndpoints.USERS}/${id}`)).toBe(
                `${ApiEndpoints.USERS}/{id}`
            );
        }
    });

    test('labels a path missing from ApiEndpoints as other', () => {
        expect(endpointTemplate('/usersx')).toBe('other');
        expect(endpointTemplate('/nowhere/7')).toBe('other');
    });

    test('drops the origin, the query and the fragment', () => {
        expect(
            endpointTemplate('https://api.example.test/products/42?page=2#top')
        ).toBe(`${ApiEndpoints.PRODUCTS}/{id}`);
        expect(
            endpointTemplate(`${ApiEndpoints.PRODUCTS_SEARCH}?q=hammer`)
        ).toBe(ApiEndpoints.PRODUCTS_SEARCH);
    });
});

test.describe('statusClass and median', () => {
    test('groups status codes by class', () => {
        expect(statusClass(201)).toBe('2xx');
        expect(statusClass(401)).toBe('4xx');
        expect(statusClass(503)).toBe('5xx');
    });

    test('takes the middle value, or the rounded mean of the two middles', () => {
        expect(median([30, 10, 20])).toBe(20);
        expect(median([10, 20, 25, 40])).toBe(23);
        expect(median([7])).toBe(7);
    });
});

test.describe('aggregateSamples and toLineProtocol', () => {
    const login = (ms: number, status = 200): ApiPerfSample => ({
        kind: PerfSampleKinds.API,
        method: 'POST',
        endpoint: ApiEndpoints.LOGIN,
        status,
        ms,
    });

    test('one point per series with median, max and count', () => {
        const points = aggregateSamples(
            [
                login(120),
                login(80),
                login(100),
                login(300, 401),
                {
                    kind: PerfSampleKinds.ACTION,
                    metric: PerfMetrics.UI_LOGIN,
                    ms: 950,
                },
            ],
            'ci-schedule'
        );
        expect(points).toEqual([
            {
                measurement: 'perf_action',
                tags: { metric: 'ui_login', source: 'ci-schedule' },
                fields: { median_ms: 950, max_ms: 950, count: 1 },
            },
            {
                measurement: 'perf_api',
                tags: {
                    endpoint: ApiEndpoints.LOGIN,
                    method: 'POST',
                    source: 'ci-schedule',
                    status_class: '2xx',
                },
                fields: { median_ms: 100, max_ms: 120, count: 3 },
            },
            {
                measurement: 'perf_api',
                tags: {
                    endpoint: ApiEndpoints.LOGIN,
                    method: 'POST',
                    source: 'ci-schedule',
                    status_class: '4xx',
                },
                fields: { median_ms: 300, max_ms: 300, count: 1 },
            },
        ]);
    });

    test('escapes every special character in a tag', () => {
        expect(escapeTag('a,b=c d')).toBe('a\\,b\\=c\\ d');
        expect(escapeTag('a\\')).toBe('a\\\\');
        expect(escapeTag('a\r\nb')).toBe('a\\ b');
    });

    test('formats Influx line protocol with sorted, escaped tags', () => {
        const body = toLineProtocol(
            aggregateSamples([login(100)], 'ci-workflow dispatch,test')
        );
        expect(body).toBe(
            `perf_api,endpoint=${ApiEndpoints.LOGIN},method=POST,source=ci-workflow\\ dispatch\\,test,status_class=2xx median_ms=100,max_ms=100,count=1`
        );
    });
});

test.describe('perfAnnotation and PerfSampleSchema', () => {
    test('round-trips a sample through the annotation', () => {
        const sample: ApiPerfSample = {
            kind: PerfSampleKinds.API,
            method: 'GET',
            endpoint: ApiEndpoints.CURRENT_USER,
            status: 200,
            ms: 42,
        };
        const annotation = perfAnnotation(sample);
        expect(annotation.type).toBe('perf');
        expect(
            PerfSampleSchema.parse(JSON.parse(annotation.description))
        ).toEqual(sample);
    });

    test('rejects an unknown field or a negative duration', () => {
        expect(
            PerfSampleSchema.safeParse({
                kind: PerfSampleKinds.ACTION,
                metric: PerfMetrics.UI_LOGIN,
                ms: 5,
                extra: true,
            }).success
        ).toBe(false);
        expect(
            PerfSampleSchema.safeParse({
                kind: PerfSampleKinds.ACTION,
                metric: PerfMetrics.UI_LOGIN,
                ms: -1,
            }).success
        ).toBe(false);
    });
});
