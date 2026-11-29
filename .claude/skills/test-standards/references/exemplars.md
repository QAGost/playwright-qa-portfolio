# Exemplars

Real specs in this repository to read before writing one of the same kind. They pass lint and run in CI, so they show the rules as the repo applies them; a code snippet in a skill shows one rule at a time. Read the named test in full, copy its shape, and change only what your scenario needs. `npm run check:exemplars` fails when a file or test named here is renamed or removed.

| Kind                  | File                                        | Test                                                                           |
| --------------------- | ------------------------------------------- | ------------------------------------------------------------------------------ |
| API, several calls    | `tests/app/api/users-me.spec.ts`            | "should return the logged-in user’s own data"                                  |
| API, data-driven loop | `tests/app/api/login.spec.ts`               | "should return 401 for invalid credentials"                                    |
| UI functional         | `tests/app/functional/login.spec.ts`        | "should show the login error for wrong credentials"                            |
| UI, no request sent   | `tests/app/functional/login.spec.ts`        | "should show both required errors on an empty submit"                          |
| UI, data-driven loop  | `tests/app/functional/login.spec.ts`        | "should show error for invalid credentials"                                    |
| UI, known defect      | `tests/app/functional/product-page.spec.ts` | "should leave the cart matching the badge after a double-click on Add to cart" |
| E2E journey           | `tests/app/e2e/checkout.spec.ts`            | "should buy a product by search and find the invoice in the account"           |
| Page object           | `pages/app/app.page.ts`                     | the `AppPage` class                                                            |

## API, several calls

- One `test.step()` per call, named for the endpoint; the token passes from the first step to the second through a `let`.
- Every body checked with `expect(Schema.parse(body)).toBeTruthy();`, then the parsed value is used, never a cast.
- Endpoints from `ApiEndpoints`, the host from `process.env.API_URL`, the user from the setup project (`getRunUser()`): nothing typed in.
- The header comment names the plan and the scenario IDs.

## API, data-driven loop

- `for...of` over a curated static set (`INVALID_LOGIN_ATTEMPTS`), one test per entry, the entry's description in the title.
- Don't copy its coverage: its header says it is a minimal template. A real endpoint spec covers the full matrix in `api-testing`.

## UI functional

- Wrong-credential data from a factory (`generateLoginCredentials()`), so no real account can be locked.
- Waits on the response the action triggers (`loginAndWaitForResponse`) and asserts its status, then the page.
- The THEN step checks the outcome three ways: the message, the URL, the nav state. A screenshot is attached as evidence.

## UI, no request sent

- Collects matching requests with `page.on('request')` before acting, then asserts `toHaveLength(0)`: client-side validation proven, not assumed.
- Field state through `toHaveAttribute('aria-invalid', 'true')`, not CSS classes.

## UI, data-driven loop

- One test per static entry; a typed helper (`errorLocator`) maps each expected error kind to its page-object locator, so the spec holds no raw locator.

## UI, known defect

- The `// BUG:` line (what is wrong, date observed, plan ID) directly above `test.fail()`, the first statement of the body.
- The assertion states the correct behaviour; it is not weakened to match the bug.

## E2E journey

- Several page objects through fixtures, Given/When/Then/And steps, screenshots at the plan's evidence points.
- Values carried between steps (`unitPrice`, `invoiceNumber`) are read from the page, never typed in; the product comes from static data, the currency from `config/`.

## Page object

- Locators as getters in priority order, feedback locators for success, error and validation, messages from `Messages`.
- JSDoc on action methods only; components (`NavigationComponent`) composed in the constructor.

## Don't copy

- A spec's coverage level as a standard: coverage comes from the plan and the skills.
- Anything an exemplar does that a skill's Critical block forbids: the skill wins; report the exemplar.
