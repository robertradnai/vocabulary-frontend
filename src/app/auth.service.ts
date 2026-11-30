import { Injectable, InjectionToken } from '@angular/core';

import { BehaviorSubject } from 'rxjs';
import { environment } from 'src/environments/environment';
import { QuizService } from './quiz-service.service';
import { AuthConfig, OAuthService } from 'angular-oauth2-oidc';

export interface User {
  username: string;
  isGuest?: boolean;
}

/** `localStorage` key of the guest token. */
export const GUEST_TOKEN_KEY = 'guestToken';

const GUEST: User = { username: 'guest', isGuest: true };

/** The environment's `guestLogin` flag: whether the guest-login button is offered. */
export const GUEST_LOGIN = new InjectionToken<boolean>('GUEST_LOGIN');

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(private oauthService: OAuthService, private quizService: QuizService) {
    this.user$ = new BehaviorSubject(null);
  }

  public user$: BehaviorSubject<User>;

  authCodeFlowConfig: AuthConfig = {
    // Url of the Identity Provider
    issuer: environment.oauthIssuer,

    // URL of the SPA to redirect the user to after login
    redirectUri: environment.oauthRedirectUri,

    // The SPA's id. The SPA is registerd with this id at the auth-server
    // clientId: 'server.code',
    clientId: environment.oauthClientId,

    // Just needed if your auth server demands a secret. In general, this
    // is a sign that the auth server is not configured with SPAs in mind
    // and it might not enforce further best practices vital for security
    // such applications.
    // dummyClientSecret: 'secret',

    responseType: 'token',

    // set the scope for the permissions the client should request
    // The first four are defined by OIDC.
    // Important: Request offline_access to get a refresh token
    // The api scope is a usecase specific one

    showDebugInformation: environment.oauthShowDebugInformation,

    strictDiscoveryDocumentValidation: false,

  };

  public init(): void {
    this.oauthService.configure(this.authCodeFlowConfig);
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
