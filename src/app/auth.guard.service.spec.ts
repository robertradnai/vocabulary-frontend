import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { AuthGuard } from './auth.guard.service';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let oauthService: jasmine.SpyObj<OAuthService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    oauthService = jasmine.createSpyObj<OAuthService>('OAuthService', ['hasValidIdToken']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: OAuthService, useValue: oauthService },
        { provide: Router, useValue: router },
      ],
    });
    guard = TestBed.inject(AuthGuard);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  it('lets a user with a valid ID token pass', () => {
    oauthService.hasValidIdToken.and.returnValue(true);
    expect(guard.canActivate(null, null)).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('redirects to the start page without a valid ID token', () => {
    oauthService.hasValidIdToken.and.returnValue(false);
    expect(guard.canActivate(null, null)).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
