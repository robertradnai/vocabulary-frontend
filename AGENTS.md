# Agent instructions: vocabulary-frontend

Angular 21 single-page app (served by nginx in production) for the vocabulary quiz. Read the workspace rules in `../AGENTS.md` first. Working branch: `develop`. Known shortcuts: `TECHNICAL_DEBT.md`. Component contracts and dependency rules: `ARCHITECTURE.md`.

## Commands

All targets load nvm themselves (Node from `.nvmrc`, 22; Angular 21 needs Node 20.19+ or 22.12+; the Docker image uses the same version, `make build` passes it as build arg `NODE_VERSION`); `node` is not on PATH in non-interactive shells. On CI (`CI` set) they skip nvm and use the Node of `actions/setup-node`.

- `make setup`: `npm ci`.
- `make check`: ESLint 8 (`ng lint`, angular-eslint 21, typescript-eslint 7, `.eslintrc.json`), contract coverage check, dependency rules (`npm run depcheck`, dependency-cruiser, `.dependency-cruiser.js`), headless Karma unit tests (`ChromeHeadlessNoSandbox`, single run), production build. Exit code 0 = pass.
- `make run`: `ng serve` on http://localhost:4200 (Angular `development` configuration; serves `src/dev-server/config.json` as `config.json`: development Cognito pool, guest login on). `proxy.conf.json` (`src/`) sends everything under `/api/vocabulary/` to the srv at `127.0.0.1:5000` (path prefix stripped); start the srv first.
- `make build`: Docker image `$(IMAGE)` (default `vocabulary_front_end`), always the Angular `production` build. It is the same image for every environment and contains no `config.json`; each environment mounts its own (vocabulary-config: `make build IMAGE=vocabulary_front_end:local` for the local stack).
- CI (`.github/workflows/ci.yml`): job `check` runs `make check` on every push and pull request; on pushes to `develop` and `main`, after a passing check, job `publish` runs `make build` and pushes `robertradnai/vocabulary_front_end` as `sha-<short commit>` and, if the commit is still the branch head, `snapshot-<branch>` (`snapshot-develop`, `snapshot-main`). Images are published only by CI.

`.dependency-cruiser.js` mirrors the "Dependency rules" table of `ARCHITECTURE.md` 1:1 and changes only together with it. The table is an allow-list (dependency-cruiser `allowed` rules, severity error): an import of anything the table does not list for a component fails `make check`. Spec files (`*.spec.ts`) and `src/test.ts` are not checked.

Browser for the tests: `$CHROME_BIN` if set, else the first of chromium, chromium-browser, google-chrome, `/snap/bin/chromium` found by the Makefile. Snap Chromium needs `--no-sandbox` (custom launcher in `karma.conf.js`).

## Layout (`src/app/`)

- `quiz-service.service.ts` + `models.ts`: `QuizService`, the only client of the srv API (`/api/vocabulary/...`); also keeps the chosen word list in local storage.
- `auth.service.ts` (`AuthService`, OAuth/OIDC login against Cognito via angular-oauth2-oidc and guest login, exposes `user$`; `GUEST_LOGIN` token for the `guestLogin` flag of `config.json`), `auth.guard.service.ts` (`AuthGuard`), `http-interceptors/` (adds the access token or the guest token, ends the guest session on 401).
- `word-list-choice/`: `WordListChoiceComponent`, lists shared and user word lists (route `''`).
- `quiz/`: `QuizComponent`, runs a quiz round (route `quiz`); without a chosen word list it navigates to `''`.
- `about/`: legacy `AboutComponent`; no contract, no new users.
- `app-config.ts`: reads and checks `config.json` (runtime configuration: Cognito settings, `guestLogin`; key table in `ARCHITECTURE.md`) with `fetch` and provides it as `APP_CONFIG`. `startApp()` in `app.module.ts` (called by `src/main.ts`) bootstraps the app only with a valid file, otherwise it shows an error.
- `src/dev-server/config.json`: the `config.json` of `ng serve` only (not in the image; the deployed and local-stack files live in vocabulary-config).

## Conventions

- Angular style guide; components talk to the srv only through `QuizService`.
- ESLint must pass (`make check`); don't disable rules.
- Unit tests next to the code (`*.spec.ts`), dependencies mocked. A contract test is identified by its row ID in the title (`it('FE-AUTH-12: …')`, `xit` for a known deviation; `scripts/check-contract-coverage.js` counts them in every `src/**/*.spec.ts`). The existing ones are in `src/**/*.contract.spec.ts`, new ones may go into any spec file. They are protected (changes only in a contract commit, or as the workspace rule allows: every test must still check everything its row says).

## Image and TLS

nginx serves plain HTTP on port 80 by default (`docker/nginx.conf`). `/config.json` is served with `Cache-Control: no-cache` and is a real 404 when not mounted. If `nginx-selfsigned.crt` and `.key` are mounted into `/httpscertificate`, `docker/40-select-nginx-conf.sh` switches to `docker/nginx-tls.conf` (TLS on 443). The key pair is gitignored (`httpscertificate/`) and not copied into the image (`.dockerignore`); `run.sh` of `vocabulary-config/environments/dev/` and `environments/prod/` mounts it on the server.
