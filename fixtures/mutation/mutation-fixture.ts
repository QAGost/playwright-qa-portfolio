import { test as base } from '@playwright/test';
import { appConfig } from '../../config/app';
import { mutationConfig } from '../../config/util/util';
import { findMutant } from './mutants';

/** Annotation type recorded the first time the mutant changes a response in a test */
export const MUTANT_HIT_ANNOTATION = 'mutant-hit';

/** Setup projects sign in for every other test; a mutant there would break them all */
const SETUP_FILE_SUFFIX = '.setup.ts';

/**
 * Mutation testing at the network boundary. Off unless `MUTANT` names a mutant
 * from `mutants.ts`; then every browser context routes the matching API
 * requests through that mutant. Only browser tests are affected: API specs use
 * `request`, which never passes through a context route.
 */
export const test = base.extend({
    context: async ({ context }, use, testInfo) => {
        if (
            mutationConfig.mutant === '' ||
            testInfo.file.endsWith(SETUP_FILE_SUFFIX)
        ) {
            await use(context);
            return;
        }
        const mutant = findMutant(mutationConfig.mutant);
        const apiUrl = new URL(appConfig.apiUrl);
        const apiBasePath = apiUrl.pathname.replace(/\/$/, '');
        await context.route(
            (url) =>
                url.origin === apiUrl.origin &&
                mutant.matches(url.pathname.slice(apiBasePath.length)),
            async (route) => {
                if (
                    mutant.method &&
                    route.request().method() !== mutant.method
                ) {
                    await route.fallback();
                    return;
                }
                if (
                    !testInfo.annotations.some(
                        (a) => a.type === MUTANT_HIT_ANNOTATION
                    )
                ) {
                    testInfo.annotations.push({
                        type: MUTANT_HIT_ANNOTATION,
                        description: mutationConfig.mutant,
                    });
                }
                await mutant.apply(route);
            }
        );
        await use(context);
    },
});
