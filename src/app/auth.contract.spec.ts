import { Component, NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthConfig, MemoryStorage, OAuthErrorEvent, OAuthEvent, OAuthModule, OAuthService, OAuthStorage } from 'angular-oauth2-oidc';
import { Subject } from 'rxjs';
import { AuthService, GUEST_LOGIN, User } from './auth.service';
import { APP_CONFIG, AppConfig } from './app-config';
import { AppRoutingModule } from './app-routing.module';
import { httpInterceptorProviders } from './http-interceptors';
import { QuizService } from './quiz-service.service';

const GUEST_TOKEN_KEY = 'guestToken';
const GUEST: User = { username: 'guest', isGuest: true };
// The values of config.json that AuthService needs; their effect is FE-CFG-1/2.
const CONFIG: AppConfig = {
  oauthIssuer: 'https://issuer.example',
  oauthClientId: 'c1',
  guestLogin: true,
  oauthRedirectUri: 'https://host.example/',
  oauthShowDebugInformation: false,
};

// Lets pending promises, timers (the OAuth interceptor waits with a zero timeout) and navigations finish.
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

@Component({
  template: '',
  standalone: false
})
class BlankComponent {}

describe('auth contract', () => {
  let savedGuestToken: string | null;

  beforeEach(() => {
    savedGuestToken = localStorage.getItem(GUEST_TOKEN_KEY);
    localStorage.removeItem(GUEST_TOKEN_KEY);
  });

  afterEach(() => {
    if (savedGuestToken === null) {
      localStorage.removeItem(GUEST_TOKEN_KEY);
    } else {
      localStorage.setItem(GUEST_TOKEN_KEY, savedGuestToken);
    }
  });

  describe('auth service', () => {
    let oauthService: jasmine.SpyObj<OAuthService>;
    let service: AuthService;
    let http: HttpTestingController;
    let oauthEvents: Subject<OAuthEvent>;

    beforeEach(() => {
      oauthEvents = new Subject<OAuthEvent>();
      oauthService = jasmine.createSpyObj<OAuthService>('OAuthService', [
        'configure', 'loadDiscoveryDocumentAndTryLogin', 'getIdentityClaims', 'initLoginFlow', 'logOut',
        'hasValidIdToken', 'hasValidAccessToken', 'getAccessToken', 'setupAutomaticSilentRefresh',
      ], { events: oauthEvents.asObservable() });
      oauthService.hasValidIdToken.and.returnValue(false);
      oauthService.hasValidAccessToken.and.returnValue(false);
      oauthService.getAccessToken.and.returnValue(null);
      TestBed.configureTestingModule({
        imports: [HttpClientTestingModule, RouterTestingModule],
        providers: [
          { provide: OAuthService, useValue: oauthService },
          { provide: GUEST_LOGIN, useValue: true },
          { provide: APP_CONFIG, useValue: CONFIG },
        ],
      });
      service = TestBed.inject(AuthService);
      http = TestBed.inject(HttpTestingController);
    });

    async function start(): Promise<User> {
      service.init();
      await oauthService.loadDiscoveryDocumentAndTryLogin.calls.mostRecent().returnValue;
      await Promise.resolve();
      return service.user$.value;
    }

    it('FE-AUTH-1: identity claims with cognito:username alice make the current user {username: "alice"}', async () => {
      oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(true));
      oauthService.getIdentityClaims.and.returnValue({ 'cognito:username': 'alice' });

      expect(await start()).toEqual({ username: 'alice' });
    });

    it('FE-AUTH-2: without identity claims the current user stays null', async () => {
      oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(false));
      oauthService.getIdentityClaims.and.returnValue(null);

      expect(await start()).toBeNull();
    });

    it('FE-AUTH-6: a guest login stores the returned token g1 in localStorage["guestToken"] and makes the current user the guest',
      async () => {
        expect(service.user$.value).toBeNull();

        service.loginAsGuest();
        await settle();
        const req = http.expectOne('/api/vocabulary/auth/register-guest');
        expect(req.request.method).toBe('POST');
        req.flush({ token: 'g1' });
        await settle();

        expect(localStorage.getItem(GUEST_TOKEN_KEY)).toBe('g1');
        expect(service.user$.value).toEqual(GUEST);
        http.verify();
      });

    it('FE-AUTH-7: with stored guest token g1, no Cognito login and a failing discovery document the current user is the guest',
      async () => {
        localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
        oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.reject(new Error('discovery document failed')));
        oauthService.getIdentityClaims.and.returnValue(null);

        service.init();
        await settle();

        expect(service.user$.value).toEqual(GUEST);
      });

    it('FE-AUTH-11: logout of the guest removes the token and sets the current user to null', async () => {
      localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
      service.user$.next({ ...GUEST });

      service.logout();
      await settle();

      expect(localStorage.getItem(GUEST_TOKEN_KEY)).toBeNull();
      expect(service.user$.value).toBeNull();
    });

    it('FE-AUTH-12: the login library is configured with responseType code, PKCE, no client secret and no silent refresh, ' +
      'and automatic refresh is set up', async () => {
      oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(false));
      oauthService.getIdentityClaims.and.returnValue(null);

      await start();

      expect(oauthService.configure).toHaveBeenCalled();
      const config: AuthConfig = oauthService.configure.calls.mostRecent().args[0];
      expect(config.responseType).toBe('code');
      // PKCE: the library uses it with the code flow unless it is disabled.
      expect(config.disablePKCE).not.toBe(true);
      expect(config.dummyClientSecret).toBeUndefined();
      const secretFields = Object.keys(config).filter(key => /secret/i.test(key) && (config as Record<string, unknown>)[key] !== undefined);
      expect(secretFields).toEqual([]);
      expect(config.useSilentRefresh).toBeUndefined();
      expect(oauthService.setupAutomaticSilentRefresh).toHaveBeenCalled();
    });

    it('FE-AUTH-13: a token_refresh_error of the logged-in alice drops the Cognito tokens without redirect and sets the ' +
      'current user to null', async () => {
      oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(true));
      oauthService.getIdentityClaims.and.returnValue({ 'cognito:username': 'alice' });
      expect(await start()).toEqual({ username: 'alice' });

      oauthEvents.next(new OAuthErrorEvent('token_refresh_error', { error: 'invalid_grant' }));
      await settle();

      // logOut(noRedirectToLogoutUrl = true) removes the tokens without redirecting to the logout URL.
      // Every logout call must skip the redirect.
      const logOutCalls = oauthService.logOut.calls.allArgs();
      expect(logOutCalls.length).toBeGreaterThan(0, 'logOut called');
      expect(logOutCalls.every(args => args[0] === true)).toBe(true, 'logOut called only with noRedirectToLogoutUrl = true');
      expect(service.user$.value).toBeNull();
    });
  });

  describe('token on server calls', () => {
    let client: HttpClient;
    let http: HttpTestingController;
    let router: Router;
    let zone: NgZone;

    // The app's interceptors and OAuth module configuration; the Cognito access token is read from OAuthStorage.
    function configure(accessToken: string | null): void {
      const storage = new MemoryStorage();
      if (accessToken !== null) {
        storage.setItem('access_token', accessToken);
      }
      TestBed.configureTestingModule({
        imports: [
          HttpClientTestingModule,
          RouterTestingModule.withRoutes([
            { path: '', component: BlankComponent },
            { path: 'quiz', component: BlankComponent },
          ]),
          OAuthModule.forRoot({ resourceServer: { allowedUrls: ['/api'], sendAccessToken: true } }),
        ],
        declarations: [BlankComponent],
        providers: [
          httpInterceptorProviders,
          { provide: OAuthStorage, useValue: storage },
          { provide: GUEST_LOGIN, useValue: true },
          { provide: APP_CONFIG, useValue: CONFIG },
        ],
      });
      client = TestBed.inject(HttpClient);
      http = TestBed.inject(HttpTestingController);
      router = TestBed.inject(Router);
      zone = TestBed.inject(NgZone);
    }

    async function authorizationOf(url: string): Promise<string | null> {
      client.get(url).subscribe();
      await settle();
      const req = http.expectOne(url);
      const authorization = req.request.headers.get('Authorization');
      req.flush({});
      return authorization;
    }

    it('FE-AUTH-3: with access token t1 every /api request carries Authorization: Bearer t1', async () => {
      configure('t1');

      for (const url of ['/api/vocabulary/user-lists', '/api/vocabulary/user-lists/7/answers', '/api/other']) {
        expect(await authorizationOf(url)).toBe('Bearer t1', url);
      }
      http.verify();
    });

    it('FE-AUTH-8: with stored guest token g1 and no Cognito login every /api request carries Authorization: Bearer g1', async () => {
      localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
      configure(null);

      for (const url of ['/api/vocabulary/user-lists', '/api/vocabulary/user-lists/7/answers', '/api/other']) {
        client.get(url).subscribe();
        await settle();
        const req = http.expectOne(url);
        expect(req.request.headers.get('Authorization')).toBe('Bearer g1', url);
        // Interfaces: no call carries the old guest header.
        expect(req.request.headers.has('Guest-Authentication-Token')).toBe(false, url);
        req.flush({});
      }
      http.verify();
    });

    it('FE-AUTH-9: a 401 on a request carrying guest token g1 removes the token, sets the current user to null and navigates to \'\'',
      async () => {
        localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
        configure(null);
        const auth = TestBed.inject(AuthService);
        auth.user$.next({ ...GUEST });
        await zone.run(() => router.navigateByUrl('/quiz'));
        expect(router.url).toBe('/quiz');

        client.get('/api/vocabulary/user-lists').subscribe({ error: () => {} });
        await settle();
        const req = http.expectOne('/api/vocabulary/user-lists');
        expect(req.request.headers.get('Authorization')).toBe('Bearer g1');
        req.flush({ message: 'token expired' }, { status: 401, statusText: 'Unauthorized' });
        await settle();

        expect(localStorage.getItem(GUEST_TOKEN_KEY)).toBeNull();
        expect(auth.user$.value).toBeNull();
        expect(router.url).toBe('/');
      });

    it('FE-AUTH-10: a completed Cognito login as alice removes guest token g1, makes alice the current user and ' +
      'requests carry the Cognito access token', async () => {
      localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
      configure('t1');
      const oauthService = TestBed.inject(OAuthService);
      spyOn(oauthService, 'loadDiscoveryDocumentAndTryLogin').and.returnValue(Promise.resolve(true));
      spyOn(oauthService, 'getIdentityClaims').and.returnValue({ 'cognito:username': 'alice' });
      spyOn(oauthService, 'hasValidIdToken').and.returnValue(true);
      const auth = TestBed.inject(AuthService);

      auth.init();
      await settle();

      expect(localStorage.getItem(GUEST_TOKEN_KEY)).toBeNull();
      expect(auth.user$.value).toEqual({ username: 'alice' });
      expect(await authorizationOf('/api/vocabulary/user-lists')).toBe('Bearer t1');
      http.verify();
    });
  });

  describe('quiz route guard', () => {
    let hasValidIdToken: boolean;
    let router: Router;
    let location: Location;
    let zone: NgZone;

    beforeEach(() => {
      const oauthService = jasmine.createSpyObj<OAuthService>('OAuthService', ['hasValidIdToken']);
      oauthService.hasValidIdToken.and.callFake(() => hasValidIdToken);
      TestBed.configureTestingModule({
        imports: [AppRoutingModule, RouterTestingModule, HttpClientTestingModule],
        providers: [
          { provide: OAuthService, useValue: oauthService },
          { provide: QuizService, useValue: jasmine.createSpyObj('QuizService', ['getChosenWordList']) },
          { provide: GUEST_LOGIN, useValue: true },
        ],
      });
      router = TestBed.inject(Router);
      location = TestBed.inject(Location);
      zone = TestBed.inject(NgZone);
    });

    async function openQuiz(): Promise<boolean> {
      const opened = await zone.run(() => router.navigateByUrl('/quiz'));
      await settle();
      return opened;
    }

    it('FE-AUTH-4: with a valid ID token, or with a stored guest token, the quiz route opens', async () => {
      hasValidIdToken = true;
      expect(await openQuiz()).toBe(true, 'valid ID token');
      expect(location.path()).toBe('/quiz', 'valid ID token');

      await zone.run(() => router.navigateByUrl('/'));
      hasValidIdToken = false;
      localStorage.setItem(GUEST_TOKEN_KEY, 'g1');
      expect(await openQuiz()).toBe(true, 'stored guest token');
      expect(location.path()).toBe('/quiz', 'stored guest token');
    });

    it('FE-AUTH-5: with neither a valid ID token nor a stored guest token the quiz route does not open and the app navigates to \'\'',
      async () => {
        hasValidIdToken = false;
        expect(await openQuiz()).toBe(false);
        // The '' route has the URL '/'; the test location starts empty, so '/' shows the navigation happened.
        expect(location.path()).toBe('/');
      });
  });
});
