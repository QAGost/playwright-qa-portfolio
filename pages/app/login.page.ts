import { expect, Locator, Page } from '@playwright/test';
import {
    ApiEndpoints,
    AppRoutes,
    BrowserStorageKeys,
    Messages,
} from '../../enums/app/app';
import { NavigationComponent } from '../components/navigation.component';

/**
 * Page Object for the login page (`/auth/login`, plans/login.md). Locators
 * verified live with playwright-cli on 2026-11-22 and again on 2026-12-15.
 */
export class LoginPage {
    /** Header navigation: shows the user menu once someone is signed in */
    readonly nav: NavigationComponent;

    constructor(private readonly page: Page) {
        this.nav = new NavigationComponent(page);
    }

    // ==================== Locators ====================

    get heading(): Locator {
        return this.page.getByRole('heading', { name: 'Login' });
    }

    get emailInput(): Locator {
        return this.page.getByLabel('Email address *');
    }

    get passwordInput(): Locator {
        return this.page.getByLabel('Password *');
    }

    get loginButton(): Locator {
        return this.page.getByRole('button', { name: 'Login' });
    }

    get errorMessage(): Locator {
        return this.page.getByText(Messages.LOGIN_ERROR);
    }

    get emailRequiredError(): Locator {
        return this.page.getByText(Messages.EMAIL_REQUIRED);
    }

    get passwordRequiredError(): Locator {
        return this.page.getByText(Messages.PASSWORD_REQUIRED);
    }

    get emailFormatError(): Locator {
        return this.page.getByText(Messages.EMAIL_FORMAT_INVALID);
    }

    // ==================== Actions ====================

    /**
     * Opens the login page directly.
     *
     * @returns {Promise<void>} Resolves when the page has loaded.
     */
    async open(): Promise<void> {
        await this.page.goto(`${process.env.APP_URL!}${AppRoutes.LOGIN}`, {
            waitUntil: 'domcontentloaded',
        });
    }

    /**
     * Fills in the login form without submitting it, so a test can time the
     * submit on its own (the `measure` fixture, plans/perf-trends.md).
     *
     * @param {string} email - The user's email address.
     * @param {string} password - The user's password.
     * @returns {Promise<void>} Resolves when both fields are filled.
     */
    async fillCredentials(email: string, password: string): Promise<void> {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
    }

    /**
     * Clicks the Login button without filling anything in.
     *
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async submit(): Promise<void> {
        await this.loginButton.click();
    }

    /**
     * Fills in the credentials and clicks Login.
     *
     * No response wait here: invalid input can be rejected by client-side
     * validation without any request being sent. Callers assert the outcome
     * with web-first assertions, which wait automatically.
     *
     * @param {string} email - The user's email address.
     * @param {string} password - The user's password.
     * @returns {Promise<void>} Resolves when the form has been submitted.
     */
    async login(email: string, password: string): Promise<void> {
        await this.fillCredentials(email, password);
        await this.submit();
    }

    /**
     * Fills in the credentials, submits the form and waits for the login API
     * to answer. Use it only when the input passes client-side validation;
     * otherwise no request is sent and the wait never resolves.
     *
     * @param {string} email - The user's email address.
     * @param {string} password - The user's password.
     * @returns {Promise<number>} The HTTP status of the login API response.
     */
    async loginAndWaitForResponse(
        email: string,
        password: string
    ): Promise<number> {
        const responsePromise = this.page.waitForResponse(
            (response) =>
                response.url().endsWith(ApiEndpoints.LOGIN) &&
                response.request().method() === 'POST'
        );
        await this.login(email, password);
        const response = await responsePromise;
        return response.status();
    }

    /**
     * Logs in and checks that it worked: the header shows the user menu.
     * Use it when the login is expected to succeed.
     *
     * @param {string} email - The user's email address.
     * @param {string} password - The user's password.
     * @returns {Promise<void>} Resolves when the user is signed in.
     */
    async loginAndVerify(email: string, password: string): Promise<void> {
        await this.login(email, password);
        await expect(this.nav.userMenu).toBeVisible();
    }

    /**
     * Reads the API access token the app keeps in localStorage after a login,
     * so a test can check what the API does with it.
     *
     * @returns {Promise<string | null>} The token, or null when nobody is signed in.
     */
    async readAuthToken(): Promise<string | null> {
        return this.page.evaluate(
            (key) => window.localStorage.getItem(key),
            BrowserStorageKeys.AUTH_TOKEN
        );
    }
}
