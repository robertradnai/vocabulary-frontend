# Technical debt

- **Peer dependency conflict** (`.npmrc`, `package.json`): `angular-oauth2-oidc` 12 expects Angular 12 but the app is on Angular 10.1, so npm 7+ stops with ERESOLVE. `.npmrc` sets `legacy-peer-deps=true`; `package-lock.json` is lockfile v2 (npm 8). Fix: upgrade Angular or downgrade the library.
- **Old toolchain**: Angular 10, TypeScript 4.0, Karma 5, protractor, tslint (deprecated) on Node 16 (end of life). `npm audit` reports many vulnerabilities.
- **Guest login leftovers**: `postRegisterGuest`, `setStoredGuestJwt`, `getStoredGuestJwt`, `ensureRegistration` in `QuizService`/`WordListChoiceComponent`; the quiz error handler still calls `setStoredGuestJwt(null)`. To be removed with the auth step.
- **QuizComponent template** (`quiz.component.html`) dereferences `chosenWordList` without a null check; it only works because the component navigates away. The unit test for "no list chosen" therefore calls `fetchQuizesFromServer()` instead of `detectChanges()`.
- **Legacy FeedbackComponent**: `onSubmit` is declared with a `FormGroup` parameter although the template passes `formGroup.value` (the value object), hence the `form: any` workaround; the component is not routed and its endpoint no longer exists. Kept as is.
- **Image version**: inside the Docker image `npm run build` regenerates `src/version.ts` without `FRONT_END_VERSION`, so the image always shows 0.1.0-SNAPSHOT even with `make build FRONT_END_VERSION=x`. To be fixed with the image-tag work in Step 9.
- **Lint fixes were mechanical** (`ng lint --fix`, return types, `===`, `console.debug` changed to `console.log`) across all files; `console.log` calls are everywhere, including full response bodies.
- **`make build` unverified here**: Docker is not accessible to the development user.
- **Committed private key** `httpscertificate/nginx-selfsigned.key` (FE-7, later step).
