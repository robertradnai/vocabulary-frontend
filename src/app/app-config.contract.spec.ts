import { NgModuleRef } from '@angular/core';
import { AuthConfig, OAuthService } from 'angular-oauth2-oidc';
import { AppModule, startApp } from './app.module';

// Contract tests of config: "the app starts" is the startup path of src/main.ts (startApp), on a page like
// index.html (base href "/", an <app-root> element). The browser's fetch serves the given config.json; every
// request the app makes (fetch and XMLHttpRequest) is recorded.

const GUEST_TOKEN_KEY = 'guestToken';

// Lets pending promises, timers and navigations finish.
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
}

function absolute(url: string): string {
  return new URL(url, document.baseURI).href;
}

describe('config contract', () => {
  let savedGuestToken: string | null;
  let base: HTMLBaseElement;
  let appRoot: HTMLElement;
  let configResponse: () => Response;
  let fetched: string[];
  let xhrOpened: string[];
  let configure: jasmine.Spy;
  let discovery: jasmine.Spy;
  let started: NgModuleRef<AppModule> | null;
  // Elements other specs left in the document (Karma runs with destroyAfterEach: false); they aren't this page's.
  let leftovers: Set<Element>;

  function setUpPage(): void {
    base = document.createElement('base');
    base.setAttribute('href', '/');
    document.head.prepend(base);
    appRoot = document.createElement('app-root');
    document.body.appendChild(appRoot);
    fetched = [];
    xhrOpened = [];
    started = null;
    leftovers = new Set(Array.from(document.querySelectorAll('[data-testid]')));
  }

  function tearDownPage(): void {
    if (started) {
      started.destroy();
      started = null;
    }
    appRoot.remove();
    base.remove();
    document.querySelectorAll('[role="alert"]').forEach(element => element.remove());
  }

  function byTestId(id: string): HTMLElement | null {
    const elements = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
    return elements.find(element => !leftovers.has(element)) ?? null;
  }

  // The requests the app made besides reading config.json.
  function otherRequests(): string[] {
    const configUrl = absolute('config.json');
    return [...fetched.map(absolute).filter(url => url !== configUrl), ...xhrOpened];
  }

  async function startWith(response: () => Response): Promise<void> {
    configResponse = response;
    started = await startApp();
    await settle();
  }

  function json(body: unknown): () => Response {
    return () => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  beforeEach(() => {
    savedGuestToken = localStorage.getItem(GUEST_TOKEN_KEY);
    localStorage.removeItem(GUEST_TOKEN_KEY);

    spyOn(window, 'fetch').and.callFake((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      fetched.push(url);
      if (absolute(url) === absolute('config.json')) {
        return Promise.resolve(configResponse());
      }
      return Promise.reject(new TypeError('no network in this test: ' + url));
    });
    const open = XMLHttpRequest.prototype.open;
    spyOn(XMLHttpRequest.prototype, 'open').and.callFake(function(this: XMLHttpRequest, ...args: unknown[]) {
      xhrOpened.push(String(args[1]));
      return Reflect.apply(open, this, args);
    });

    // The login library: its configuration is recorded; no discovery document is loaded from the example issuer.
    configure = spyOn(OAuthService.prototype, 'configure').and.callThrough();
    discovery = spyOn(OAuthService.prototype, 'loadDiscoveryDocumentAndTryLogin').and.returnValue(Promise.resolve(false));
  });

  afterEach(() => {
    if (savedGuestToken === null) {
      localStorage.removeItem(GUEST_TOKEN_KEY);
    } else {
      localStorage.setItem(GUEST_TOKEN_KEY, savedGuestToken);
    }
  });

  it('FE-CFG-1: issuer, client id and redirect URI of config.json configure the login library; login button, no guest-login button',
    async () => {
      setUpPage();
      try {
        await startWith(json({
          oauthIssuer: 'https://issuer.example',
          oauthClientId: 'c1',
          oauthRedirectUri: 'https://host.example/vocabulary/',
          guestLogin: false,
        }));

        expect(configure).toHaveBeenCalledWith(jasmine.objectContaining<AuthConfig>({
          issuer: 'https://issuer.example',
          clientId: 'c1',
          redirectUri: 'https://host.example/vocabulary/',
        }));
        expect(byTestId('login-button')).toBeTruthy('login button');
        expect(byTestId('guest-login-button')).toBeNull('guest-login button');
      } finally {
        tearDownPage();
      }
    });

  it('FE-CFG-2: without oauthRedirectUri the redirect URI is window.location.origin; guestLogin true shows the guest-login button',
    async () => {
      setUpPage();
      try {
        await startWith(json({ oauthIssuer: 'https://issuer.example', oauthClientId: 'c1', guestLogin: true }));

        expect(configure).toHaveBeenCalled();
        expect(configure.calls.mostRecent().args[0].redirectUri).toBe(window.location.origin);
        expect(byTestId('guest-login-button')).toBeTruthy('guest-login button');
      } finally {
        tearDownPage();
      }
    });

  it('FE-CFG-3: a missing or invalid config.json shows an alert, no login buttons, and makes no request to the server or Cognito',
    async () => {
      const valid = { oauthIssuer: 'https://issuer.example', oauthClientId: 'c1', guestLogin: true };
      const without = (key: string): object => {
        const copy: { [key: string]: unknown } = { ...valid };
        delete copy[key];
        return copy;
      };
      const cases: [string, () => Response][] = [
        ['missing (404)', (): Response => new Response('Not Found', { status: 404 })],
        ['not JSON', (): Response => new Response('this is not JSON', { status: 200, headers: { 'Content-Type': 'application/json' } })],
        ['without oauthIssuer', json(without('oauthIssuer'))],
        ['without oauthClientId', json(without('oauthClientId'))],
        ['without guestLogin', json(without('guestLogin'))],
        ['guestLogin "false"', json({ ...valid, guestLogin: 'false' })],
        ['oauthIssuer not a string', json({ ...valid, oauthIssuer: 1 })],
        ['oauthIssuer empty', json({ ...valid, oauthIssuer: '' })],
        ['oauthClientId not a string', json({ ...valid, oauthClientId: 1 })],
        ['oauthClientId empty', json({ ...valid, oauthClientId: '' })],
        ['oauthRedirectUri not a string', json({ ...valid, oauthRedirectUri: true })],
        ['oauthShowDebugInformation not a boolean', json({ ...valid, oauthShowDebugInformation: 'true' })],
      ];

      for (const [name, response] of cases) {
        setUpPage();
        try {
          expect(document.querySelector('[role="alert"]')).toBeNull(`${name}: no alert before the start`);
          await startWith(response);

          const alert = document.querySelector('[role="alert"]');
          expect(alert).toBeTruthy(`${name}: alert`);
          expect(alert && alert.getClientRects().length > 0).toBe(true, `${name}: alert shown`);
          expect(byTestId('login-button')).toBeNull(`${name}: login button`);
          expect(byTestId('guest-login-button')).toBeNull(`${name}: guest-login button`);
          expect(fetched.length).toBeGreaterThan(0, `${name}: config.json read`);
          expect(otherRequests()).toEqual([], `${name}: requests to the server or Cognito`);
          expect(discovery).not.toHaveBeenCalled();
          expect(configure).not.toHaveBeenCalled();
        } finally {
          tearDownPage();
          discovery.calls.reset();
          configure.calls.reset();
        }
      }
    });
});
