# Test plan: Rentals

- Route: `/rentals` (would be `AppRoutes.RENTALS`; reached from the nav: Categories > Rentals,
  `data-test="nav-rentals"`)
- Auth: both. Explored signed out first, then signed in with the suite's storage state
  (`npx playwright test --project setup-ui`, then `state-load .auth/app/appStorageState.json`).
  The list is the same in both states.
- Explored: 2026-12-19 with playwright-cli, viewport 1920x1080
- Status: Draft, awaiting review
- Part of: the rental journey (Rentals overview > rental product page > hours slider > cart).
  The product page itself is covered by `plans/product-page.md`; this plan covers only what
  is specific to rentals there (the hours slider, the hourly total, the cart line).

## Business rules (from the source)

Skipped: `APP_SOURCE_DIR` is not set in `env/.env.dev`. Every expectation below comes from
the live app or from the API response; rules that only the source could settle are open
questions.

| Rule | Source (`path:line`) | Seen live | Agrees? |
| ---- | -------------------- | --------- | ------- |
| n/a  | n/a                  | n/a       | n/a     |

## Users and what they need

| User                                   | Goal                                               | Must work                                                                     |
| -------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| Contractor needing heavy machinery     | See which machines can be rented and pick one      | The list loads with every rental; each card opens the right machine           |
| Contractor booking a machine           | Rent it for a number of hours and know the cost    | Hours slider, hourly total = hours x rate, the cart keeps hours and the total |
| Visitor arriving from a shared link    | Land on `/rentals` directly, signed out            | Deep link loads without sign-in; reload and Back keep the list                |
| Signed-in customer                     | Same as above, with their account                  | Same list signed in; no errors                                                |
| Keyboard and assistive-technology user | Open a rental without a mouse; know what a card is | Tab to a card and Enter opens it; cards and controls have meaningful names    |
| Shopper comparing machines             | Open several machines in turn, maybe in new tabs   | Back returns to the list; a card can be opened in a new tab                   |

## Critical workflows (explored live)

| Workflow                                         | Observed                                                                                                                                                                                                      | Verdict                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Reach Rentals from the nav                       | Categories opens a list (Hand Tools, Power Tools, Other, Special Tools, separator, Rentals); Rentals goes to `/rentals`, title "Rentals Overview - Practice Software Testing - Toolshop - v5.0", h1 "Rentals" | works                                                  |
| See all rentals                                  | 3 cards: Excavator, Bulldozer, Crane, each with image (alt = name), h5 name and long description. API `total: 3`. Image alternates left/right                                                                 | works                                                  |
| Open a rental by mouse                           | Clicking a card (or its heading) opens `/product/<id>` with that name and its hourly rate (Excavator 136.50, Bulldozer 147.50, Crane 153.50)                                                                  | works                                                  |
| Choose hours and see the cost                    | Slider 1 to 10; label "Duration (3 hour(s))"; "$136.50 per hour / (Total $409.50)"; ArrowLeft at 1 stays 1; End goes to 10, ArrowRight past 10 stays 10                                                       | works                                                  |
| Add the rental to the cart                       | Toast "Product added to shopping cart."; `POST /carts/<id>` body `{"product_id":...,"quantity":3}`; cart line "Excavator / Item for rent, price per hour", quantity 3, price $136.50, total $409.50           | works                                                  |
| Change hours in the cart                         | Quantity spinbutton accepts 25: toast "Product quantity updated.", line and cart total $3,412.50. The product page slider caps at 10                                                                          | likely defect (assumption A1: 10 hours is the limit)   |
| Open a rental with the keyboard                  | Card has `tabindex="0"` and takes focus (first Tab after the heading, focus outline drawn), but Enter and Space do nothing; URL stays `/rentals`                                                              | likely defect (keyboard users cannot open a rental)    |
| Open a rental in a new tab                       | Cards are `div`s with a click handler, not links (no `href`, no role); middle-click or "open in new tab" is not possible                                                                                      | gap                                                    |
| Back from a rental, reload, deep link signed out | Back returns to `/rentals` with 3 cards; reload keeps 3 cards and the title; `/rentals` opens signed out without redirect                                                                                     | works                                                  |
| Signed in                                        | Same 3 cards; nav shows the account menu; no console errors (signed out: 3 errors from `GET /users/me` 401, app-wide)                                                                                         | works                                                  |
| No rentals (API mocked to `data: []`)            | Only the h1 "Rentals"; no "no rentals" message                                                                                                                                                                | gap                                                    |
| Products API fails (mocked 500)                  | The whole content area is blank, including the h1; no error message, no retry                                                                                                                                 | gap                                                    |
| Rental marked out of stock                       | API returns `in_stock: false` for all 3 rentals, yet Add to cart is enabled and adding works                                                                                                                  | works (assumption A2: stock does not apply to rentals) |
| Compare prices on the overview                   | The overview shows no rate; the user must open each machine to see its price                                                                                                                                  | gap (product decision, not planned as a failing test)  |

## Page summary

`/rentals` lists the products flagged `is_rental` (heavy machinery) as large cards with an
image, name and description, loaded by one `QUERY /products` call with `{"is_rental":"true"}`.
A card opens the normal product page, which for a rental shows an hourly rate, a 1 to 10 hour
slider and a running total; Add to cart puts the hours in the cart as the quantity. The
overview has no filters, sorting, pagination or prices.

## Element inventory

| Element                  | Proposed locator (verified live)                                  | Notes                                                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav Categories button    | exists: `NavigationComponent.categoriesButton`                    | `getByRole('button', { name: 'Categories' })`                                                                                                          |
| Nav Rentals link         | `getByRole('link', { name: 'Rentals' })`                          | Visible only after Categories is open; `data-test="nav-rentals"`, `href="/rentals"`. New getter on `NavigationComponent`                               |
| Page heading             | `getByRole('heading', { name: 'Rentals', level: 1 })`             | `data-test="page-title"`                                                                                                                               |
| Card names               | `getByRole('heading', { level: 5 })` (scoped to the card list)    | One h5 per card; clicking it opens the product. No main landmark on the page, so scope via the card container below                                    |
| One card's name          | `getByRole('heading', { name: '<rental name>', level: 5 })`       | Name comes from the API response, not hardcoded                                                                                                        |
| Card image               | `getByRole('img', { name: '<rental name>' })`                     | alt and title = product name                                                                                                                           |
| Card container           | `getByTestId('product-<id>')`                                     | No role or accessible name (a `div` with `tabindex="0"`); test id only fallback. `<id>` from the API response. Needed for focus and keyboard scenarios |
| Product page rate        | exists: `ProductPage.unitPrice`                                   | `data-test="unit-price"`, text `136.50`                                                                                                                |
| Hours slider             | `getByRole('slider', { name: 'ngx-slider' })`                     | `aria-valuemin="1"`, `aria-valuemax="10"`, `aria-valuenow`; keyboard Arrow/End/Home work. Accessible name is the library default (see RE-13)           |
| Duration label           | `getByText('Duration (<n> hour(s))')`                             | Template from enum                                                                                                                                     |
| Rental total             | `getByText('/ (Total $<total>)')`                                 | `span#total-price` has no test id or role; text match on the surrounding text                                                                          |
| Add to cart              | exists: `ProductPage.addToCartButton`                             | Enabled for rentals although `in_stock: false`                                                                                                         |
| Added toast              | exists: `ProductPage.addedToCartToast`                            | role `alert`, `Messages.PRODUCT_ADDED_TO_CART`                                                                                                         |
| Cart line note           | `getByText('Item for rent, price per hour')`                      | Inside the Item cell, under the product name                                                                                                           |
| Cart hours (quantity)    | `getByRole('spinbutton', { name: 'Quantity for <rental name>' })` | Checkout page; `CheckoutPage.lineQuantities` may already cover it                                                                                      |
| Cart line and cart total | exists: `CheckoutPage.linePrices`, `CheckoutPage.cartTotal`       |                                                                                                                                                        |
| Quantity-updated toast   | `getByRole('alert', { name: 'Product quantity updated.' })`       |                                                                                                                                                        |

## Messages observed

| Trigger                          | Exact text                                                             | Where it appears                                |
| -------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------- |
| Rentals page loaded              | `Rentals Overview - Practice Software Testing - Toolshop - v5.0`       | Document title                                  |
| Rentals page loaded              | `Rentals`                                                              | h1                                              |
| Rental product page, slider at n | `Duration (n hour(s))` (e.g. `Duration (3 hour(s))`)                   | Label above the slider                          |
| Rental product page              | `per hour`                                                             | After the rate                                  |
| Rental product page, slider at n | `/ (Total $409.50)` (3 h Excavator); `/ (Total $1535.00)` (10 h Crane) | After "per hour"; no thousands separator        |
| Add to cart                      | `Product added to shopping cart.`                                      | Toast (role alert); in `Messages` already       |
| Cart line for a rental           | `Item for rent, price per hour`                                        | Cart, under the item name                       |
| Change cart quantity             | `Product quantity updated.`                                            | Toast (role alert)                              |
| Cart total at 25 h Excavator     | `$3,412.50`                                                            | Cart line total and cart total (with separator) |
| No rentals (mocked)              | none: only the h1                                                      |                                                 |
| API error (mocked 500)           | none: blank content area                                               |                                                 |

## API calls observed

| Action                      | Method + endpoint                                                       | Status |
| --------------------------- | ----------------------------------------------------------------------- | ------ |
| Load `/rentals`             | `QUERY /products` body `{"is_rental":"true"}` (`per_page` 9, `total` 3) | 200    |
| Any page, signed out        | `GET /users/me`                                                         | 401    |
| Any page, signed in         | `GET /users/me`                                                         | 200    |
| First Add to cart           | `POST /carts` (creates the cart)                                        | 201    |
| Add to cart                 | `POST /carts/<cart id>` body `{"product_id":"<id>","quantity":<hours>}` | 200    |
| Change quantity in the cart | `PUT /carts/<cart id>/product/quantity`, then `GET /carts/<cart id>`    | 200    |

The rentals response is the source of truth for names, ids and rates in tests: wait for the
`QUERY /products` response on load and compare the cards to it, so a reseeded catalogue does
not break the suite.

## Scenarios

| ID    | Priority | Tag           | Title                                                                  | Impact (who, harm, likelihood)                         | Visual check        |
| ----- | -------- | ------------- | ---------------------------------------------------------------------- | ------------------------------------------------------ | ------------------- |
| RE-01 | P1       | `@smoke`      | Rentals page lists every rental returned by the API                    | All renters / blocked task / every visit               | none                |
| RE-02 | P1       | `@smoke`      | Rent a machine for some hours: total and cart line are hours x rate    | Renters / money / every booking                        | none                |
| RE-03 | P2       | `@sanity`     | Each rental card opens its own product page                            | Renters / blocked task (wrong machine booked) / common | none                |
| RE-04 | P2       | `@sanity`     | Rentals reached from the nav, by deep link signed out, reload and Back | Visitors from links, comparers / blocked task / common | none                |
| RE-05 | P2       | `@sanity`     | Keyboard user opens a rental with Tab and Enter (likely defect)        | Keyboard and AT users / blocked task / every visit     | none                |
| RE-06 | P2       | `@sanity`     | Signed-in customer sees the same rentals and no console errors         | Customers / blocked task / every signed-in visit       | none                |
| RE-07 | P3       | `@regression` | Hours slider stays within 1 to 10 and the label and total follow it    | Renters / money / occasional                           | none                |
| RE-08 | P3       | `@regression` | Changing hours in the cart recalculates line and total                 | Renters / money / occasional                           | none                |
| RE-09 | P4       | `@regression` | Hours above the slider maximum in the cart (assumption A1)             | Renters, shop / money / rare                           | none                |
| RE-10 | P4       | `@regression` | No rentals: the page says so (gap)                                     | Renters / annoyance / rare                             | none                |
| RE-11 | P4       | `@regression` | Products API fails: the page shows an error, not a blank page (gap)    | Renters / blocked task, confusion / rare               | none                |
| RE-12 | P4       | `@regression` | A rental card can be opened in a new tab (gap)                         | Comparers / annoyance / occasional                     | none                |
| RE-13 | P5       | `@regression` | Rentals list structure and names                                       | AT users, all / annoyance / regression guard           | toMatchAriaSnapshot |
| RE-14 | P5       | `@regression` | Rentals overview looks right                                           | All / annoyance / regression guard                     | toHaveScreenshot    |
| RE-15 | P5       | `@regression` | Rental total uses the same money format as the cart                    | Renters / annoyance / every total over $999            | none                |

### RE-01: Rentals page lists every rental returned by the API (P1, `@smoke`)

- Impact: every renter / blocked task / every visit; if the list is wrong or empty nothing
  can be rented.
- Business rule: none: observed behaviour only (the page shows the `is_rental` products).
- Preconditions: signed out (`resetStorageState()`), fresh context.
- Steps (Given / When / Then):
    1. GIVEN a signed-out visitor
    2. WHEN they go to `AppRoutes.RENTALS`, waiting for the `QUERY /products` response
    3. THEN the h1 "Rentals" is visible and there is one h5 card name per product in the response
- Expected: card count equals the response's `total` (3 today); each card name and image alt
  equals a product `name` in the response, in response order; the document title is the one
  in "Messages observed".
- Data: the API response; no factory.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: the loaded list.

### RE-02: Rent a machine for some hours: total and cart line are hours x rate (P1, `@smoke`)

- Impact: renters / money / every booking; a wrong total or lost hours charges the wrong amount.
- Business rule: none: observed behaviour only (total = hours x rate, hours sent as quantity).
- Preconditions: signed out, empty cart (fresh context).
- Steps (Given / When / Then):
    1. GIVEN the rentals page and the first rental from the API response
    2. WHEN the user opens it and moves the slider to n hours with the keyboard (n from a
       config constant inside 2..10, e.g. 3)
    3. THEN the label reads `Duration (n hour(s))` and the total reads `/ (Total $<n x rate>)`
    4. WHEN they press Add to cart
    5. THEN the toast "Product added to shopping cart." appears and the cart badge shows n
    6. WHEN they open the cart
    7. THEN the line shows the name, "Item for rent, price per hour", quantity n, price = rate,
       line total and cart total = n x rate
- Expected: as above; totals computed from the API rate, never hardcoded.
- Data: rate and name from the API response; hours from `config/`.
- Cleanup: none needed for an anonymous cart in a fresh context (own data); remove the line
  in `afterEach` if the reviewer wants it.
- Visual: none.
- Evidence screenshots: product page with the total, cart page.

### RE-03: Each rental card opens its own product page (P2, `@sanity`)

- Impact: renters / blocked task (wrong machine booked) / common.
- Business rule: none: observed behaviour only.
- Preconditions: signed out.
- Steps (Given / When / Then):
    1. GIVEN the rentals page
    2. WHEN, for each rental in the API response (`for...of`), the user clicks its card name
    3. THEN the URL is `AppRoutes.PRODUCT/<id>`, the h1 is that name, `unitPrice` equals its
       `price`, and the text "per hour" is shown
- Expected: as above for all cards; go back to `/rentals` between iterations.
- Data: API response.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: none.

### RE-04: Rentals reached from the nav, by deep link signed out, reload and Back (P2, `@sanity`)

- Impact: visitors following a link and users comparing machines / blocked task / common.
- Business rule: none: observed behaviour only.
- Preconditions: signed out.
- Steps (Given / When / Then):
    1. GIVEN the home page
    2. WHEN the user opens Categories and clicks Rentals
    3. THEN the URL is `/rentals` and the list is shown
    4. WHEN they open a rental and press Back
    5. THEN `/rentals` shows the same number of cards
    6. WHEN they reload
    7. THEN the list is shown again, no redirect to login
- Expected: h1 "Rentals" and the card count from the API after each step.
- Data: none.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: none.

### RE-05: Keyboard user opens a rental with Tab and Enter (P2, `@sanity`)

- Impact: keyboard and assistive-technology users / blocked task / every visit. Likely defect:
  the card takes focus (`tabindex="0"`, focus outline drawn) but Enter and Space do nothing.
- Business rule: none: observed behaviour only; expectation is the standard keyboard
  behaviour for a focusable control.
- Preconditions: signed out.
- Steps (Given / When / Then):
    1. GIVEN the rentals page
    2. WHEN the user tabs until the first card is focused and presses Enter
    3. THEN the product page of that rental opens
- Expected: URL `AppRoutes.PRODUCT/<first id>` and the h1 is its name. Fails today: /codetest
  writes it with `test.fail()` or `test.skip` plus `// FIXME:` and the `/issue` reference,
  never with an expectation that matches the bug.
- Data: API response.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: the focused card (`.playwright-cli/rentals-card-focus.png` shows the
  state seen during exploration).

### RE-06: Signed-in customer sees the same rentals and no console errors (P2, `@sanity`)

- Impact: customers / blocked task / every signed-in visit.
- Business rule: none: observed behaviour only.
- Preconditions: the `chromium` project's signed-in storage state.
- Steps (Given / When / Then):
    1. GIVEN a signed-in customer
    2. WHEN they open `/rentals`
    3. THEN the cards match the API response and the account menu (`nav.userMenu`) is shown
- Expected: as RE-01; no console error on the page.
- Data: run user from storage state.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: none.

### RE-07: Hours slider stays within 1 to 10 and the label and total follow it (P3, `@regression`)

- Impact: renters / money / occasional.
- Business rule: none: observed behaviour only (slider `aria-valuemin` 1, `aria-valuemax` 10).
- Preconditions: signed out, a rental product page.
- Steps (Given / When / Then):
    1. GIVEN a rental product page (slider at 1)
    2. WHEN the user presses ArrowLeft
    3. THEN the slider stays at 1, label `Duration (1 hour(s))`, total = rate
    4. WHEN they press End, then ArrowRight
    5. THEN the slider is 10, label `Duration (10 hour(s))`, total = 10 x rate
- Expected: as above; min and max from `config/` constants matching the slider's aria values.
- Data: API rate.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: slider at 10.

### RE-08: Changing hours in the cart recalculates line and total (P3, `@regression`)

- Impact: renters / money / occasional.
- Business rule: none: observed behaviour only.
- Preconditions: a rental in the cart with n hours (set up through the UI as in RE-02, or
  `POST /carts` + `POST /carts/<id>` over the API).
- Steps (Given / When / Then):
    1. GIVEN a rental in the cart at n hours
    2. WHEN the user changes the quantity to m (within 1..10) and leaves the field
    3. THEN the toast "Product quantity updated." appears and line and cart totals = m x rate
- Expected: as above.
- Data: hours from `config/`.
- Cleanup: none needed for an anonymous cart.
- Visual: none.
- Evidence screenshots: cart after the change.

### RE-09: Hours above the slider maximum in the cart (P4, `@regression`)

- Impact: renters and the shop / money / rare. The cart accepted 25 hours ($3,412.50 for the
  Excavator) while the product page caps at 10.
- Business rule: assumption A1: a rental is at most 10 hours, the slider's maximum.
- Preconditions: as RE-08.
- Steps: GIVEN a rental in the cart; WHEN the quantity is set to 11; THEN the cart refuses it
  and keeps the line at 10 hours or less.
- Expected: quantity 10 is accepted and totalled; 11 is refused. Fails today (the cart accepts
  25), so /codetest records the 11-hour case as `test.skip` plus `// FIXME:` naming the bug
  report; the 10-hour case is a normal passing test.
- Data: boundary values (10, 11) in `test-data/static/app/`.
- Cleanup: none needed for an anonymous cart.
- Visual: none.
- Evidence screenshots: cart after the change.

### RE-10: No rentals: the page says so (P4, `@regression`)

- Impact: renters / annoyance / rare. Gap: with an empty response only the h1 is shown.
- Business rule: none: observed behaviour only.
- Preconditions: `page.route` on the products query returning an empty `data` array.
- Steps: GIVEN the mocked empty response; WHEN `/rentals` loads; THEN the h1 is shown and no
  card is rendered.
- Expected: h1 visible, zero card headings (passes today). Assumption A3: the missing
  empty-state message is a finding for `/issue`; do not assert a message text that does not
  exist.
- Data: empty-response body (static, `test-data/static/app/`).
- Cleanup: none: route is per test.
- Visual: none.
- Evidence screenshots: the empty page.

### RE-11: Products API fails: the page shows an error, not a blank page (P4, `@regression`)

- Impact: renters / blocked task and confusion / rare. Gap: on a 500 the whole content area,
  including the h1, is blank, with no message.
- Business rule: none: observed behaviour only.
- Preconditions: `page.route` on the products query returning 500.
- Steps: GIVEN the mocked failure; WHEN `/rentals` loads; THEN the user is told something went
  wrong.
- Expected: assumption A3: the blank page is a finding for `/issue`. No error text exists to
  assert, so /codetest records it as `test.skip` plus `// FIXME:` naming the bug report.
- Data: none.
- Cleanup: none: route is per test.
- Visual: none.
- Evidence screenshots: `.playwright-cli/rentals-error.png` state.

### RE-12: A rental card can be opened in a new tab (P4, `@regression`)

- Impact: comparers / annoyance / occasional. Gap: cards are not links.
- Business rule: none.
- Preconditions: signed out.
- Steps: GIVEN the rentals page; THEN each card name sits in a link to `/product/<id>`.
- Expected: `getByRole('link', { name: <rental name> })` with `href` `/product/<id>`. Fails
  today; assumption A3: a finding for `/issue`, recorded as `test.skip` plus `// FIXME:` naming
  the bug report.
- Data: API response.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: none.

### RE-13: Rentals list structure and names (P5, `@regression`)

- Impact: assistive-technology users and all users / annoyance / regression guard.
- Business rule: none: observed behaviour only.
- Preconditions: signed out.
- Steps: GIVEN `/rentals` loaded; THEN the content block matches an aria snapshot: h1
  "Rentals", then per card an img and an h5 with the same name and a paragraph.
- Expected: `toMatchAriaSnapshot` with the names; descriptions as regex (`/.+/`) so copy edits
  do not break it.
- Data: none.
- Cleanup: none: read-only.
- Visual: toMatchAriaSnapshot of the content block under the h1.
- Evidence screenshots: none.

### RE-14: Rentals overview looks right (P5, `@regression`)

- Impact: all / annoyance / regression guard (alternating image left/right layout).
- Business rule: none.
- Preconditions: signed out, 1920x1080.
- Steps: GIVEN `/rentals` loaded and images decoded; THEN the card list matches the baseline.
- Expected: `toHaveScreenshot` of the card list (not the full page). The images are static
  assets and the text is static, so the list is stable; the floating "Open chat" and "Show live
  shop activity" buttons overlap the viewport and are masked. Windows-only baselines (see
  repo memory on visual baselines).
- Data: none.
- Cleanup: none: read-only.
- Visual: toHaveScreenshot of the card list, masks: `Open chat` and `Show live shop activity`
  buttons.
- Evidence screenshots: `.playwright-cli/rentals-default.png` state.

### RE-15: Rental total uses the same money format as the cart (P5, `@regression`)

- Impact: renters / annoyance / every total of $1,000 or more.
- Business rule: none: observed. Product page shows `/ (Total $1535.00)` (10 h Crane), the cart
  shows `$3,412.50` with a separator.
- Steps: GIVEN a rental page; WHEN the slider is at 10 for a rate over 100; THEN the total uses
  the cart's format.
- Expected: blocked on Q4 (which format is intended). Low priority.
- Data: API rate.
- Cleanup: none: read-only.
- Visual: none.
- Evidence screenshots: `.playwright-cli/rentals-detail-10h.png` state.

## Code this plan will need

- Page object / component: new `pages/app/rentals.page.ts` (heading, card names, card by
  test id, card image, `openRental(name)` action); extend `pages/app/product.page.ts` with the
  hours slider, duration label and rental total (`setHours(n)` action); extend
  `pages/components/navigation.component.ts` with the Rentals link and an
  `openRentals()` action; cart line note and quantity-updated toast on
  `pages/app/checkout.page.ts`.
- Fixture registration: needed for `RentalsPage` in `fixtures/pom/test-options.ts`.
- Enums: `AppRoutes.RENTALS = '/rentals'`; `Messages.RENTAL_CART_NOTE` ("Item for rent, price
  per hour"), `Messages.PRODUCT_QUANTITY_UPDATED` ("Product quantity updated."),
  `Messages.RENTAL_DURATION` ("Duration ({hours} hour(s))"), `Messages.RENTAL_TOTAL_PREFIX`
  ("/ (Total $"), `Messages.PER_HOUR` ("per hour"), page title. `ApiEndpoints.PRODUCTS` and
  `ApiEndpoints.CARTS` exist.
- Factories / static data: none for content (names and rates come from the API); an
  empty-products response body for RE-10 in `test-data/static/app/`; boundary hours (10, 11)
  for RE-09.
- Config constants: rental hours min (1), max (10) and the hours used in RE-02 and RE-08 in
  `config/`; screenshot diff threshold for RE-14.
- Schema: if /codetest validates the rentals response, `fixtures/api/schemas/app/productSchema.ts`
  already has `is_rental`; check it parses the `QUERY /products` list response.

## Out of scope

- The rest of the product page (favourites, compare, related products, CO2 badge): covered by
  `plans/product-page.md`.
- Checkout beyond the cart step for a rental: covered by `plans/checkout.md`; whether a rental
  invoice differs was not explored.
- The 401 console errors from `GET /users/me` when signed out: app-wide, not rentals-specific.
- Language switcher translations of this page: not explored.
- Absence of prices on the overview: noted as a product gap, not planned as a failing test.

## Assumptions

The demo app has no product owner to answer Q1 to Q3, so these were taken by the human
reviewer on 2026-12-19. Revisit them if the app's source (Q6) says otherwise.

1. A1 (was Q1): 10 hours, the slider's maximum, is the business limit for a rental. The cart
   accepting 25 hours is a likely defect; RE-09 records the over-limit case as
   `test.skip` plus `// FIXME:`.
2. A2 (was Q2): stock does not apply to rentals. `in_stock: false` with an enabled Add to cart
   is expected; no test asserts stock on a rental.
3. A3 (was Q3): the missing empty-state message, the blank page on API failure and the cards
   not being links are findings for `/issue`. RE-10 asserts only the structure that exists;
   RE-11 and RE-12 are `test.skip` plus `// FIXME:` naming the bug report.

## Open questions

4. Q4: Which money format is intended for the rental total (`$1535.00` vs the cart's
   `$3,412.50`)?
5. Q5 (answered 2026-12-19): the demo database resets every hour, so treat product ids as
   unstable, as `plans/product-search.md` does. Tests read names, ids and rates from the API
   response or find a rental by its name; none is hardcoded.
6. Q6: `APP_SOURCE_DIR` is not set, so no business rule was checked against the source; set it
   to confirm A1 and A2.

## Proposal

- Scope: plans/rentals.md only; code in the section above is for /codetest
- Confidence: 7 (medium)
- Rationale:
    - +: every workflow walked live signed out and signed in; API calls and bodies captured;
      totals checked arithmetically at 1, 3, 10 and 25 hours.
    - +: expectations driven by the API response, not by hardcoded names, ids or prices.
    - -: no source check (APP_SOURCE_DIR unset), so the hour limit and stock rules are unconfirmed.
    - -: empty and error states seen only with mocked responses.
    - -: the card container has no role or name, so some locators fall back to test ids built
      from dynamic ids.
- Unknowns: Q4 and Q6 above; A1 to A3 are assumptions, not confirmed rules.
