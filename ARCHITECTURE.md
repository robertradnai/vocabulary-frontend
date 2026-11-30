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
  **AWS Cognito** for login (OAuth implicit flow with `angular-oauth2-oidc`).
- Used by: the learner's browser. In production it is served by nginx from
  the Docker image (vocabulary-config deploys it).
- Build configurations: default (`environment.ts`, local Cognito pool),
  `production` and `development` (`environment.prod.ts`,
  `environment.develop.ts`), each with its Cognito issuer, client id and
  redirect URI.

## Components

| Component | Files | Responsibility |
|---|---|---|
| api-client | `src/app/quiz-service.service.ts`, `src/app/models.ts` | The only code that talks to the server; remembers the chosen word list |
| auth | `src/app/auth.service.ts`, `src/app/auth.guard.service.ts`, `src/app/http-interceptors/` | Login and logout with Cognito, the current user, attaching the token to server calls, guarding the quiz page |
| shell | `src/app/app.component.*`, `src/app/app-routing.module.ts`, `src/app/app.module.ts` | Page frame with login/logout, routes |
| word-list-choice | `src/app/word-list-choice/` | Start page: shows the user's and the shared word lists; choosing one opens the quiz |
| quiz | `src/app/quiz/` | One quiz round after another for the chosen list |
| legacy | `src/app/feedback/`, `src/app/about/` | Not routed; no contract |

Dependency rules (allow-list: a component may use only what its row lists;
anything not listed is forbidden; test files `*.spec.ts` are not covered):

| Component | Allowed internal | Allowed external |
|---|---|---|
| api-client | — | `@angular/core`, `@angular/common/http`, `rxjs` |
| auth | environments | `@angular/core`, `@angular/router`, `@angular/common/http` (interceptor registration only), `angular-oauth2-oidc`, `rxjs` |
| shell | auth, word-list-choice, quiz, environments | `@angular/core`, `@angular/router`, `@angular/forms`, `@angular/platform-browser`, `@angular/platform-browser-dynamic`, `@angular/common/http` (module registration in `app.module.ts` only), `angular-oauth2-oidc`, `zone.js` |
| word-list-choice | api-client, auth | `@angular/core`, `@angular/router` |
| quiz | api-client | `@angular/core`, `@angular/router` |
| legacy | api-client | `@angular/core`, `@angular/forms` |
| environments | — | — |

Browser APIs such as `localStorage` aren't imports and aren't listed; only
api-client uses `localStorage`. Shell also covers `src/main.ts`,
`src/polyfills.ts` and the generated `src/version.ts`; environments are
`src/environments/*.ts`. No row lists legacy, so nothing may use it.

## Interfaces

**Routes**: `''` → word-list-choice; `quiz` → quiz, only with a valid login
(otherwise back to `''`).

**Server calls** (all through api-client, all paths under `/api/vocabulary`):

| Method | Path | Sent |
|---|---|---|
| GET | `/shared-lists` | — |
| GET | `/user-lists` | — |
| POST | `/clone-word-list` | query `availableWordListId`, no body |
| GET | `/pick-question` | query `userWordListId`, `wordPickStrategy=dummy` |
| POST | `/answer-question` | query `userWordListId`, body `{"answers": {"<rowKey>": true/false}}` |
| POST | `/feedback-or-subscribe`, `/auth/register-guest` | legacy only |

Every call to a URL starting with `/api` carries the Cognito access token as
`Authorization: Bearer <token>` once the user is logged in.

**Browser storage**: `localStorage["chosenWordList"]` holds the chosen user
word list as JSON (the server's user-list shape); it survives a reload of the
quiz page. `localStorage["guestJwt"]` is a guest-login leftover (removed in
Step 8).

## api-client

| ID | Given | When | Then |
|---|---|---|---|
| FE-API-1 | — | the shared lists are requested | one `GET /api/vocabulary/shared-lists` |
| FE-API-2 | — | the user's lists are requested | one `GET /api/vocabulary/user-lists` |
| FE-API-3 | — | shared list 5 is cloned | one `POST /api/vocabulary/clone-word-list?availableWordListId=5` with an empty body |
| FE-API-4 | — | a quiz round for user list 7 is requested | one `GET /api/vocabulary/pick-question?userWordListId=7&wordPickStrategy=dummy` |
| FE-API-5 | — | answers `{0: true, 3: false}` for user list 7 are sent | one `POST /api/vocabulary/answer-question?userWordListId=7` with body `{"answers": {"0": true, "3": false}}` |
| FE-API-6 | nothing stored | the chosen list is read | `null` |
| FE-API-7 | a list was stored as chosen | the chosen list is read | an equal object, read from `localStorage["chosenWordList"]` |

## auth

| ID | Given | When | Then |
|---|---|---|---|
| FE-AUTH-1 | Cognito login returns identity claims with `cognito:username` = `alice` | the auth service starts | the current user becomes `{username: "alice"}` |
| FE-AUTH-2 | no identity claims (not logged in) | the auth service starts | the current user stays `null` |
| FE-AUTH-3 | the user is logged in with access token `t1` | any request to a URL starting with `/api` | it carries `Authorization: Bearer t1` |
| FE-AUTH-4 | a valid ID token | the quiz route is opened | it opens |
| FE-AUTH-5 | no valid ID token | the quiz route is opened | it doesn't open; the app navigates to `''` |

## shell

| ID | Given | When | Then |
|---|---|---|---|
| FE-APP-1 | no user | the page is shown | a "Login" button; clicking it starts the Cognito login |
| FE-APP-2 | user `alice` | the page is shown | "Hello, alice!" and a "Logout" button; clicking it logs out |

## word-list-choice

| ID | Given | When | Then |
|---|---|---|---|
| FE-WL-1 | no user | the start page is shown | the text "Log in to see the word lists…" and no server call |
| FE-WL-2 | user alice; one own list (Finnish/English, "Basics", progress 0.0667) and one shared list (German/Hungarian, "Alapok") | the start page is shown | under "My word lists": `[6.7%] Finnish (for English speakers) / Basics`; under "Available word lists": `German (for Hungarian speakers) / Alapok` |
| FE-WL-3 | as FE-WL-2 | the shared list is clicked | it is cloned; the returned user list is stored as chosen; the app navigates to `/quiz` |
| FE-WL-4 | as FE-WL-2, cloning fails | the shared list is clicked | no navigation |
| FE-WL-5 | as FE-WL-2 | the own list is clicked | it is stored as chosen; the app navigates to `/quiz` without a server call |

## quiz

The quiz page shows an intro, then the entries of a round one by one (a
flashcard, or a question with clickable options), then a summary; the
"Next" button moves on.

| ID | Given | When | Then |
|---|---|---|---|
| FE-QUIZ-1 | no chosen list | the quiz page opens | the app navigates to `''` |
| FE-QUIZ-2 | chosen user list 7 | the quiz page opens | a quiz round for list 7 is requested; the intro is shown |
| FE-QUIZ-3 | a round whose first entry is a flashcard | "Next" is clicked | the flashcard's `lang1Header`, `lang1`, `lang2Header`, `lang2`, `remarksHeader`, `remarks` are shown |
| FE-QUIZ-4 | a question with row key 3 is shown | its correct option is clicked | "Good answer!"; row 3 is recorded as correct; further clicks on options are ignored |
| FE-QUIZ-5 | a question with row key 3 is shown | a wrong option is clicked | "Incorrect answer!"; row 3 is recorded as wrong |
| FE-QUIZ-6 | the last entry of a round with 2 questions, 1 answered correctly | "Next" is clicked | the summary "You answered 1 out of the 2 questions correctly."; the answers are sent; the returned progress 0.0667 is shown as `6.7%`; a new round is requested |
| FE-QUIZ-7 | chosen list 7 | requesting the round fails | the app navigates to `''` |
| FE-QUIZ-8 | the quiz page | "Back to list choice" is clicked | the app navigates to `''` |

## Known deviations

None.

## Legacy

- `FeedbackComponent`, `AboutComponent`: not routed, no contract; no
  component may start using them.
- Guest login leftovers in api-client and word-list-choice
  (`postRegisterGuest`, `getStoredGuestJwt`, `setStoredGuestJwt`,
  `ensureRegistration`, `localStorage["guestJwt"]`): removed in Step 8.

## Decisions

- Texts quoted in acceptance rows are part of the contract; changing them is
  a (small) contract change (Q41).
- `wordPickStrategy` is always sent as `dummy`; the server ignores it (Q37,
  Q39).
- Dependency rules are allow-lists ("Allowed internal", "Allowed external"):
  anything not listed is forbidden (Q45, approved 2026-11-30).
