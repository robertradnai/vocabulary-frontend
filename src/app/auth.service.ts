import { Inject, Injectable, InjectionToken } from '@angular/core';

import { BehaviorSubject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { APP_CONFIG, AppConfig } from './app-config';
import { QuizService } from './quiz-service.service';
import { AuthConfig, OAuthService } from 'angular-oauth2-oidc';

export interface User {
  username: string;
  isGuest?: boolean;
}

/** `localStorage` key of the guest token. */
export const GUEST_TOKEN_KEY = 'guestToken';

const GUEST: User = { username: 'guest', isGuest: true };

/** The `guestLogin` flag of `config.json`: whether the guest-login button is offered. */
export const GUEST_LOGIN = new InjectionToken<boolean>('GUEST_LOGIN');

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(private oauthService: OAuthService, private quizService: QuizService, @Inject(APP_CONFIG) config: AppConfig) {
    this.user$ = new BehaviorSubject(null);
    this.authCodeFlowConfig = {
      // Url of the Identity Provider
      issuer: config.oauthIssuer,

      // URL of the SPA to redirect the user to after login
      redirectUri: config.oauthRedirectUri,

      // The SPA's id. The SPA is registerd with this id at the auth-server
      clientId: config.oauthClientId,

      // Authorization code flow with PKCE; the app client has no secret. Without
      // useSilentRefresh the library refreshes with the refresh token, which
      // Cognito issues automatically (requesting offline_access would be rejected).
      responseType: 'code',
      scope: 'openid profile',

      showDebugInformation: config.oauthShowDebugInformation,

      strictDiscoveryDocumentValidation: false,
    };
  }

  public user$: BehaviorSubject<User>;

  authCodeFlowConfig: AuthConfig;

  public init(): void {
    this.oauthService.configure(this.authCodeFlowConfig);
    this.oauthService.setupAutomaticSilentRefresh();
    this.oauthService.events.pipe(filter(event => event.type === 'token_refresh_error')).subscribe(() => {
      // The refresh token is no longer valid: drop the tokens, no redirect (Cognito has no end_session_endpoint).
      if (this.user$.value && !this.user$.value.isGuest) {
        this.oauthService.logOut(true);
        this.user$.next(null);
      }
    });
    console.log('init - starting login');
    this.oauthService.loadDiscoveryDocumentAndTryLogin().then(() => {
      const claims = this.oauthService.getIdentityClaims();
      console.log('init - login finished with claims ' + JSON.stringify(claims));
      if (claims) {
        // A Cognito login replaces a guest session.
        localStorage.removeItem(GUEST_TOKEN_KEY);
        this.user$.next({username: claims['cognito:username']});
      } else {
        console.warn('Logging in was not successful!');
        this.restoreGuest();
      }
    }, error => {
      // Without the Cognito discovery document (e.g. offline local stack) a stored guest token still works.
      console.warn('Loading the discovery document failed: ' + JSON.stringify(error));
      this.restoreGuest();
    });
  }

  private restoreGuest(): void {
    if (localStorage.getItem(GUEST_TOKEN_KEY) !== null) {
      this.user$.next({...GUEST});
    }
  }

  public login(): void {
    this.oauthService.initLoginFlow();
    // window.location.reload();
  }

  public loginAsGuest(): void {
    this.quizService.registerGuest().subscribe(token => {
      localStorage.setItem(GUEST_TOKEN_KEY, token);
      this.user$.next({...GUEST});
    }, error => console.warn('Guest login failed: ' + JSON.stringify(error)));
  }

  public logout(): void {
    if (this.user$.value?.isGuest) {
      localStorage.removeItem(GUEST_TOKEN_KEY);
      this.user$.next(null);
      return;
    }
    this.oauthService.logOut();
    window.location.reload();
  }

}
