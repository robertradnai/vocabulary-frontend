import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { MemoryStorage, OAuthModule, OAuthService, OAuthStorage } from 'angular-oauth2-oidc';
import { AuthService, User } from './auth.service';
import { AppRoutingModule } from './app-routing.module';
import { httpInterceptorProviders } from './http-interceptors';
import { QuizService } from './quiz-service.service';

describe('auth contract', () => {

  describe('auth service', () => {
    let oauthService: jasmine.SpyObj<OAuthService>;
    let service: AuthService;

    beforeEach(() => {
      oauthService = jasmine.createSpyObj<OAuthService>('OAuthService',
        ['configure', 'loadDiscoveryDocumentAndTryLogin', 'getIdentityClaims', 'initLoginFlow', 'logOut']);
      TestBed.configureTestingModule({
        providers: [{ provide: OAuthService, useValue: oauthService }],
      });
      service = TestBed.inject(AuthService);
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
  });

  describe('token on server calls', () => {
    it('FE-AUTH-3: with access token t1 every /api request carries Authorization: Bearer t1', () => {
      // The interceptor reads the token through OAuthService.getAccessToken() from OAuthStorage.
      const storage = new MemoryStorage();
      storage.setItem('access_token', 't1');
      TestBed.configureTestingModule({
        imports: [
          HttpClientTestingModule,
          OAuthModule.forRoot({ resourceServer: { allowedUrls: ['/api'], sendAccessToken: true } }),
        ],
        providers: [httpInterceptorProviders, { provide: OAuthStorage, useValue: storage }],
      });
      const client = TestBed.inject(HttpClient);
      const http = TestBed.inject(HttpTestingController);

      for (const url of ['/api/vocabulary/user-lists', '/api/vocabulary/answer-question', '/api/other']) {
        client.get(url).subscribe();
        const req = http.expectOne(url);
        expect(req.request.headers.get('Authorization')).toBe('Bearer t1', url);
        req.flush({});
      }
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
        imports: [AppRoutingModule, RouterTestingModule],
        providers: [
          { provide: OAuthService, useValue: oauthService },
          { provide: QuizService, useValue: jasmine.createSpyObj('QuizService', ['getChosenWordList']) },
        ],
      });
      router = TestBed.inject(Router);
      location = TestBed.inject(Location);
      zone = TestBed.inject(NgZone);
    });

    it('FE-AUTH-4: with a valid ID token the quiz route opens', async () => {
      hasValidIdToken = true;
      const opened = await zone.run(() => router.navigateByUrl('/quiz'));
      expect(opened).toBe(true);
      expect(location.path()).toBe('/quiz');
    });

    it('FE-AUTH-5: without a valid ID token the quiz route does not open and the app navigates to \'\'', async () => {
      hasValidIdToken = false;
      const navigate = spyOn(router, 'navigate').and.callThrough();
      const opened = await zone.run(() => router.navigateByUrl('/quiz'));
      expect(opened).toBe(false);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(router.createUrlTree(navigate.calls.mostRecent().args[0]).toString()).toBe('/');
      await navigate.calls.mostRecent().returnValue;
      // The '' route has the URL '/'; the test location starts empty, so '/' shows the navigation happened.
      expect(location.path()).toBe('/');
    });
  });
});
