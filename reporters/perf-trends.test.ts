import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import type { TestResult } from '@playwright/test/reporter';
import { perfTrendsConfig } from '../config/util/util';
import { ApiEndpoints } from '../enums/app/app';
import { PerfSampleKinds } from '../enums/util/perf';
import { perfAnnotation } from '../helpers/util/perf-trends';
import PerfTrendsReporter from './perf-trends';

/*
 * Unit tests of the perf-trends reporter (project `unit`) against a local
 * HTTP server: what it pushes, when it stays silent, and that a failing push
 * never throws, because a throw would fail the whole run.
 */

type Push = { authorization?: string; body: string };
type Result = Pick<TestResult, 'status' | 'annotations'>;

const OK = 204;
const REJECTED = 401;

const result = (status: Result['status'], ms: number): Result => ({
    status,
    annotations: [
        perfAnnotation({
            kind: PerfSampleKinds.API,
            method: 'GET',
            endpoint: ApiEndpoints.CURRENT_USER,
            status: 200,
            ms,
        }),
    ],
});

const UNSET = [
    { missing: 'url', unset: (): string => (perfTrendsConfig.metricsUrl = '') },
    {
        missing: 'user',
        unset: (): string => (process.env.GRAFANA_METRICS_USER = ''),
    },
    {
        missing: 'token',
        unset: (): string => (process.env.GRAFANA_METRICS_TOKEN = ''),
    },
];

test.describe('perf-trends reporter', () => {
    let server: Server;
    let pushes: Push[];
    let answer: number;
    const original = {
        url: perfTrendsConfig.metricsUrl,
        env: { ...process.env },
    };

    test.beforeEach(async () => {
        pushes = [];
        answer = OK;
        server = createServer((request, response) => {
            let body = '';
            request.on('data', (chunk) => (body += chunk));
            request.on('end', () => {
                pushes.push({
                    authorization: request.headers.authorization,
                    body,
                });
                response.writeHead(answer).end();
            });
        });
        await new Promise<void>((resolve) =>
            server.listen(0, '127.0.0.1', resolve)
        );
        const address = server.address();
        if (address === null || typeof address === 'string') {
            throw new Error('The local server has no port');
        }
        perfTrendsConfig.metricsUrl = `http://127.0.0.1:${address.port}/`;
        process.env.GRAFANA_METRICS_USER = 'user';
        process.env.GRAFANA_METRICS_TOKEN = 'token';
        process.env.GITHUB_EVENT_NAME = 'schedule';
    });

    test.afterEach(async () => {
        perfTrendsConfig.metricsUrl = original.url;
        process.env = { ...original.env };
        server.closeAllConnections();
        if (server.listening) {
            await new Promise((resolve) => server.close(resolve));
        }
    });

    test('pushes one line per series, from passing results only', async () => {
        const reporter = new PerfTrendsReporter();
        reporter.onTestEnd({}, result('passed', 100));
        reporter.onTestEnd({}, result('passed', 200));
        reporter.onTestEnd({}, result('failed', 9000));
        reporter.onTestEnd({}, result('timedOut', 9000));
        await reporter.onEnd();

        expect(pushes).toEqual([
            {
                authorization: `Basic ${Buffer.from('user:token').toString('base64')}`,
                body: `perf_api,endpoint=${ApiEndpoints.CURRENT_USER},method=GET,source=ci-schedule,status_class=2xx median_ms=150,max_ms=200,count=2`,
            },
        ]);
    });

    for (const { missing, unset } of UNSET) {
        test(`pushes nothing when the ${missing} is not set`, async () => {
            unset();
            const reporter = new PerfTrendsReporter();
            reporter.onTestEnd({}, result('passed', 100));
            await reporter.onEnd();

            expect(pushes).toEqual([]);
        });
    }

    test('skips a malformed sample and other annotations', async () => {
        const reporter = new PerfTrendsReporter();
        reporter.onTestEnd(
            {},
            {
                status: 'passed',
                annotations: [
                    { type: 'perf', description: 'not json' },
                    { type: 'issue', description: 'unrelated' },
                ],
            }
        );
        await reporter.onEnd();

        expect(pushes).toEqual([]);
    });

    test('does not throw when Grafana rejects the push', async () => {
        answer = REJECTED;
        const reporter = new PerfTrendsReporter();
        reporter.onTestEnd({}, result('passed', 100));

        await expect(reporter.onEnd()).resolves.toBeUndefined();
        expect(pushes).toHaveLength(1);
    });

    test('does not throw when Grafana cannot be reached', async () => {
        await new Promise((resolve) => server.close(resolve));
        const reporter = new PerfTrendsReporter();
        reporter.onTestEnd({}, result('passed', 100));

        await expect(reporter.onEnd()).resolves.toBeUndefined();
    });
});
