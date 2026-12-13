import { test as base } from '@playwright/test';
import {
    loadRunUser,
    loadUserAccessToken,
} from '../../helpers/app/createStorageState';
import { apiRequest as apiRequestOriginal } from './plain-function';
import { PerfSampleKinds } from '../../enums/util/perf';
import {
    endpointTemplate,
    perfAnnotation,
} from '../../helpers/util/perf-trends';
import {
    ApiRequestFn,
    ApiRequestMethods,
    ApiRequestParams,
    ApiRequestResponse,
} from './api-types';

/**
 * Worker-scoped fixtures of the API layer.
 * `accessTokenLoaded` runs once per worker process before any test and
 * publishes the token minted by the `setup-api` project as `process.env.ACCESS_TOKEN`.
 */
type ApiWorkerFixtures = {
    accessTokenLoaded: void;
};

export const test = base.extend<ApiRequestMethods, ApiWorkerFixtures>({
    accessTokenLoaded: [
        async ({}, use): Promise<void> => {
            loadRunUser();
            loadUserAccessToken();
            await use();
        },
        { scope: 'worker', auto: true },
    ],

    /**
     * Provides a function to make API requests.
     * Uses the Playwright request context for HTTP calls.
     *
     * @param {object} request - The request object.
     * @param {function} use - The use function to provide the API request function.
     */
    apiRequest: async ({ request }, use, testInfo) => {
        const apiRequestFn: ApiRequestFn = async <T = unknown>({
            method,
            url,
            baseUrl,
            body = null,
            headers,
            authType,
        }: ApiRequestParams): Promise<ApiRequestResponse<T>> => {
            const response = await apiRequestOriginal({
                request,
                method,
                url,
                baseUrl,
                body,
                headers,
                authType,
            });

            // Timing sample for the perf-trends reporter (plans/perf-trends.md);
            // pushed only from scheduled and manual CI runs.
            testInfo.annotations.push(
                perfAnnotation({
                    kind: PerfSampleKinds.API,
                    method,
                    endpoint: endpointTemplate(url),
                    status: response.status,
                    ms: response.durationMs,
                })
            );

            return {
                status: response.status,
                body: response.body as T,
            };
        };

        await use(apiRequestFn);
    },
});
