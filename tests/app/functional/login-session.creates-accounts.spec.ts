import { ApiEndpoints, AppRoutes } from '../../../enums/app/app';
import {
    UnauthorizedResponse,
    UnauthorizedResponseSchema,
} from '../../../fixtures/api/schemas/util/errorResponseSchema';
import { expect, test } from '../../../fixtures/pom/test-options';

/*
 * Signing out and the session (plans/login.md): LOGIN-20 and LOGIN-27.
 * CREATES AN ACCOUNT per test (the *.creates-accounts.spec.ts name says so):
 * each test signs in a `freshUser` and ends that session, so the shared run
 * user is never signed out. A customer cannot delete itself (API-00); the
 * public site removes all user data every hour.
 */
test.describe('functional login session', () => {
    test.beforeEach(async ({ resetStorageState, loginPage }) => {
        await resetStorageState();
        await loginPage.open();
    });

    // LOGIN-20
    test(
        'should not reopen the account with Back after signing out',
        { tag: '@sanity' },
        async ({ page, freshUser, loginPage, accountPage, nav }) => {
            await test.step('GIVEN the customer signed in and saw their account page', async () => {
                await loginPage.loginAndVerify(
                    freshUser.email,
                    freshUser.password
                );
                await expect(accountPage.heading).toBeVisible();
            });

            await test.step('AND then signed out', async () => {
                await nav.signOut();
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                );
            });

            await test.step('WHEN they press the browser Back button', async () => {
                await page.goBack();
            });

            await test.step('THEN the login page is shown, not the account page', async () => {
                await expect(page).toHaveURL(
                    `${process.env.APP_URL!}${AppRoutes.LOGIN}`
                );
                await expect(loginPage.heading).toBeVisible();
                await expect(accountPage.heading).toBeHidden();
                await expect(nav.signInLink).toBeVisible();
                await test.info().attach('after Back', {
                    body: await page.screenshot(),
                    contentType: 'image/png',
                });
            });
        }
    );

    // LOGIN-27
    test(
        'should reject the old access token after the customer signs out',
        { tag: '@sanity' },
        async ({ freshUser, loginPage, nav, apiRequest }) => {
            let token = '';

            await test.step('GIVEN the customer signed in and the app stored their access token', async () => {
                await loginPage.loginAndVerify(
                    freshUser.email,
                    freshUser.password
                );
                token = (await loginPage.readAuthToken()) ?? '';
                expect(token).not.toBe('');
            });

            await test.step('WHEN they sign out', async () => {
                await nav.signOut();
                await expect(nav.signInLink).toBeVisible();
                await expect.poll(() => loginPage.readAuthToken()).toBeNull();
            });

            await test.step('THEN the API no longer accepts the old token (GET /users/me)', async () => {
                const { status, body } = await apiRequest<UnauthorizedResponse>(
                    {
                        method: 'GET',
                        url: ApiEndpoints.CURRENT_USER,
                        baseUrl: process.env.API_URL,
                        headers: token,
                    }
                );

                // BUG: sign-out only deletes the token in the browser and never calls /users/logout, so the token stays valid until it expires (5 min), observed 2026-12-19, see plans/login.md LOGIN-27
                // Marked here, not at the top, so that only this check may fail.
                test.fail();
                expect(status).toBe(401);
                expect(UnauthorizedResponseSchema.parse(body)).toBeTruthy();
            });
        }
    );
});
