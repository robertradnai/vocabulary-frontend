# vocabulary-frontend

Angular 21 front end of the vocabulary quiz app. It talks to the srv under `/api/vocabulary/`. See `AGENTS.md` for the layout and conventions.

Needs nvm (Node version in `.nvmrc`) and Chrome or Chromium for the tests.

```
make setup   # npm ci
make check   # lint, headless unit tests, production build
make run     # dev server on http://localhost:4200 (config: src/dev-server/config.json), proxy to the srv on 127.0.0.1:5000
make build   # Docker image, one for all environments; each mounts its config.json
```
