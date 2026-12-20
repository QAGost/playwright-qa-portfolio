import type { Route } from '@playwright/test';
import { mutationConfig } from '../../config/util/util';
import { ApiEndpoints } from '../../enums/app/app';

/**
 * Network mutants for checking that UI tests can fail.
 *
 * Each mutant breaks one kind of API response the app depends on. With
 * `MUTANT=<id>` set, `mutation-fixture.ts` routes the matching requests
 * through `apply`. A test that touches the endpoint and still passes has let
 * the mutant survive: it would not notice that breakage in the real app.
 * `scripts/run-mutants.mjs` runs a spec once per mutant and reports the result.
 *
 * Endpoints and methods come from the "API calls observed" tables in `plans/*.md`.
 */
export type Mutant = {
    /** What the mutant breaks, in a user's terms */
    description: string;
    /** HTTP method it intercepts; every method when absent */
    method?: string;
    /** Whether a request path (relative to API_URL) is one this mutant breaks */
    matches: (path: string) => boolean;
    /** Answers the intercepted request in place of the real API */
    apply: (route: Route) => Promise<void>;
};

const exactly =
    (endpoint: ApiEndpoints) =>
    (path: string): boolean =>
        path === endpoint;

const underneath =
    (endpoint: ApiEndpoints) =>
    (path: string): boolean =>
        path === endpoint || path.startsWith(`${endpoint}/`);

/** `/products/<id>`, but not `/products/search` or `/products/<id>/related` */
const oneProduct = (path: string): boolean =>
    path.startsWith(`${ApiEndpoints.PRODUCTS}/`) &&
    path !== ApiEndpoints.PRODUCTS_SEARCH &&
    path.split('/').length === ApiEndpoints.PRODUCTS.split('/').length + 1;

const failWith =
    (status: number) =>
    async (route: Route): Promise<void> => {
        await route.fulfill({ status, json: {} });
    };

/** Walks a JSON value and replaces every property called `key` with `change(value)` */
const rewriteKey = (
    value: unknown,
    key: string,
    change: (old: unknown) => unknown
): unknown => {
    if (Array.isArray(value)) {
        return value.map((item) => rewriteKey(item, key, change));
    }
    if (value !== null && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [
                k,
                k === key ? change(v) : rewriteKey(v, key, change),
            ])
        );
    }
    return value;
};

const rewriteBody =
    (...edits: [key: string, change: (old: unknown) => unknown][]) =>
    async (route: Route): Promise<void> => {
        const response = await route.fetch();
        const body: unknown = await response.json();
        const json = edits.reduce(
            (current, [key, change]) => rewriteKey(current, key, change),
            body
        );
        await route.fulfill({ response, json });
    };

const doublePrice = (old: unknown): unknown =>
    typeof old === 'number' ? old * mutationConfig.priceFactor : old;
const renamed = (old: unknown): unknown =>
    typeof old === 'string' ? `${old}${mutationConfig.nameSuffix}` : old;
const emptied = (old: unknown): unknown => (Array.isArray(old) ? [] : old);
const zero = (old: unknown): unknown => (typeof old === 'number' ? 0 : old);

export const mutants = {
    'product-price-doubled': {
        description: 'A product page shows twice the real price',
        method: 'GET',
        matches: oneProduct,
        apply: rewriteBody(['price', doublePrice]),
    },
    'product-name-changed': {
        description: 'A product page shows a different product name',
        method: 'GET',
        matches: oneProduct,
        apply: rewriteBody(['name', renamed]),
    },
    'product-not-found': {
        description: 'Opening an existing product answers "not found"',
        method: 'GET',
        matches: oneProduct,
        apply: failWith(mutationConfig.notFoundStatus),
    },
    'search-no-results': {
        description: 'Every search finds nothing',
        matches: exactly(ApiEndpoints.PRODUCTS_SEARCH),
        apply: rewriteBody(['data', emptied], ['total', zero]),
    },
    'products-server-error': {
        description: 'Every product request fails with a server error',
        matches: underneath(ApiEndpoints.PRODUCTS),
        apply: failWith(mutationConfig.serverErrorStatus),
    },
    'login-rejected': {
        description: 'Valid credentials are rejected',
        method: 'POST',
        matches: exactly(ApiEndpoints.LOGIN),
        apply: failWith(mutationConfig.unauthorizedStatus),
    },
    'cart-add-fails': {
        description: 'Adding to the cart fails with a server error',
        method: 'POST',
        matches: underneath(ApiEndpoints.CARTS),
        apply: failWith(mutationConfig.serverErrorStatus),
    },
    'favourite-add-fails': {
        description: 'Adding a favourite fails with a server error',
        method: 'POST',
        matches: exactly(ApiEndpoints.FAVORITES),
        apply: failWith(mutationConfig.serverErrorStatus),
    },
    'payment-check-fails': {
        description: 'The payment check fails with a server error',
        method: 'POST',
        matches: exactly(ApiEndpoints.PAYMENT_CHECK),
        apply: failWith(mutationConfig.serverErrorStatus),
    },
    'invoice-create-fails': {
        description: 'Placing the order fails with a server error',
        method: 'POST',
        matches: exactly(ApiEndpoints.INVOICES),
        apply: failWith(mutationConfig.serverErrorStatus),
    },
} satisfies Record<string, Mutant>;

export type MutantId = keyof typeof mutants;

/** The mutant for an id, or an error naming the valid ids */
export const findMutant = (id: string): Mutant => {
    const found = Object.entries(mutants).find(([key]) => key === id);
    if (!found) {
        throw new Error(
            `Unknown MUTANT "${id}". Valid ids: ${Object.keys(mutants).join(', ')}`
        );
    }
    return found[1];
};
