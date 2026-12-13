import { expect } from '@playwright/test';
import { appConfig } from '../../config/app';
import { ApiEndpoints } from '../../enums/app/app';
import { ApiRequestFn } from '../../fixtures/api/api-types';
import {
    Product,
    ProductListSchema,
} from '../../fixtures/api/schemas/app/productSchema';

/**
 * Finds the name of a product that can be bought right now. Orders lower the
 * stock of this shared shop until its next data reset, so any fixed product
 * can be sold out. The search starts after the first catalogue page, whose
 * products are the most likely to be sold out.
 *
 * @param {ApiRequestFn} apiRequest - The `apiRequest` fixture.
 * @returns {Promise<string>} The exact name of the first suitable product.
 * @throws {Error} When no suitable product is in stock.
 */
export async function findProductToBuy(
    apiRequest: ApiRequestFn
): Promise<string> {
    let lastPage = appConfig.firstPageToBuyFrom;

    for (let page = appConfig.firstPageToBuyFrom; page <= lastPage; page++) {
        const { status, body } = await apiRequest({
            method: 'GET',
            url: `${ApiEndpoints.PRODUCTS}?page=${page}`,
            baseUrl: process.env.API_URL,
        });

        expect(status).toBe(200);
        expect(ProductListSchema.parse(body)).toBeTruthy();
        const list = ProductListSchema.parse(body);

        const name = list.data?.find(isPlainPurchase)?.name;
        if (name) return name;
        lastPage = list.last_page ?? page;
    }

    throw new Error(
        `No product to buy: nothing suitable is in stock on catalogue pages ${appConfig.firstPageToBuyFrom} to ${lastPage}. The shop refills its stock when it resets its data.`
    );
}

// In stock, and nothing that could change the price the tests compare:
// no rental, no location offer, no eco discount.
function isPlainPurchase(product: Product): boolean {
    return (
        product.in_stock === true &&
        !product.is_rental &&
        !product.is_location_offer &&
        !product.is_eco_friendly
    );
}
