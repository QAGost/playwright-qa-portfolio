/**
 * Application-specific constants.
 * Add your application's repeated string values here.
 *
 * @example
 * ```ts
 * import { Messages, ApiEndpoints } from '../../enums/app/app';
 *
 * await expect(page.getByText(Messages.LOGIN_ERROR)).toBeVisible();
 * ```
 */

/** Common UI messages — every value verified against the live demo app */
export enum Messages {
    LOGIN_ERROR = 'Invalid email or password',
    EMAIL_REQUIRED = 'Email is required',
    PASSWORD_REQUIRED = 'Password is required',
    EMAIL_FORMAT_INVALID = 'Email format is invalid',
    /** Heading above search results; the term follows the prefix */
    SEARCH_CAPTION_PREFIX = 'Searched for: ',
    /** Result count under the caption; `{count}` and `{term}` are filled in */
    NO_PRODUCTS_FOUND = 'There are no products found.',
    /** Toast after pressing Add to cart */
    PRODUCT_ADDED_TO_CART = 'Product added to shopping cart.',
    SEARCH_RESULT_COUNT = "{count} products found for '{term}'",
    /** Toast when a signed-out visitor presses Add to favourites */
    FAVOURITE_UNAUTHORIZED = 'Unauthorized, can not add product to your favorite list.',
    /** Wizard step 2 for a signed-in shopper (after the greeting and name) */
    ALREADY_LOGGED_IN = 'you are already logged in',
    /** Wizard step 4 after "Check payment" */
    PAYMENT_SUCCESSFUL = 'Payment was successful',
    /** Wizard confirmation; the invoice number follows */
    ORDER_THANKS_PREFIX = 'Thanks for your order! Your invoice number is ',
}

/** Payment methods offered in the checkout (labels as shown in the select) */
export enum PaymentMethods {
    BANK_TRANSFER = 'Bank Transfer',
    CASH_ON_DELIVERY = 'Cash on Delivery',
    CREDIT_CARD = 'Credit Card',
    BUY_NOW_PAY_LATER = 'Buy Now Pay Later',
    GIFT_CARD = 'Gift Card',
}

/** Currency the shop shows prices in (verified on the cart, 2026-11-23) */
export enum Currency {
    /** Put directly before a price, e.g. `$14.15` */
    SYMBOL = '$',
}

/** UI route paths */
export enum AppRoutes {
    LOGIN = '/auth/login',
    ACCOUNT = '/account',
    HOME = '/',
    /** Cart and checkout steps (the cart is the first step) */
    CHECKOUT = '/checkout',
    /** Product detail pages: `/product/<generated id>` */
    PRODUCT = '/product',
    /** The signed-in shopper's invoices */
    INVOICES = '/account/invoices',
    /** The signed-in shopper's favourite products */
    FAVORITES = '/account/favorites',
    /** The signed-in shopper's profile form */
    PROFILE = '/account/profile',
}

/** API endpoint paths */
export enum ApiEndpoints {
    LOGIN = '/users/login',
    LOGOUT = '/users/logout',
    CURRENT_USER = '/users/me',
    REGISTER = '/users/register',
    USERS = '/users',
    PRODUCTS = '/products',
    PRODUCTS_SEARCH = '/products/search',
    FAVORITES = '/favorites',
    CARTS = '/carts',
    PAYMENT_CHECK = '/payment/check',
    INVOICES = '/invoices',
}

/**
 * Auth state files written by the setup projects
 * (`tests/app/auth-api.setup.ts` and `tests/app/auth.setup.ts`).
 */
export enum StorageStatePaths {
    APP = '.auth/app/appStorageState.json',
    API_ACCESS_TOKEN = '.auth/app/apiAccessToken.json',
    RUN_USER = '.auth/app/runUser.json',
}

/**
 * Keys the app writes to the browser's localStorage (observed live with
 * playwright-cli on 2026-12-19).
 */
export enum BrowserStorageKeys {
    /** The signed-in user's API access token (a JWT); removed on sign-out */
    AUTH_TOKEN = 'auth-token',
}
