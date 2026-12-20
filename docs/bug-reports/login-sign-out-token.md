# [Bug][Login] Signing out does not invalidate the access token

|                          |                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| Status                   | Drafted 2026-12-19; reproduced by hand; kept as a report sample, not filed                               |
| Found by                 | Test plan [`plans/login.md`](../../plans/login.md), scenario LOGIN-27                                    |
| Automated test           | `tests/app/functional/login-session.creates-accounts.spec.ts` ("should reject the old access token ...") |
| Severity (my assessment) | Medium: a token copied before sign-out keeps full account access until it expires                        |

## Context

This report is about the public practice site, https://practicesoftwaretesting.com, which is meant
for testing practice. The steps below use a freshly registered throwaway account.

When a signed-in customer uses **Sign out**, the page removes the `auth-token` entry from the
browser's localStorage and returns to the login page. The browser sends no request to the API's
logout endpoint (`GET /users/logout`, listed in the API's OpenAPI document). The access token that
was issued at sign-in therefore stays valid on the server until it expires, 300 seconds after
sign-in. Anyone who copied the token before the customer signed out (a shared computer, a browser
extension, a leaked log) can keep calling the API as that customer.

## Steps to Reproduce

1. Open https://practicesoftwaretesting.com/auth/login. Register a throwaway account
   ("Register your account", any made-up details) and sign in with it.
2. Open the browser's developer tools. Under **Application → Local Storage →
   `https://practicesoftwaretesting.com`**, copy the value of `auth-token`.
3. Switch to the **Network** tab and type `logout` in the filter box.
4. Sign out from the user menu (the customer's name, top right). Note whether a `logout` request
   appears.
5. Within 5 minutes of the sign-in in step 1, use the copied token (Git Bash shown; in PowerShell
   use `curl.exe` and `-o NUL`):

    ```bash
    curl -s -o /dev/null -w "%{http_code}\n" https://api.practicesoftwaretesting.com/users/me \
      -H "Authorization: Bearer <token from step 2>"
    ```

Control (shows that the API can end a session): log in through the API
(`POST /users/login`), call `GET /users/logout` with the returned token, then call
`GET /users/me` with the same token. The second call answers 401.

## Expected

Signing out ends the session on the server, so the token no longer works: `GET /users/me` with it
answers **401** straight after sign-out. (My assessment: a user who signs out, especially on a
shared computer, expects nobody to be able to act as them afterwards. The API's own logout
endpoint already does this when it is called; the page does not call it.)

## Actual

The page does not send a logout request, and `GET /users/me` with the old token still answers
**200** after sign-out. Answers 401 only once the token has expired, 5 minutes after sign-in.

## Environment

- Site: https://practicesoftwaretesting.com (footer: v2.5 | Built 2026-12-14 | Angular 20.0.5)
- API: https://api.practicesoftwaretesting.com
- Browser: Chromium (Chrome for Testing 159, automated), and the reporter's own desktop browser
  with Git Bash `curl`; Windows 10
- Observed: 2026-12-19. The automated test reproduces it on every run.

## Impact

- A token copied before sign-out keeps working for the rest of its 5 minutes. Whoever holds it can
  read the account's data (`GET /users/me` was the endpoint tested).
- The window is short, which is why the severity is Medium and not higher.

## Not verified

- Which other endpoints accept the token after sign-out. Only `GET /users/me` was tested.
- Whether the request list shows no `logout` request for the reporter's own browser. The missing
  request was seen with the automated browser (playwright-cli) and by the automated test; the
  reporter confirmed the 200 by hand but did not check the Network tab for it.
- Whether this is a deliberate choice (for example, relying on the short token lifetime). No
  requirement was found in the upstream issues or documentation.
- Behaviour in browsers other than Chromium.

## Related issues

None found. Searched the open and closed issues of testsmith-io/practice-software-testing for
"logout", "log out", "sign-out", "JWT", "session invalidate" and "token expire" on 2026-12-19; the
only matches were unrelated OpenAPI documentation issues (#859, #860). The account lockout (#843)
is a different behaviour: it ends no sessions either, but that is by design.
