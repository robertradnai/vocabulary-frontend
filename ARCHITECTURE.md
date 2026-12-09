# Architecture: vocabulary-frontend

Status: as-is architecture, approved by the user on 2026-11-30 (Step 5).

## Context

The front end is the Angular single-page app the learner uses: log in, see
the shared and own word lists, pick one, and go through quiz rounds of
flashcards and multiple-choice questions.

- Uses: **vocabulary-srv** through `/api/vocabulary/<server path>` (the dev
  server's `src/proxy.conf.json` and nginx in the image strip the prefix and
  forward to the server). Endpoints and payloads: `vocabulary-srv/ARCHITECTURE.md`,
  "Interfaces to other repos".
  **AWS Cognito** for login (OAuth authorization code flow with PKCE and
  refresh tokens, no client secret, with `angular-oauth2-oidc`).
  Where `config.json` says `guestLogin: true` (`ng serve`, local stack)
  also a guest login through the server (`/auth/register-guest`); the
  deployed configurations don't offer it (Q78).
- Used by: the learner's browser. In production it is served by nginx from
  the Docker image (vocabulary-config deploys it).
- One image for all environments: nothing environment-specific is built
  in. The app reads its runtime configuration (`config.json`, see
  "Interfaces") once per page load, before it starts; each environment
  provides its own file (Q110–Q118). Components read the `guestLogin` flag
  through an Angular injection token, so tests can set it.

## Components

| Component | Files | Responsibility |
|---|---|---|
| api-client | `src/app/quiz-service.service.ts`, `src/app/models.ts` | The only code that talks to the server; remembers the chosen word list |
| auth | `src/app/auth.service.ts`, `src/app/auth.guard.service.ts`, `src/app/http-interceptors/` | Login and logout with Cognito, guest login, the current user, attaching the token to server calls, guarding the quiz page |
| shell | `src/app/app.component.*`, `src/app/app-routing.module.ts`, `src/app/app.module.ts` | Page frame with login/logout, routes |
| config | `src/app/app-config.ts` | Read and check `config.json`; hand its values to auth and shell |
| word-list-choice | `src/app/word-list-choice/` | Start page: shows the user's and the shared word lists; choosing one opens the quiz |
| quiz | `src/app/quiz/` | One quiz round after another for the chosen list |
| legacy | `src/app/about/` | Not routed; no contract |

Dependency rules (allow-list: a component may use only what its row lists;
anything not listed is forbidden; test files `*.spec.ts` are not covered):

| Component | Allowed internal | Allowed external |
|---|---|---|
| api-client | — | `@angular/core`, `@angular/common/http`, `rxjs` |
| auth | config, api-client | `@angular/core`, `@angular/router`, `@angular/common/http` (interceptors: registration and its own interceptor for the guest token and 401 handling), `angular-oauth2-oidc`, `rxjs` |
| shell | auth, word-list-choice, quiz, config | `@angular/core`, `@angular/router`, `@angular/platform-browser`, `@angular/platform-browser-dynamic`, `@angular/common/http` (module registration in `app.module.ts` only), `angular-oauth2-oidc`, `zone.js` |
| word-list-choice | api-client, auth | `@angular/core`, `@angular/router` |
| quiz | api-client | `@angular/core`, `@angular/router` |
| legacy | — | `@angular/core` |
| config | — | `@angular/core` |

Browser APIs such as `localStorage` aren't imports and aren't listed; only
api-client (`chosenWordList`) and auth (`guestToken`) use `localStorage`.
Shell also covers `src/main.ts`,
`src/polyfills.ts` and the generated `src/version.ts`; `src/main.ts`
starts the app only after config has read a valid `config.json`, and
otherwise shows the error of FE-CFG-3. config reads the file with the
browser's `fetch`, before the app and its HTTP interceptors exist. No row
lists legacy, so nothing may use it.

## Interfaces

**Routes**: `''` → word-list-choice; `quiz` → quiz, only with a valid login:
a valid Cognito ID token or a stored guest token (otherwise back to `''`).

**Server calls** (all through api-client, all paths under `/api/vocabulary`):

| Method | Path | Sent |
|---|---|---|
| GET | `/shared-lists` | — |
| GET | `/user-lists` | — |
| POST | `/user-lists` | body `{"sharedListId": <id>}` (clone) |
| GET | `/user-lists/<id>/quiz` | — |
| POST | `/user-lists/<id>/answers` | body `{"answers": {"<rowKey>": true/false}}` |
| POST | `/auth/register-guest` | no body (called by auth for a guest login) |

Every call to a URL starting with `/api` carries `Authorization: Bearer
<token>`: the Cognito access token when logged in with Cognito, otherwise the
stored guest token, if any. No call carries `Guest-Authentication-Token`.

**Browser storage**: `localStorage["chosenWordList"]` holds the chosen user
word list as JSON (the server's user-list shape); it survives a reload of the
quiz page. `localStorage["guestToken"]` holds the guest token; it is removed
when a guest request gets 401, when the guest logs out, and when a Cognito
login completes.

**Runtime configuration** (`config.json`, next to `index.html`, i.e.
relative to the base href; provided per environment by vocabulary-config,
for `ng serve` by this repository; the image contains none, Q110, Q116):

| Key | Type | Required | Meaning |
|---|---|---|---|
| `oauthIssuer` | non-empty string | yes | Cognito issuer URL (user pool) |
| `oauthClientId` | non-empty string | yes | Cognito app client id |
| `guestLogin` | boolean | yes | whether the guest-login button is offered |
| `oauthRedirectUri` | string | no | where Cognito returns after login; default: the page's origin (`window.location.origin`, e.g. `http://localhost:4200`) |
| `oauthShowDebugInformation` | boolean | no | debug output of the login library; default `false` |

Other keys are ignored. A file that is missing, isn't JSON, lacks a
required key or has a key of the wrong type is invalid (FE-CFG-3).

## api-client

| ID | Given | When | Then |
|---|---|---|---|
| FE-API-1 | — | the shared lists are requested | one `GET /api/vocabulary/shared-lists` |
| FE-API-2 | — | the user's lists are requested | one `GET /api/vocabulary/user-lists` |
| FE-API-3 | — | shared list 5 is cloned | one `POST /api/vocabulary/user-lists` with body `{"sharedListId": 5}`; the returned user list is handed back, whether the server answers 201 or 200 |
| FE-API-4 | — | a quiz round for user list 7 is requested | one `GET /api/vocabulary/user-lists/7/quiz` |
| FE-API-5 | — | answers `{0: true, 3: false}` for user list 7 are sent | one `POST /api/vocabulary/user-lists/7/answers` with body `{"answers": {"0": true, "3": false}}` |
| FE-API-6 | nothing stored | the chosen list is read | `null` |
| FE-API-7 | a list was stored as chosen | the chosen list is read | an equal object, read from `localStorage["chosenWordList"]` |
| FE-API-8 | — | a guest login is requested | one `POST /api/vocabulary/auth/register-guest` with an empty body; the returned `token` is handed back |

## auth

| ID | Given | When | Then |
|---|---|---|---|
| FE-AUTH-1 | Cognito login returns identity claims with `cognito:username` = `alice` | the auth service starts | the current user becomes `{username: "alice"}` |
| FE-AUTH-2 | no identity claims (not logged in) | the auth service starts | the current user stays `null` |
| FE-AUTH-3 | the user is logged in with access token `t1` | any request to a URL starting with `/api` | it carries `Authorization: Bearer t1` |
| FE-AUTH-4 | a valid ID token, or a stored guest token | the quiz route is opened | it opens |
| FE-AUTH-5 | neither a valid ID token nor a stored guest token | the quiz route is opened | it doesn't open; the app navigates to `''` |
| FE-AUTH-6 | no user | a guest login is started | the server returns token `g1`; `localStorage["guestToken"]` = `g1`; the current user is `{username: "guest", isGuest: true}` |
| FE-AUTH-7 | stored guest token `g1`, no Cognito login, and loading the Cognito discovery document fails | the auth service starts (e.g. after a reload) | the current user is `{username: "guest", isGuest: true}` |
| FE-AUTH-8 | stored guest token `g1`, no Cognito login | any request to a URL starting with `/api` | it carries `Authorization: Bearer g1` |
| FE-AUTH-9 | stored guest token `g1` | a request carrying it gets 401 | the token is removed; the current user becomes `null`; the app navigates to `''` |
| FE-AUTH-10 | stored guest token `g1` | a Cognito login completes with `cognito:username` = `alice` | the token is removed; the current user is `{username: "alice"}`; requests carry the Cognito access token |
| FE-AUTH-11 | the current user is `{username: "guest", isGuest: true}` | logout | the token is removed; the current user becomes `null` |
| FE-AUTH-12 | — | the auth service configures the login library | the configuration passed to it has `responseType: 'code'`, no client secret and `useSilentRefresh` not set (so the library refreshes with the refresh token, using PKCE), and `setupAutomaticSilentRefresh()` is called |
| FE-AUTH-13 | the user `alice` is logged in with Cognito | the login library emits a `token_refresh_error` event | the Cognito tokens are dropped (the library's logout without redirect); the current user becomes `null` |

## config

| ID | Given | When | Then |
|---|---|---|---|
| FE-CFG-1 | `config.json` = `{"oauthIssuer": "https://issuer.example", "oauthClientId": "c1", "oauthRedirectUri": "https://host.example/vocabulary/", "guestLogin": false}` | the app starts | the login library is configured with issuer `https://issuer.example`, client id `c1` and redirect URI `https://host.example/vocabulary/`; the page shows the login button and no guest-login button |
| FE-CFG-2 | `config.json` = `{"oauthIssuer": "https://issuer.example", "oauthClientId": "c1", "guestLogin": true}` | the app starts | the login library's redirect URI is `window.location.origin`; the page shows the guest-login button |
| FE-CFG-3 | `config.json` missing (404), not JSON, without `oauthIssuer`, `oauthClientId` or `guestLogin`, or with a key of the wrong type (e.g. `"guestLogin": "false"`) | the app starts | an element with role `alert` is shown; no login button and no guest-login button; no request to the server (`/api/…`) and none to Cognito (not even the discovery document) (Q110) |

## shell

| ID | Given | When | Then |
|---|---|---|---|
| FE-APP-1 | no user | the page is shown | a login button; clicking it starts the Cognito login. With the `guestLogin` flag on also a guest-login button, which starts a guest login; with the flag off no guest-login button |
| FE-APP-2 | user `alice` (Cognito) | the page is shown | a greeting with the name `alice` and a logout button, which logs out; no guest-login button |
| FE-APP-3 | the current user is `{username: "guest", isGuest: true}` | the page is shown | a greeting for a guest that doesn't show the guest's id, a logout button that ends the guest session, and the login button for Cognito; no guest-login button |


## word-list-choice

| ID | Given | When | Then |
|---|---|---|---|
| FE-WL-1 | no user | the start page is shown | a hint to log in, no word lists and no server call |
| FE-WL-2 | user alice (or a guest); one own list (Finnish/English, "Basics", progress 0.0667) and one shared list (German/Hungarian, "Alapok") | the start page is shown | the own-lists section shows the own list with its languages, its name `Basics` and the progress `6.7%`; the available-lists section shows the shared list with its languages and its name `Alapok` |
| FE-WL-3 | as FE-WL-2 | the shared list is clicked | it is cloned; the returned user list is stored as chosen; the app navigates to `/quiz` |
| FE-WL-4 | as FE-WL-2, cloning fails | the shared list is clicked | no navigation |
| FE-WL-5 | as FE-WL-2 | the own list is clicked | it is stored as chosen; the app navigates to `/quiz` without a server call |

## quiz

The quiz page shows an intro, then the entries of a round one by one (a
flashcard, or a question with clickable options), then a summary; the
next button moves on.

| ID | Given | When | Then |
|---|---|---|---|
| FE-QUIZ-1 | no chosen list | the quiz page opens | the app navigates to `''` |
| FE-QUIZ-2 | chosen user list 7 | the quiz page opens | a quiz round for list 7 is requested; the intro is shown |
| FE-QUIZ-3 | a round whose first entry is a flashcard | the next button is clicked | the flashcard's `lang1Header`, `lang1`, `lang2Header`, `lang2`, `remarksHeader`, `remarks` are shown |
| FE-QUIZ-4 | a question with row key 3 is shown | its correct option is clicked | feedback that the answer is correct; row 3 is recorded as correct; further clicks on options are ignored |
| FE-QUIZ-5 | a question with row key 3 is shown | a wrong option is clicked | feedback that the answer is wrong; row 3 is recorded as wrong |
| FE-QUIZ-6 | the last entry of a round with 2 questions, 1 answered correctly | the next button is clicked | a summary showing 1 correct out of 2; the answers are sent; the returned progress 0.0667 is shown as `6.7%`; a new round is requested |
| FE-QUIZ-7 | chosen list 7 | requesting the round fails | the app navigates to `''` |
| FE-QUIZ-8 | the quiz page | the back-to-list-choice button is clicked | the app navigates to `''` |

## Known deviations

None.

## Legacy

- `AboutComponent`: not routed, no contract; no component may start using
  it. `FeedbackComponent` and its server call were removed (Q96).

## Decisions

- No texts are part of the contract: rows name elements by role and check
  data (names, progress); agents keep or choose texts, and a text change the
  user asks for is an internal change (Q74, replaces Q41).
- A guest is a logged-in user. The guest-login button exists only where
  `config.json` says `guestLogin: true` (`ng serve`, local stack), never
  in the deployed configurations (`vocabulary-config/environments/dev/`
  and `prod/`, `web-config.json`); the guest token is kept in
  `localStorage` by auth; a Cognito login replaces it (Q59, Q61, Q62, Q78,
  approved 2026-11-30; Q112, 2026-12-07; Q150, 2026-12-09).
- The server's paths are resource-style (`/user-lists/<id>/quiz`, …; Q88–Q90,
  approved 2026-12-05); the front end no longer sends `wordPickStrategy`.
- Dependency rules are allow-lists ("Allowed internal", "Allowed external"):
  anything not listed is forbidden (Q45, approved 2026-11-30).
- Login uses the authorization code flow with PKCE instead of the implicit
  flow; it uses new Cognito app clients without a client secret, because
  an existing client's secret can't be removed (Q52 revised, 2026-12-04).
- No local Cognito user pool: local tests use guest login; `ng serve`
  logs in against the development pool, whose app client also
  accepts `http://localhost:4200` as redirect (Q84, 2026-12-04).
- One image for all environments: the Cognito settings and `guestLogin`
  come from `config.json` at runtime, not from build configurations; a
  missing or invalid file stops the app with an error instead of falling
  back to defaults (Q110–Q118, approved 2026-12-07).
