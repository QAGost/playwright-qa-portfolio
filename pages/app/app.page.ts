import { Locator, Page } from '@playwright/test';
import { NavigationComponent } from '../components/navigation.component';

/**
 * Page Object for what every page of the shop shares: the header navigation
 * (`NavigationComponent`), plus the account heading that a successful login
 * lands on. The login form itself is `LoginPage` (`login.page.ts`).
 */
export class AppPage {
    /** Navigation component for header/nav interactions */
    readonly nav: NavigationComponent;

    constructor(private readonly page: Page) {
        this.nav = new NavigationComponent(page);
    }

    // ==================== Locators ====================

    // Title of the account page a successful login lands on.
    get accountHeading(): Locator {
        return this.page.getByRole('heading', { name: 'My account', level: 1 });
    }

    // ==================== Actions ====================

    /**
     * Navigates to the application home page using the configured APP_URL.
     * Waits for the page to reach DOM content loaded state.
     *
     * @returns {Promise<void>} Resolves when navigation is complete.
     */
    async openHomePage(): Promise<void> {
        await this.page.goto(process.env.APP_URL!, {
            waitUntil: 'domcontentloaded',
        });
    }
}
