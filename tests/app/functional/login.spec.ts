import type { Locator } from '@playwright/test';
import { perfTrendsConfig } from '../../../config/util/util';
import { ApiEndpoints, AppRoutes } from '../../../enums/app/app';
import { PerfMetrics } from '../../../enums/util/perf';
import {
    CurrentUser,
    CurrentUserSchema,
} from '../../../fixtures/api/schemas/app/currentUserSchema';
import { expect, test } from '../../../fixtures/pom/test-options';
import { LoginPage } from '../../../pages/app/login.page';
import { generateLoginCredentials } from '../../../test-data/factories/app/user.factory';
import { INVALID_LOGIN_ATTEMPTS } from '../../../test-data/static/app/invalidCredentials';
import { getRunUser } from '../../../helpers/app/createStorageState';

/** Maps an expected-error kind from the static data to its page-object locator. */
const errorLocator = (
    loginPage: LoginPage,
    kind: (typeof INVALID_LOGIN_ATTEMPTS)[number]['expectedErrors'][number]
): Locator => {
    switch (kind) {
        case 'invalid-credentials':
            return loginPage.errorMessage;
        case 'email-format':
            return loginPage.emailFormatError;
        case 'email-required':
            return loginPage.emailRequiredError;
        case 'password-required':
            return loginPage.passwordRequiredError;
    }
};

/** Account pages that only a signed-in customer may see (LOGIN-21, observed live 2026-12-19). */
const PROTECTED_ROUTES = [
    AppRoutes.ACCOUNT,
    AppRoutes.FAVORITES,
    AppRoutes.INVOICES,
    AppRoutes.PROFILE,
] as const;

/**
 * Login page (plans/login.md). Every test starts signed out on the login
 * page. Successful logins use the run user from the setup project; failed
 * logins never use its email, so the suite cannot lock that account.
 */
test.describe('functional login', () => {
    test.beforeEach(async ({ resetStorageState, loginPage }) => {
        await resetStorageState();
        await loginPage.open();
    });

    test(
        'should show the login form',
        { tag: '@smoke' },
        async ({ page, loginPage }) => {
            await test.step('GIVEN the user is signed out on the login page', async () => {
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                );
            });

            await test.step('THEN the heading, both fields and the Login button are visible', async () => {
                await expect(loginPage.heading).toBeVisible();
                await expect(loginPage.emailInput).toBeVisible();
                await expect(loginPage.passwordInput).toBeVisible();
                await expect(loginPage.loginButton).toBeVisible();
            });
        }
    );

    test(
        'should login successfully with valid credentials',
        { tag: '@smoke' },
        async ({ page, loginPage, accountPage, nav, apiRequest, measure }) => {
            await test.step('WHEN user enters valid credentials', async () => {
                const runUser = getRunUser();
                await loginPage.fillCredentials(
                    runUser.email,
                    runUser.password
                );
                // Timed from the click until the user can carry on: the account
                // heading is visible (plans/perf-trends.md). Asserted after.
                await measure(PerfMetrics.UI_LOGIN, async () => {
                    await loginPage.submit();
                    await accountPage.heading.waitFor({
                        state: 'visible',
                        timeout: perfTrendsConfig.actionTimeoutMs,
                    });
                });
            });

            await test.step('THEN the account page opens and the user is signed in', async () => {
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.ACCOUNT}`
                );
                await expect(accountPage.heading).toBeVisible();
                await expect(nav.userMenu).toBeVisible();
                await expect(nav.signInLink).toBeHidden();
                await test.info().attach('after login', {
                    body: await page.screenshot(),
                    contentType: 'image/png',
                });
            });

            await test.step('AND the nav shows the name of the signed-in user from GET /users/me', async () => {
                const { status, body } = await apiRequest<CurrentUser>({
                    method: 'GET',
                    url: ApiEndpoints.CURRENT_USER,
                    baseUrl: process.env.API_URL,
                    headers: process.env.ACCESS_TOKEN,
                });

                expect(status).toBe(200);
                expect(CurrentUserSchema.parse(body)).toBeTruthy();

                const { first_name, last_name } = CurrentUserSchema.parse(body);
                await expect(nav.userMenu).toHaveText(
                    `${first_name ?? ''} ${last_name ?? ''}`
                );
            });
        }
    );

    test(
        'should login when the email has a leading space',
        { tag: '@smoke' },
        async ({ page, loginPage, accountPage }) => {
            await test.step('WHEN user enters the email with a leading space', async () => {
                const runUser = getRunUser();
                await loginPage.login(' ' + runUser.email, runUser.password);
            });

            await test.step('THEN the account page opens', async () => {
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.ACCOUNT}`
                );
                await expect(accountPage.heading).toBeVisible();
            });
        }
    );

    test(
        'should show the login error for wrong credentials',
        { tag: '@sanity' },
        async ({ page, loginPage, nav }) => {
            const { email, password } = generateLoginCredentials();

            await test.step('WHEN user logs in with an email that has no account', async () => {
                const status = await loginPage.loginAndWaitForResponse(
                    email,
                    password
                );
                expect(status).toBe(401);
            });

            await test.step('THEN the login error is shown and the user stays signed out', async () => {
                await expect(loginPage.errorMessage).toBeVisible();
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                );
                await expect(nav.signInLink).toBeVisible();
                await test.info().attach('login error shown', {
                    body: await page.screenshot(),
                    contentType: 'image/png',
                });
            });
        }
    );

    test(
        'should show both required errors on an empty submit',
        { tag: '@sanity' },
        async ({ page, loginPage }) => {
            const loginRequests: string[] = [];
            page.on('request', (request) => {
                if (request.url().endsWith(ApiEndpoints.LOGIN)) {
                    loginRequests.push(request.url());
                }
            });

            await test.step('WHEN user clicks Login with both fields empty', async () => {
                await loginPage.submit();
            });

            await test.step('THEN both required errors are shown and the fields are marked invalid', async () => {
                await expect(loginPage.emailRequiredError).toBeVisible();
                await expect(loginPage.passwordRequiredError).toBeVisible();
                await expect(loginPage.emailInput).toHaveAttribute(
                    'aria-invalid',
                    'true'
                );
                await expect(loginPage.passwordInput).toHaveAttribute(
                    'aria-invalid',
                    'true'
                );
            });

            await test.step('AND no login request is sent', async () => {
                expect(loginRequests).toHaveLength(0);
            });
        }
    );

    test(
        'should return to the login page after signing out',
        { tag: '@sanity' },
        async ({ page, loginPage, nav }) => {
            await test.step('GIVEN the user has logged in with a session of their own', async () => {
                await loginPage.loginAndVerify(
                    process.env.APP_EMAIL!,
                    process.env.APP_PASSWORD!
                );
            });

            await test.step('WHEN the user signs out from the user menu', async () => {
                await nav.signOut();
            });

            await test.step('THEN the login page is shown and the nav offers Sign in again', async () => {
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                );
                await expect(nav.signInLink).toBeVisible();
                await expect(nav.userMenu).toBeHidden();
                await test.info().attach('after sign out', {
                    body: await page.screenshot(),
                    contentType: 'image/png',
                });
            });
        }
    );

    // LOGIN-21
    for (const route of PROTECTED_ROUTES) {
        test(
            `should send a signed-out visitor from ${route} to the login page`,
            { tag: '@sanity' },
            async ({ page, loginPage, accountPage, nav }) => {
                await test.step('GIVEN the visitor is signed out', async () => {
                    await expect(nav.signInLink).toBeVisible();
                });

                await test.step(`WHEN a signed-out visitor opens ${route} directly`, async () => {
                    await page.goto(`${process.env.APP_URL!}${route}`, {
                        waitUntil: 'domcontentloaded',
                    });
                });

                await test.step('THEN the login page is shown and no account content', async () => {
                    await expect(page).toHaveURL(
                        `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                    );
                    await expect(loginPage.heading).toBeVisible();
                    await expect(accountPage.heading).toBeHidden();
                    await expect(nav.signInLink).toBeVisible();
                });
            }
        );
    }

    for (const {
        description,
        email,
        password,
        expectedErrors,
    } of INVALID_LOGIN_ATTEMPTS) {
        test(
            `should show error for invalid credentials - ${description}`,
            { tag: '@regression' },
            async ({ loginPage }) => {
                await test.step(`WHEN user enters invalid credentials - email: ${email}`, async () => {
                    await loginPage.login(email, password);
                });

                await test.step('THEN the expected error messages should be displayed', async () => {
                    for (const kind of expectedErrors) {
                        await expect(
                            errorLocator(loginPage, kind)
                        ).toBeVisible();
                    }
                });
            }
        );
    }
});
