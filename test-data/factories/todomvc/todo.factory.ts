import { faker } from '@faker-js/faker';

/** Length of the random suffix that keeps two generated titles distinct. */
const UNIQUE_SUFFIX_LENGTH = 8;

/**
 * Generates a readable, unique todo title.
 *
 * @returns {string} A title such as `Buy Soft Cotton Chair x7Gk2PqL`.
 */
export const generateTodoTitle = (): string =>
    `Buy ${faker.commerce.productName()} ${faker.string.alphanumeric(UNIQUE_SUFFIX_LENGTH)}`;
