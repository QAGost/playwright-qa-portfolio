/**
 * Application configuration object.
 * Contains URL configuration for the main application.
 *
 * For route paths and API endpoints, use enums from `enums/app/app.ts`.
 */
export const appConfig = {
    /** Frontend application URL loaded from the APP_URL env variable */
    appUrl: process.env.APP_URL!,
    /** Backend API URL loaded from the API_URL env variable */
    apiUrl: process.env.API_URL!,
    /** Products per page in the home page grid (verified live 2026-11-23) */
    homeGridPageSize: 9,
    /** First catalogue page to pick a product to buy from; page 1 is the most likely to be sold out */
    firstPageToBuyFrom: 2,
    /** Currency symbol the shop puts before prices in the cart */
    currencySymbol: '$',
    /** Quantity the product page starts with, and what one press of Add to cart adds */
    defaultQuantity: 1,
    /** A quantity above one that tests buy in a single add (PP-03) */
    severalQuantity: 3,
    /** HTTP status of an unauthenticated request */
    unauthorizedStatus: 401,
    /** Decimal places the shop shows in prices */
    priceDecimals: 2,
    /** HTTP status of a missing resource */
    notFoundStatus: 404,
    /** HTTP status a mutant returns to simulate a server failure */
    serverErrorStatus: 500,
    /** Factor a mutant multiplies prices by */
    mutantPriceFactor: 2,
    /** Text a mutant appends to names, so a changed name is visible in traces */
    mutantNameSuffix: ' (mutant)',
    /** Mutant id for this run, from the MUTANT env variable; empty means no mutation */
    mutant: process.env.MUTANT ?? '',
};
