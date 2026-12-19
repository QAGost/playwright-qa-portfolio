import { Locator, Page } from '@playwright/test';
import { AppRoutes } from '../../enums/app/app';

/**
 * Page Object for the signed-in shopper's account page (`/account`), where a
 * successful login lands. Locators verified live with playwright-cli on
 * 2026-12-19.
 */
export class AccountPage {
    constructor(private readonly page: Page) {}

    // ==================== Locators ====================

    get heading(): Locator {
        return this.page.getByRole('heading', { name: 'My account', level: 1 });
    }

    // ==================== Actions ====================

    /**
     * Opens the account page.
     *
     * @returns {Promise<void>} Resolves when the page has loaded.
     */
    async open(): Promise<void> {
        await this.page.goto(`${process.env.APP_URL!}${AppRoutes.ACCOUNT}`, {
            waitUntil: 'domcontentloaded',
        });
    }
}
