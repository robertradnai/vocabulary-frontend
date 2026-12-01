/*
 * Dependency rules of the front end (dependency-cruiser), run by `make check`.
 *
 * This file mirrors the "Dependency rules" table of ARCHITECTURE.md 1:1 and
 * changes only together with that table. The table is an allow-list: every
 * dependency of application code must match one of the `allowed` rules below
 * (one per component row); anything else is an error. Component rows with
 * nothing allowed (environments) have no rule, so any import from them fails.
 * legacy is listed in no row's "Allowed internal", so nothing may use it.
 *
 * Not covered, as the table says: spec files (*.spec.ts, including
 * *.contract.spec.ts). Also excluded: src/test.ts, the Karma bootstrap that
 * loads the specs (test infrastructure, imports zone.js/testing).
 *
 * Components -> files:
 *   api-client        src/app/quiz-service.service.ts, src/app/models.ts
 *   auth              src/app/auth.service.ts, src/app/auth.guard.service.ts,
 *                     src/app/http-interceptors/
 *   shell             src/app/app.component.*, src/app/app-routing.module.ts,
 *                     src/app/app.module.ts, src/main.ts, src/polyfills.ts,
 *                     src/version.ts
 *   word-list-choice  src/app/word-list-choice/
 *   quiz              src/app/quiz/
 *   legacy            src/app/feedback/, src/app/about/
 *   environments      src/environments/*.ts
 *   (src/user.ts is unused, belongs to no component and has no imports.)
 *
 * Technical notes, no allowances beyond the table are needed:
 * - Imports of other packages' internals resolve to node_modules/<pkg>/...;
 *   a package is allowed by its path prefix (e.g. '@angular/core' is
 *   node_modules/@angular/core/). Prefixes end in '/' so that e.g.
 *   '@angular/common/http' does not also allow '@angular/common'.
 * - tsPreCompilationDeps is on, so type-only imports count like any other.
 * - A component's own files may import each other (intra-component imports
 *   are not listed in the table, they are implied by "a component").
 */
const pkg = (name) => '^node_modules/' + name + '/';

// File sets of the components.
const API_CLIENT = '^src/app/(quiz-service\\.service|models)\\.ts$';
const AUTH = '^src/app/(auth\\.service|auth\\.guard\\.service)\\.ts$|^src/app/http-interceptors/';
const SHELL =
  '^src/app/(app\\.component\\.[^/]*|app-routing\\.module\\.ts|app\\.module\\.ts)$|^src/(main|polyfills|version)\\.ts$';
const WORD_LIST_CHOICE = '^src/app/word-list-choice/';
const QUIZ = '^src/app/quiz/';
const LEGACY = '^src/app/(feedback|about)/';
const ENVIRONMENTS = '^src/environments/[^/]*\\.ts$';

// Packages.
const CORE = pkg('@angular/core');
const ROUTER = pkg('@angular/router');
const FORMS = pkg('@angular/forms');
// '@angular/common/http' resolves to node_modules/@angular/common/fesm2015/http.mjs
// (through the package's "exports"); '@angular/common' itself to fesm2015/common.mjs.
const HTTP = '^node_modules/@angular/common/fesm2015/http\\.mjs$';
const RXJS = pkg('rxjs');
const OAUTH = pkg('angular-oauth2-oidc');

// Joins path regexes into one alternative.
const any = (...paths) => paths.join('|');

// `comment` names the component row (allowed rules have no `name` in this version).
const allow = (name, from, internal, external) => ({
  comment: name,
  from: { path: from },
  to: { path: any(from, ...internal, ...external) },
});

module.exports = {
  allowedSeverity: 'error',
  allowed: [
    allow('api-client', API_CLIENT, [], [CORE, HTTP, RXJS]),

    // auth: '@angular/common/http' for the interceptors only (registration and the guest-token interceptor).
    {
      comment: 'auth',
      from: { path: AUTH },
      to: { path: any(AUTH, ENVIRONMENTS, API_CLIENT, CORE, ROUTER, OAUTH, RXJS) },
    },
    {
      comment: 'auth-http-interceptors',
      from: { path: '^src/app/http-interceptors/' },
      to: { path: HTTP },
    },

    // shell: '@angular/common/http' in app.module.ts only.
    {
      comment: 'shell',
      from: { path: SHELL },
      to: {
        path: any(
          SHELL,
          AUTH,
          WORD_LIST_CHOICE,
          QUIZ,
          ENVIRONMENTS,
          CORE,
          ROUTER,
          FORMS,
          pkg('@angular/platform-browser'),
          pkg('@angular/platform-browser-dynamic'),
          OAUTH,
          pkg('zone.js')
        ),
      },
    },
    {
      comment: 'shell-app-module-http',
      from: { path: '^src/app/app\\.module\\.ts$' },
      to: { path: HTTP },
    },

    allow('word-list-choice', WORD_LIST_CHOICE, [API_CLIENT, AUTH], [CORE, ROUTER]),
    allow('quiz', QUIZ, [API_CLIENT], [CORE, ROUTER]),
    allow('legacy', LEGACY, [API_CLIENT], [CORE, FORMS]),
    // environments: nothing allowed, hence no rule.
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$|^src/test\\.ts$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    moduleSystems: ['es6', 'cjs'],
    // Angular 13 packages only define "exports" (ES module files); without
    // these conditions the imports of @angular/* do not resolve and every one
    // of them would count as unlisted.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
