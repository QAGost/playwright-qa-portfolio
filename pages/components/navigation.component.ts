import { Locator, Page } from '@playwright/test';

/**
 * Component Object for the main navigation bar.
 * Demonstrates the component pattern for reusable UI fragments.
 *
 * Components are smaller, reusable pieces that can be composed into Page Objects.
 * Use this pattern for headers, footers, sidebars, modals, and other repeated UI elements.
 *
 * @example
 * ```ts
 * // Usage in a Page Object
 * export class LoginPage {
 *     readonly nav: NavigationComponent;
 *
 *     constructor(private readonly page: Page) {
 *         this.nav = new NavigationComponent(page);
 *     }
 * }
 *
 * // In tests, through the `nav` fixture
 * await nav.clickHome();
 * ```
 */
export class NavigationComponent {
    constructor(private readonly page: Page) {}

    // ==================== Locators ====================

    get container(): Locator {
        return this.page.getByRole('navigation');
    }

    get homeLink(): Locator {
        return this.page.getByRole('link', { name: 'Home' });
    }

    get contactLink(): Locator {
        return this.page.getByRole('link', { name: 'Contact' });
    }

    get categoriesButton(): Locator {
        return this.page.getByRole('button', { name: 'Categories' });
    }

    get signInLink(): Locator {
        return this.page.getByRole('link', { name: 'Sign in' });
    }

    // Logged-in user dropdown toggle; shows the user's name.
    get userMenu(): Locator {
        return this.page.getByTestId('nav-menu');
    }

    // Sign-out item inside the user dropdown (hidden until the menu opens).
    get signOutLink(): Locator {
        return this.page.getByTestId('nav-sign-out');
    }

    // Cart link in the header; its accessible name is just "cart".
    get cartLink(): Locator {
        return this.page.getByRole('link', { name: 'cart', exact: true });
    }

    // Item count on the cart link (sum of quantities); absent while the cart is empty.
    get cartQuantity(): Locator {
        return this.page.getByTestId('cart-quantity');
    }

    // ==================== Actions ====================

    /**
     * Opens the cart (the first checkout step) from the header link.
     *
     * @returns {Promise<void>}
     */
    async openCart(): Promise<void> {
        await this.cartLink.click();
    }

    /**
     * Navigates to the home page via the navigation link.
     *
     * @returns {Promise<void>}
     */
    async clickHome(): Promise<void> {
        await this.homeLink.click();
    }

    /**
     * Navigates to the contact page via the navigation link.
     *
     * @returns {Promise<void>}
     */
    async clickContact(): Promise<void> {
        await this.contactLink.click();
    }

    /**
     * Opens the product categories dropdown.
     *
     * @returns {Promise<void>}
     */
    async openCategories(): Promise<void> {
        await this.categoriesButton.click();
    }

    /**
     * Opens the logged-in user's dropdown menu.
     *
     * @returns {Promise<void>}
     */
    async openUserMenu(): Promise<void> {
        await this.userMenu.click();
    }

    /**
     * Signs out by opening the user menu and clicking the sign-out item.
     *
     * @returns {Promise<void>}
     */
    async signOut(): Promise<void> {
        await this.openUserMenu();
        await this.signOutLink.click();
    }
}
