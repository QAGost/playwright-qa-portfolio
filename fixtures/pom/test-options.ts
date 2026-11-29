import { test as base, mergeTests, request } from '@playwright/test';
import { test as pageObjectFixture } from './page-object-fixture';
import { test as apiRequestFixture } from '../api/api-request-fixture';
import { test as helperFixture } from '../helper/helper-fixture';
import { test as mutationFixture } from '../mutation/mutation-fixture';

const test = mergeTests(
    pageObjectFixture,
    apiRequestFixture,
    helperFixture,
    mutationFixture
);

const expect = base.expect;
export { test, expect, request };
