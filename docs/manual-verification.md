# Findings to verify by hand

Everything the test plans recorded as a likely defect, gap or observation, with steps to
reproduce each in a browser or terminal. Tick a box only when you saw it yourself; change the
plan's wording if you did not. Checked against the live site on 2026-11-22 and 2026-11-23, which
may have changed since (the data is wiped every hour).

**Setup for all steps:** Chrome or Edge, DevTools open (F12) on the **Network** tab, site
`https://practicesoftwaretesting.com`. A request's method and status show in the Network list;
filter by `api.` to see only API calls.

**Account safety:** the site locks an account after 3 failed logins. Never fail a login on an
account you want to keep. Use a made-up email (`nobody-123@example.com`) for failed logins, or
register a throwaway account first (Sign in → Register your account; any made-up details; the
site deletes all users every hour).

## A. Likely defects (verify these first)

| #   | Finding                                                     | Plan                                                 | Verified               | Severity |
| --- | ----------------------------------------------------------- | ---------------------------------------------------- | ---------------------- | -------- |
| A1  | Double-click on Add to cart: badge says 2, cart holds 1     | product-page PP-06; bug-reports/cart-double-click.md | [x] you and Claude     | Medium   |
| A2  | Double-click on Login sends two login requests              | login; docs/bug-reports/                             | [x] you and Claude     | Low      |
| A3  | Sorting search results changes which products are listed    | product-search PS-08                                 | [x] you, Network tab   | Low      |
| A4  | Back from a product page loses the search                   | product-search PS-07                                 | [ ]                    | Low      |
| A5  | Unknown product id shows a blank page (and a 500 behind it) | product-page PP-08                                   | [ ]                    | Low      |
| A6  | A token issued before an account lock still works           | api-users API-18                                     | [x] Claude, 2026-11-23 | Medium   |
| A7  | Any customer can search all users' personal data            | api-security SEC-02                                  | [ ]                    | High     |
| A8  | A customer can read another customer's favourite by id      | api-security SEC-07                                  | [ ]                    | Low      |
| A9  | API lacks HSTS and `nosniff`; discloses the server version  | api-security SEC-17                                  | [ ]                    | Low      |
| A10 | Catalog writes are accepted without a token                 | api-security SEC-09                                  | [ ]                    | Medium   |
| A11 | The cart accepts more rental hours than the product page    | rentals RE-09                                        | [ ]                    | Low      |
| A12 | A rental card takes keyboard focus but Enter does nothing   | rentals RE-05                                        | [ ]                    | Low      |
| A13 | Sign-out leaves the access token valid                      | login LOGIN-27                                       | [x] you, 2026-12-19    | Medium   |

### A1. Double-click on Add to cart: badge 2, cart holds 1

1. Open a **new tab** (a fresh tab has no cart) and go to the home page.
2. Search for `Combination Pliers`, open the product.
3. In DevTools, filter the Network tab by `carts`.
4. **Double-click** "Add to cart" (two quick clicks).
5. Look at the cart count in the header, then click the cart link and read the quantity.

- Expected: the count and the cart quantity agree (1 for a single add, or 2 and 2).
- Seen: count **2**, cart quantity **1**, total $14.15. Network shows **two** `POST /carts` (201),
  then two `POST /carts/<id>` (200), and the two requests use different cart ids.
- Also try: a single click in a fresh tab (count 1, cart 1) to confirm it is the double-click.
- Repeated 2026-11-23: 4 of 4 fresh sessions gave badge 2 and cart quantity 1. Note which number you
  see in the header and which on the cart page; they should differ.

### A2. Double-click on Login sends two login requests

Safe to run: it uses a made-up email, so no real account can be locked.

1. Open `https://practicesoftwaretesting.com/auth/login` in a fresh tab, signed out.
2. Press F12, open the **Network** tab and type `login` in its filter box. Click the bin icon
   (Clear) so the list is empty.
3. Type `nobody-123@example.com` in **Email address** and `NotARealPass1!` in **Password**.
4. **Single-click** "Login". Count the `login` rows in the Network list.
5. Reload the page (F5), clear the list again and fill the same two fields.
6. **Double-click** "Login" (two quick clicks). Count the `login` rows again.

| Action       | `POST /users/login` requests | Status | On the page                 |
| ------------ | ---------------------------- | ------ | --------------------------- |
| Single click | 1                            | 401    | "Invalid email or password" |
| Double-click | **2**                        | 401    | "Invalid email or password" |

- Expected: one request for one login attempt, however fast the user clicks.
- Seen: two requests (run 2026-11-23: 1 request, then 3 in total after the double-click, so 2
  for the double-click). The page shows a single error message either way, so the user cannot
  tell.
- Why it matters: the site locks an account after 3 failed logins (423 on the 4th). A user who
  mistypes a password and double-clicks uses two attempts at once. **Do not try this with a real
  account.**
- Not framework-specific: the app is Angular, and any button that stays clickable while its
  request is in flight behaves this way; the usual fix is to disable it until the response
  arrives.
- Full report: [login-double-click.md](bug-reports/login-double-click.md).

### A3. Sorting changes the result set

1. Open `https://practicesoftwaretesting.com` in a fresh tab, signed out. Leave the **Sort**
   dropdown on its empty first option.
2. In the **Search** box type `hammer` and press **Search** (or Enter).
3. Read the line under "Searched for: hammer" and count the tiles. Write the names down.
4. Open the **Sort** dropdown and choose **Name (A - Z)**.
5. Read the line again, count the tiles and compare the names with step 3.
6. Optional: choose **Price (Low - High)** and **Name (Z - A)**; the count stays at 7.

| Step | Count line                      | Tiles                                                                                                                                                      |
| ---- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3    | `6 products found for 'hammer'` | Claw Hammer with Shock Reduction Grip, Hammer, Claw Hammer, Thor Hammer, Claw Hammer with Fiberglass Handle, Court Hammer                                  |
| 5    | `7 products found for 'hammer'` | Claw Hammer, Claw Hammer with Fiberglass Handle, Claw Hammer with Shock Reduction Grip, Court Hammer, Hammer, **Sledgehammer**, Thor Hammer (A to Z order) |

- Expected: the same six products in a different order (sorting should not change which
  products match).
- Seen: **6** becomes **7**; "Sledgehammer" appears only after sorting.
- Why (Network tab, filter `products`): the search sends `QUERY /products/search` and matches
  whole words ("Sledgehammer" is not the word "hammer"). The sort sends `QUERY /products` with
  the same text and matches part of a word, so it finds "Sledgehammer".
- If you see 7 tiles at step 3, the data or the site has changed: tell me the names you see and
  I will update the plan.
- Which list is "right" is a product decision. The finding is that the same search gives two
  different answers depending on whether you sorted.

### A4. Back loses the search

1. Search for `drill`; four cordless drills are listed.
2. Click one product to open it.
3. Press the browser's **Back** button.

- Expected: the `drill` results are still there.
- Seen: the unfiltered home page; the search is gone. The address stays `/` the whole time.
- A UX defect rather than a crash: nothing is broken, but a shopper comparing products must
  retype the search each time.

### A5. Unknown product id: blank page

1. Open any product, then in the address bar change the last character of the id
   (`/product/01M84…` becomes `/product/01M84…X`) and press Enter. This is what an old
   bookmark or a mistyped link does; a shopper cannot reach it by clicking.
2. Look at the page and at the Network tab (filter `products`).

- Expected: a clear "product not found" message.
- Seen: a blank page with only an empty "Related products" heading. `GET /products/does-not-exist`
  is **404** and `GET /products/does-not-exist/related` is **500**.
- Real-life case: product ids change when the site reseeds its data, so an old bookmark ends
  here.

### A6. A token issued before an account lock still works

Needs a terminal (Git Bash; PowerShell users: use `curl.exe`). **Use a throwaway account.**

1. Register a throwaway account in the browser (note its email and password).
2. Log in through the API and keep the token from the response (`access_token`):
   `curl -s -X POST https://api.practicesoftwaretesting.com/users/login -H "Content-Type: application/json" -d '{"email":"<email>","password":"<password>"}'`
3. Lock it: send the same request with a **wrong** password four times. The 4th answers
   **423** "Account locked, too many failed attempts. Please contact the administrator."
4. Confirm the lock: the **correct** password now also answers 423.
5. Use the old token:
   `curl -s -o /dev/null -w "%{http_code}" https://api.practicesoftwaretesting.com/users/me -H "Authorization: Bearer <token>"`

- Expected: 401 or 403, as the account is locked.
- Seen: **200**. A locked account's existing session keeps working.
- Result 2026-11-23, run by Claude on a throwaway user: register 201, login 200, `/users/me` 200;
  wrong-password attempts 1 to 3 gave 401 and attempt **4** gave **423**; the correct password then
  also gave 423; `/users/me` with the old token still gave **200**. Reproduces.
- Scope, tested 2026-11-23 on a throwaway user: after the lock the old token still gave 200 on
  `GET /users/me`, `GET /invoices` (the order history), `PUT /users/<id>` (a profile change) and
  `GET /favorites`. A request with no token gets 401. The token lives **300 seconds** (5
  minutes; `expires_in` in the login response). Logging out works: `GET /users/logout` (200),
  after which the same token gets 401. **Placing an order works too:** with the old token on the locked account, `POST /invoices` (cash on
  delivery, one product) answered **201** and the order then showed in `GET /invoices`; the same
  request without a token got 401, and the account itself stayed locked (login 423). The order
  needs an address the shop's own `GET /postcode-lookup` returns (it rejects other city and
  country combinations with 422), which the checkout plan has to build into its test data.
- Note: the lock itself is by design (upstream issue #843); the open question is whether it
  should also end existing sessions.

### Getting a token for A8 and B13

Needs a terminal (Git Bash; PowerShell users: use `curl.exe`). **Use throwaway accounts only.**

1. Register a throwaway account in the browser (Sign in → Register your account; made-up
   details). Note its email and password.
2. Log in through the API and copy `access_token` from the response:
   `curl -s -X POST https://api.practicesoftwaretesting.com/users/login -H "Content-Type: application/json" -d '{"email":"<email>","password":"<password>"}'`
3. The token lives 5 minutes; repeat step 2 when a request answers 401.

### A7. Any customer can search all users' personal data

**Steps to reproduce withheld.** This finding exposes other people's personal data on a live
site, so it is reported privately to the site's maintainers first; the steps are published once
it is fixed or the maintainers agree.

- Expected: an ordinary customer cannot list or search other customers (the admin-only user
  list correctly refuses them with 403).
- Seen 2026-11-26 (Claude, throwaway customer): a user search answered **200** with other users'
  names, email addresses, phone numbers, dates of birth and addresses.
- Severity High: personal data of every registered user, to anyone who registers.

### A8. A customer can read another customer's favourite

1. Register two throwaway accounts, A and B, and get a token for each (above).
2. Signed in as B in the browser, open any product and press **Add to favourites**.
3. Find the favourite's id with B's token:
   `curl -s https://api.practicesoftwaretesting.com/favorites -H "Authorization: Bearer <token B>"`
   (the `id` of the first entry).
4. Read it with A's token:
   `curl -s -w " [%{http_code}]\n" https://api.practicesoftwaretesting.com/favorites/<id> -H "Authorization: Bearer <token A>"`

- Expected: 404 (A has no favourite with that id).
- Seen 2026-11-26 (Claude, throwaway users): **200** with B's `user_id` and `product_id`.
- Not affected: A's own list (`GET /favorites`) shows only A's favourites, and A's `DELETE` on
  B's favourite leaves it in place (see B13 for the status code).

### A9. API security headers

1. Show the response headers of any API call:
   `curl -s -D - -o /dev/null https://api.practicesoftwaretesting.com/products`

- Expected: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, and a `Server`
  header without a version number.
- Seen 2026-11-26: none of the first two; `Server: Apache/2.4.52 (Ubuntu)`.
- Also seen: the web app (`https://practicesoftwaretesting.com/`) sends no
  `Content-Security-Policy`, `X-Frame-Options` or `X-Content-Type-Options` either (served by
  Cloudflare). Recorded only; the plan does not automate it.

### A10. Catalog writes without a token

Safe to run: the requests use an empty body or an id that does not exist, so nothing is created
or changed. **Never** send a valid body without a token.

1. `curl -s -w " [%{http_code}]\n" -X POST https://api.practicesoftwaretesting.com/brands -H "Content-Type: application/json" -d '{}'`
2. `curl -s -w " [%{http_code}]\n" -X PUT https://api.practicesoftwaretesting.com/products/01NOTEXISTING000000000000000 -H "Content-Type: application/json" -d '{}'`
3. For comparison: `curl -s -w " [%{http_code}]\n" -X DELETE https://api.practicesoftwaretesting.com/products/01NOTEXISTING000000000000000`

- Expected: 401 for all three: writes to the shared catalog need a staff login.
- Seen 2026-11-26: step 1 **422** (name and slug required), step 2 **404**, step 3 401. The first
  two got past authentication and reached validation or the lookup. The same holds for
  `POST /categories`, `POST /products` and `PATCH /products/<id>`.
- Context: the OpenAPI document lists no security requirement for these writes (it does for
  `DELETE`), so this may be deliberate on a practice site. Judge whether it is a defect, a
  documented design choice, or both.

### A11. The cart accepts more rental hours than the product page

1. Open `https://practicesoftwaretesting.com/rentals` in a fresh tab and click **Excavator**.
2. The **Duration** slider goes from 1 to 10 hours. Drag it to 3 and press **Add to cart**.
3. Open the cart (header link). The line reads "Item for rent, price per hour", quantity 3.
4. Type `25` in the quantity box and click outside it.

- Expected (assumption A1 in `plans/rentals.md`): the cart refuses more than 10 hours, the
  slider's maximum.
- Seen by the planner 2026-12-19: toast "Product quantity updated.", quantity 25, line and cart
  total **$3,412.50** (25 x $136.50).
- Note what the cart allows above 10 (section C says the quantity box caps at 99).

### A12. A rental card takes keyboard focus but Enter does nothing

1. Open `https://practicesoftwaretesting.com/rentals`, click once on empty space next to the
   "Rentals" heading.
2. Press **Tab** until the first rental card shows a focus outline.
3. Press **Enter**, then **Space**.

- Expected: the focused card opens its product page, as a mouse click does.
- Seen by the planner 2026-12-19: the card is focused (outline drawn) but neither key does
  anything; the address stays `/rentals`.

### A13. Sign-out leaves the access token valid

Needs a terminal: Git Bash runs step 5 as written; in PowerShell use `curl.exe` and `-o NUL`
instead of `-o /dev/null` (plain `curl` there is `Invoke-WebRequest`) and a **throwaway account**. The token
expires 5 minutes after **sign-in** (step 1), not after sign-out, so do steps 1 to 5 without a
break; a 401 later on only means the token ran out.

1. Register a throwaway account (Sign in → Register your account) and sign in with it.
2. DevTools → **Application** → Local Storage → `https://practicesoftwaretesting.com`: copy the
   value of `auth-token`.
3. Switch to the **Network** tab and type `logout` in the filter box.
4. Sign out from the user menu (your name, top right). Note whether a `logout` request appears.
5. Use the copied token:
   `curl -s -o /dev/null -w "%{http_code}\n" https://api.practicesoftwaretesting.com/users/me -H "Authorization: Bearer <token>"`

- Expected (my assessment): **401**. Signing out should end the session on the server, not only
  in the browser (OWASP session management), and the API can do this: `GET /users/logout` ends a
  token (see A6).
- Seen by Claude 2026-12-19 with playwright-cli on a throwaway user: the sign-out sent **no**
  `/users/logout` request and removed `auth-token` from localStorage; the old token still got
  **200** from `GET /users/me`. As a control, a token sent to `GET /users/logout` (200) then got 401. The automated test `tests/app/functional/login-session.creates-accounts.spec.ts`
  (LOGIN-27, `test.fail()`) reproduces it on every run.
- Severity Medium: anyone who copied the token before sign-out (shared computer, a stolen token)
  keeps full account access for up to 5 minutes after the user believes they signed out.
- Result 2026-12-19, by you (browser and Git Bash): after signing out, the copied token still got
  **200** from `GET /users/me`. Reproduces. The missing `/users/logout` request was seen by
  Claude's exploration and the automated test, not checked by hand in the Network tab.
- Next: `/issue A13`.

## B. Gaps and observations (judgement calls)

| #   | Finding                                                             | Plan             | Verified |
| --- | ------------------------------------------------------------------- | ---------------- | -------- |
| B1  | The home page hides 5 of 50 products (over $100) by default         | product-search   | [ ]      |
| B2  | Search results ignore the price slider that still shows 1 to 100    | product-search   | [ ]      |
| B3  | Searches under 3 characters and empty searches do nothing, silently | product-search   | [ ]      |
| B4  | The search box empties itself after each search                     | product-search   | [ ]      |
| B5  | A search is lost on reload; the address never changes               | product-search   | [ ]      |
| B6  | The cart lives in the tab: a new tab starts empty                   | product-page     | [ ]      |
| B7  | Compare shows no feedback at all                                    | product-page     | [ ]      |
| B8  | After login you land on `/account`, not where you were              | login            | [ ]      |
| B9  | Validation errors return 422; the OpenAPI document says 400         | api-users        | [ ]      |
| B10 | Login documents only 200 (401 and 423 happen)                       | api-users        | [ ]      |
| B11 | Register form needs house number and state; the API says optional   | login, api-users | [ ]      |
| B12 | Accessibility names: "X", "ngx-slider", unnamed delete-favourite    | both             | [ ]      |
| B13 | `DELETE /favorites/<id>` answers 204 for any id                     | api-security     | [ ]      |
| B14 | Rentals page goes blank, with no message, when the API fails        | rentals RE-11    | [ ]      |
| B15 | Rental cards are not links: no "Open in new tab"                    | rentals RE-12    | [ ]      |
| B16 | Rentals page with no rentals shows only the heading, no message     | rentals RE-10    | [ ]      |

### B1 and B2. Hidden expensive products, slider mismatch

1. Open the home page. The **Price Range** slider reads 1 to 100.
2. Count the products across all pages (9 per page). Sort by "Price (High - Low)": the top
   product is under $100, but the shop has products above that (e.g. "Cordless Drill 20V"
   $125.23).
3. Search for `drill`. The results include $125.23 and $119.24 while the slider still shows
   1 to 100.

- Question: is the preset range intended, and should a search honour it?

### B3, B4, B5. Search usability

1. Type `sa` and press Search: no request in the Network tab, no message.
2. Press Search with an empty box: nothing happens; any earlier results stay.
3. Search for `drill`: the box is empty afterwards, so refining means retyping.
4. With results showing, reload (F5): the search is gone and the address is still `/`.

### B6. Cart per tab

1. Add any product to the cart in one tab (count 1).
2. Open the shop in a **new tab**: the cart link shows no count and `/checkout` has no items.
3. Back in the first tab the cart is still there. Reload there: it stays.

(The cart id is kept in the tab's session storage: DevTools → Application → Session storage →
`cart_id`.)

### B7. Compare

1. Open any product and click "Compare". Watch the page and the Network tab.

- Seen: no message, no visible change.

### B8. No return to the page you were on

1. Signed out, open `https://practicesoftwaretesting.com/account/favorites`. You are sent to
   the login page.
2. Log in with a valid account.

- Seen: you land on `/account`, not on `/account/favorites`.

### B9 and B10. Contract differences (needs the API docs)

The contract is at `https://api.practicesoftwaretesting.com/docs`.

1. B9: send an invalid registration, e.g.
   `curl -s -i -X POST https://api.practicesoftwaretesting.com/users/register -H "Content-Type: application/json" -d '{}'`.
   Seen: **422**. In the docs, the register endpoint lists 400 for invalid input.
2. B10: in the docs, `POST /users/login` lists only 200. In practice it also answers 401
   (wrong password) and 423 (locked).

### B11. Register form versus API

1. Open `/auth/register`, fill only the personal details and the account details, leave the
   address blank, and submit: the form insists on house number and state.
2. In the API docs, the address fields on `POST /users/register` are not marked required.

### B12. Accessibility names

Use Chrome DevTools → Elements → Accessibility tab, or tab through the page with a screen
reader.

1. Home page: the search reset button is named just "X"; the two price handles are named
   "ngx-slider" and "ngx-slider-max".
2. Signed in, add a product to favourites, open `/account/favorites`: the delete button has no
   name at all (icon only).

### B13. Delete favourite always answers 204

With a throwaway token ("Getting a token" above):
`curl -s -o /dev/null -w "%{http_code}\n" -X DELETE https://api.practicesoftwaretesting.com/favorites/01NOTEXISTING000000000000000 -H "Authorization: Bearer <token>"`

- Seen 2026-11-26: **204** for an id that does not exist, and 204 for another user's favourite
  (which is not deleted). The contract lists 404. A client can't tell whether anything was
  deleted.

### B14. Rentals page blank when the API fails

1. Open `https://practicesoftwaretesting.com/rentals` with DevTools on the **Network** tab.
2. Find the request to `api.practicesoftwaretesting.com/products` that loads the rentals,
   right-click it and choose **Block request URL**.
3. Reload (F5).

- Expected (my assessment): a message such as "Rentals could not be loaded", not an empty page.
- Seen by the planner 2026-12-19 (with a mocked 500): the whole content area is blank,
  including the "Rentals" heading; no message, no retry.
- A blocked request fails differently from a 500; note what you see. Undo afterwards:
  DevTools → More tools → **Network request blocking**, untick the rule.

### B15. Rental cards are not links

1. Open `https://practicesoftwaretesting.com/rentals`.
2. Right-click a rental card or its name.

- Seen by the planner 2026-12-19: no "Open link in new tab" in the menu, and middle-click does
  nothing. The cards are `div`s with a click handler, not links.
- Question: should a shopper comparing machines be able to open each in its own tab?

### B16. No rentals: no message

Needs Chrome's response override (DevTools → Network, right-click the `products` request →
**Override content**; allow the folder Chrome asks for).

1. Open `https://practicesoftwaretesting.com/rentals`, override the `products` response and
   replace the contents of its `data` array with nothing (`"data": []`). Save, reload.

- Expected (my assessment): a line such as "No rentals available", not a bare heading.
- Seen by the planner 2026-12-19 (mocked): only the "Rentals" heading; no message.
- Undo afterwards: DevTools → Sources → **Overrides**, untick "Enable Local Overrides".

## C. Seen, probably by design (no action unless you disagree)

- `PATCH /users/<own id>` with `{"role":"admin"}` answers `{"success":true}`, but the role does
  not change (a new login still has `role: user`, and `GET /users` is still 403). Safe; the
  success message for an ignored field is misleading.

- A customer cannot delete their own account: `DELETE /users/<id>` answers **403**
  `{"message":"Forbidden"}`.
- `GET /users/register` answers 401 (a wrong method on a public endpoint).
- Favourites signed out: the toast reads "Unauthorized, can not add product to your favorite
  list." (blunt, but works; nothing is saved).
- Quantity box: 0, negative and text become 1; 99999 becomes 99; 2.5 becomes 2. Sensible, but the
  limit of 99 is not documented anywhere.

## After you have checked

- Tell me which boxes you ticked and which items you reject; I update the plans and the known
  defect tests accordingly (an unconfirmed defect stays a question, not a `test.fail()`).
- Items you confirm and want to report upstream: I draft the bug report; you file it at
  [testsmith-io/practice-software-testing](https://github.com/testsmith-io/practice-software-testing/issues)
  after checking that nobody reported it yet.
