import { Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { OAuthEvent, OAuthService } from 'angular-oauth2-oidc';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, User } from './auth.service';
import { APP_CONFIG } from './app-config';

describe('AuthService', () => {
  let service: AuthService;
  let oauthService: jasmine.SpyObj<OAuthService>;

  beforeEach(() => {
    oauthService = jasmine.createSpyObj<OAuthService>('OAuthService',
      ['configure', 'loadDiscoveryDocumentAndTryLogin', 'getIdentityClaims', 'initLoginFlow', 'logOut',
       'setupAutomaticSilentRefresh'], { events: new Subject<OAuthEvent>().asObservable() });
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: OAuthService, useValue: oauthService },
        {
          provide: APP_CONFIG,
          useValue: { oauthIssuer: 'https://issuer.example', oauthClientId: 'c1', guestLogin: true,
            oauthRedirectUri: 'https://host.example/', oauthShowDebugInformation: false },
        },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  it('should be created without a user', () => {
    expect(service).toBeTruthy();
    expect(service.user$.value).toBeNull();
  });

  it('init() publishes the user from the identity claims', async () => {
    oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(true));
    oauthService.getIdentityClaims.and.returnValue({ 'cognito:username': 'alice' });
    let user: User = null;
    service.user$.subscribe(u => user = u);

    service.init();
    await oauthService.loadDiscoveryDocumentAndTryLogin.calls.mostRecent().returnValue;

    expect(oauthService.configure).toHaveBeenCalled();
    expect(user).toEqual({ username: 'alice' });
  });

  it('init() leaves the user empty without identity claims', async () => {
    oauthService.loadDiscoveryDocumentAndTryLogin.and.returnValue(Promise.resolve(false));
    oauthService.getIdentityClaims.and.returnValue(null);

    service.init();
    await oauthService.loadDiscoveryDocumentAndTryLogin.calls.mostRecent().returnValue;

    expect(service.user$.value).toBeNull();
  });

  it('login() starts the login flow', () => {
    service.login();
    expect(oauthService.initLoginFlow).toHaveBeenCalled();
  });
});
