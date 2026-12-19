import { test as base } from '@playwright/test';
import { AccountPage } from '../../pages/app/account.page';
import { CheckoutPage } from '../../pages/app/checkout.page';
import { HomePage } from '../../pages/app/home.page';
import { InvoicesPage } from '../../pages/app/invoices.page';
import { LoginPage } from '../../pages/app/login.page';
import { ProductPage } from '../../pages/app/product.page';
import { NavigationComponent } from '../../pages/components/navigation.component';

/**
 * Framework fixtures for page objects.
 * Add new page object types here as you create them.
 */
export type FrameworkFixtures = {
    /** Header navigation on every page: menu, cart badge, user menu */
    nav: NavigationComponent;
    /** Login page: the form, its errors and the login actions */
    loginPage: LoginPage;
    /** The signed-in shopper's account page, where a login lands */
    accountPage: AccountPage;
    /** Home page: product search, sort, filters and the product grid */
    homePage: HomePage;
    /** Product detail page */
    productPage: ProductPage;
    /** Checkout wizard: cart, sign-in, billing address and payment */
    checkoutPage: CheckoutPage;
    /** The signed-in shopper's invoice list */
    invoicesPage: InvoicesPage;
    /** Clears cookies, permissions and the app's web storage so the test starts signed out */
    resetStorageState: () => Promise<void>;
};

/**
 * Extended test with page object fixtures.
 * Import this in your test files to access page objects.
 *
 * @example
 * ```ts
 * import { test, expect } from '../fixtures/pom/test-options';
 *
 * test('example test', async ({ loginPage }) => {
 *   await loginPage.open();
 *   await expect(loginPage.heading).toBeVisible();
 * });
 * ```
 */
export const test = base.extend<FrameworkFixtures>({
    nav: async ({ page }, use) => {
        await use(new NavigationComponent(page));
    },

    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },

    accountPage: async ({ page }, use) => {
        await use(new AccountPage(page));
    },

    homePage: async ({ page }, use) => {
        await use(new HomePage(page));
    },

    productPage: async ({ page }, use) => {
        await use(new ProductPage(page));
    },

    checkoutPage: async ({ page }, use) => {
        await use(new CheckoutPage(page));
    },

    invoicesPage: async ({ page }, use) => {
        await use(new InvoicesPage(page));
    },

    resetStorageState: async ({ context, page }, use) => {
        await use(async () => {
            await context.clearCookies();
            await context.clearPermissions();
            // Web storage is per origin: the page must be on the app before
            // localStorage (where this app keeps its token) can be cleared.
            await page.goto(process.env.APP_URL!, {
                waitUntil: 'domcontentloaded',
            });
            await page.evaluate(() => {
                window.localStorage.clear();
                window.sessionStorage.clear();
            });
        });
    },
});
