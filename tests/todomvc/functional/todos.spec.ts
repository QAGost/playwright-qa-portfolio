import { expect, test } from '../../../fixtures/pom/test-options';
import { generateTodoTitle } from '../../../test-data/factories/todomvc/todo.factory';

// No sign-in on this app: start without the shop's saved session. Todos live
// in localStorage, which is discarded with each test's browser context, so
// there is nothing to clean up. This app uses `data-testid`, not the shop's
// `data-test`.
test.use({
    storageState: { cookies: [], origins: [] },
    testIdAttribute: 'data-testid',
});

test.describe('todomvc todos', () => {
    test.beforeEach(async ({ todoPage }) => {
        await todoPage.open();
    });

    test(
        'should show a new todo in the list when it is added',
        { tag: '@smoke' },
        async ({ todoPage }) => {
            const title = generateTodoTitle();

            await test.step('GIVEN the list is empty', async () => {
                await expect(todoPage.newTodoInput).toBeVisible();
                await expect(todoPage.todoItems).toHaveCount(0);
            });

            await test.step('WHEN the user adds a todo', async () => {
                await todoPage.addTodo(title);
            });

            await test.step('THEN it is the only todo, not done, and the input is ready for another', async () => {
                await expect(todoPage.todoItems).toHaveText([title]);
                await expect(todoPage.todoTitle(title)).toBeVisible();
                await expect(todoPage.todoCheckbox(title)).not.toBeChecked();
                await expect(todoPage.newTodoInput).toHaveValue('');
                await expect(todoPage.itemsLeft(1)).toBeVisible();
            });
        }
    );

    test(
        'should mark only the chosen todo as done when it is completed',
        { tag: '@smoke' },
        async ({ todoPage }) => {
            const other = generateTodoTitle();
            const chosen = generateTodoTitle();

            await test.step('GIVEN two todos that are not done', async () => {
                await todoPage.addTodo(other);
                await todoPage.addTodo(chosen);
                await expect(todoPage.todoItems).toHaveText([other, chosen]);
                await expect(todoPage.todoCheckbox(other)).not.toBeChecked();
                await expect(todoPage.todoCheckbox(chosen)).not.toBeChecked();
                await expect(todoPage.itemsLeft(2)).toBeVisible();
            });

            await test.step('WHEN the user completes the second one', async () => {
                await todoPage.completeTodo(chosen);
            });

            await test.step('THEN only that one is ticked and struck through', async () => {
                await expect(todoPage.todoCheckbox(chosen)).toBeChecked();
                await expect(todoPage.todoTitle(chosen)).toHaveCSS(
                    'text-decoration-line',
                    'line-through'
                );
                await expect(todoPage.todoCheckbox(other)).not.toBeChecked();
                await expect(todoPage.todoTitle(other)).toHaveCSS(
                    'text-decoration-line',
                    'none'
                );
                await expect(todoPage.itemsLeft(1)).toBeVisible();
            });
        }
    );

    test(
        'should remove only the chosen todo when it is deleted',
        { tag: '@smoke' },
        async ({ todoPage }) => {
            const other = generateTodoTitle();
            const chosen = generateTodoTitle();

            await test.step('GIVEN two todos', async () => {
                await todoPage.addTodo(other);
                await todoPage.addTodo(chosen);
                await expect(todoPage.todoItems).toHaveText([other, chosen]);
            });

            await test.step('WHEN the user deletes the second one', async () => {
                await todoPage.deleteTodo(chosen);
            });

            await test.step('THEN only the other todo is left', async () => {
                await expect(todoPage.todoItems).toHaveText([other]);
                await expect(todoPage.anyTextContaining(chosen)).toHaveCount(0);
                await expect(todoPage.itemsLeft(1)).toBeVisible();
            });
        }
    );

    test(
        'should show 0 items left after adding one todo (example of an expected failure)',
        { tag: '@sanity' },
        async ({ todoPage }) => {
            // BUG: PRETEND, not a real defect: "the counter should say 0 items left after one todo is added", written 2026-12-16, no plan row.
            // The app correctly says "1 item left", so the last assertion fails. test.fail() tells Playwright to expect that:
            // the test is reported as passed while it fails, and as failed if it ever starts passing (the cue to remove the marker).
            test.fail();
            const title = generateTodoTitle();

            await test.step('GIVEN the user has added one todo', async () => {
                await todoPage.addTodo(title);
                await expect(todoPage.todoItems).toHaveText([title]);
            });

            await test.step('THEN the counter says 0 items left', async () => {
                await expect(todoPage.itemsLeft(0)).toBeVisible();
            });
        }
    );
});
