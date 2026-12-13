import { test as base, mergeTests, request } from '@playwright/test';
import { test as pageObjectFixture } from './page-object-fixture';
import { test as apiRequestFixture } from '../api/api-request-fixture';
import { test as helperFixture } from '../helper/helper-fixture';
import { test as mutationFixture } from '../mutation/mutation-fixture';
import { test as perfFixture } from '../perf/perf-fixture';

const test = mergeTests(
    pageObjectFixture,
    apiRequestFixture,
    helperFixture,
    mutationFixture,
    perfFixture
);

const expect = base.expect;
export { test, expect, request };
