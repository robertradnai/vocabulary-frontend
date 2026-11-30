/*
 * Dependency rules of the front end (dependency-cruiser), run by `make check`.
 *
 * This file mirrors the "Dependency rules" table of ARCHITECTURE.md (the
 * "must not use" column) and changes only together with that table.
 * Only application code is checked: spec files (*.spec.ts, including
 * *.contract.spec.ts) are excluded because tests import neighbours' mocks.
 *
 * Components -> files:
 *   api-client        quiz-service.service.ts, models.ts
 *   auth              auth.service.ts, auth.guard.service.ts, http-interceptors/
 *   shell             app.component.*, app-routing.module.ts, app.module.ts
 *   word-list-choice  word-list-choice/
 *   quiz              quiz/
 *   legacy            feedback/, about/
 *
 * "HttpClient directly" = importing '@angular/common/http'. dependency-cruiser
 * sees imports per module, not per imported name, so the shell rule covers
 * app.component.ts and app-routing.module.ts; app.module.ts is exempt because
 * it registers HttpClientModule (wiring). See TECHNICAL_DEBT.md.
 */
const SRC = '^src/app/';
const API_CLIENT = SRC + '(quiz-service\\.service|models)\\.ts$';
const AUTH = SRC + '(auth\\.service|auth\\.guard\\.service)\\.ts$|' + SRC + 'http-interceptors/';
const SHELL = SRC + '(app\\.component\\.[^/]*|app-routing\\.module\\.ts|app\\.module\\.ts)$';
const WORD_LIST_CHOICE = SRC + 'word-list-choice/';
const QUIZ = SRC + 'quiz/';
const LEGACY = SRC + '(feedback|about)/';
const HTTP = '^node_modules/@angular/common/http([./]|$)';

const forbid = (name, from, to, comment) => ({
  name,
  comment,
  severity: 'error',
  from: { path: from },
  to: { path: to },
});

module.exports = {
  forbidden: [
    forbid('api-client-not-to-auth', API_CLIENT, AUTH, 'api-client must not use auth'),
    forbid('api-client-not-to-shell', API_CLIENT, SHELL, 'api-client must not use shell'),
    forbid('api-client-not-to-word-list-choice', API_CLIENT, WORD_LIST_CHOICE, 'api-client must not use word-list-choice'),
    forbid('api-client-not-to-quiz', API_CLIENT, QUIZ, 'api-client must not use quiz'),

    forbid('auth-not-to-api-client', AUTH, API_CLIENT, 'auth must not use api-client'),
    forbid('auth-not-to-word-list-choice', AUTH, WORD_LIST_CHOICE, 'auth must not use word-list-choice'),
    forbid('auth-not-to-quiz', AUTH, QUIZ, 'auth must not use quiz'),

    // app.module.ts is exempt: it registers HttpClientModule (wiring).
    forbid(
      'shell-not-to-http-client',
      SRC + '(app\\.component\\.[^/]*|app-routing\\.module\\.ts)$',
      HTTP,
      'shell must not use HttpClient directly (app.module.ts may register HttpClientModule)'
    ),

    forbid('word-list-choice-not-to-http-client', WORD_LIST_CHOICE, HTTP, 'word-list-choice must not use HttpClient directly'),
    forbid('word-list-choice-not-to-quiz', WORD_LIST_CHOICE, QUIZ, 'word-list-choice must not use quiz'),

    forbid('quiz-not-to-http-client', QUIZ, HTTP, 'quiz must not use HttpClient directly'),
    forbid('quiz-not-to-auth', QUIZ, AUTH, 'quiz must not use auth'),
    forbid('quiz-not-to-word-list-choice', QUIZ, WORD_LIST_CHOICE, 'quiz must not use word-list-choice'),

    {
      name: 'all-not-to-legacy',
      comment: 'Nothing outside legacy may use feedback/ or about/.',
      severity: 'error',
      from: { path: '^src/', pathNot: [LEGACY] },
      to: { path: LEGACY },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    moduleSystems: ['es6', 'cjs'],
  },
};
