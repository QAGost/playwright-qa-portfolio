import { Locator, Page } from '@playwright/test';
import { TodoLabels, TodoMessages } from '../../enums/todomvc/todomvc';

/**
 * Page Object for the TodoMVC demo app. Locators verified live with
 * playwright-cli on 2026-12-16.
 */
export class TodoPage {
    constructor(private readonly page: Page) {}

    // ==================== Locators ====================

    get newTodoInput(): Locator {
        return this.page.getByRole('textbox', { name: TodoLabels.NEW_TODO });
    }

    // Only todos have a toggle; the filter links are list items too.
    get todoItems(): Locator {
        return this.page.getByRole('listitem').filter({
            has: this.page.getByRole('checkbox', { name: TodoLabels.TOGGLE }),
        });
    }

    todoItem(title: string): Locator {
        return this.todoItems.filter({
            has: this.page.getByText(title, { exact: true }),
        });
    }

    todoTitle(title: string): Locator {
        return this.todoItem(title).getByText(title, { exact: true });
    }

    // Page-wide and not exact on purpose: for proving that a title is gone,
    // even as part of a longer text.
    anyTextContaining(title: string): Locator {
        return this.page.getByText(title);
    }

    todoCheckbox(title: string): Locator {
        return this.todoItem(title).getByRole('checkbox', {
            name: TodoLabels.TOGGLE,
        });
    }

    deleteButton(title: string): Locator {
        return this.todoItem(title).getByRole('button', {
            name: TodoLabels.DELETE,
        });
    }

    // ==================== Feedback ====================

    // The counter is the app's only feedback: it shows no success, error or
    // validation messages. The footer has no role, so the counter is found by
    // its `data-testid`; the spec sets `testIdAttribute` to match.
    itemsLeft(count: number): Locator {
        const text =
            count === 1
                ? TodoMessages.ONE_ITEM_LEFT
                : TodoMessages.ITEMS_LEFT.replace('{count}', String(count));
        return this.page
            .getByTestId('todo-count')
            .and(this.page.getByText(text, { exact: true }));
    }

    // ==================== Actions ====================

    /**
     * Opens the app.
     *
     * @returns {Promise<void>} Resolves when the page has loaded.
     */
    async open(): Promise<void> {
        await this.page.goto(process.env.TODOMVC_URL!, {
            waitUntil: 'domcontentloaded',
        });
    }

    /**
     * Types a todo and submits it with Enter.
     *
     * @param {string} title - The todo text.
     * @returns {Promise<void>} Resolves when Enter has been pressed.
     */
    async addTodo(title: string): Promise<void> {
        await this.newTodoInput.fill(title);
        await this.newTodoInput.press('Enter');
    }

    /**
     * Ticks a todo's checkbox.
     *
     * @param {string} title - The todo to complete.
     * @returns {Promise<void>} Resolves when the checkbox is ticked.
     */
    async completeTodo(title: string): Promise<void> {
        await this.todoCheckbox(title).check();
    }

    /**
     * Deletes a todo. Its delete button appears only on hover.
     *
     * @param {string} title - The todo to delete.
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async deleteTodo(title: string): Promise<void> {
        await this.todoItem(title).hover();
        await this.deleteButton(title).click();
    }
}
