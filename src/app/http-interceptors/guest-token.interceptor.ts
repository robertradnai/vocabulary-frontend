import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService, GUEST_TOKEN_KEY } from '../auth.service';

/**
 * Sends the guest token to the server when there is no Cognito login, and ends the guest session
 * when the server rejects it.
 */
@Injectable()
export class GuestTokenInterceptor implements HttpInterceptor {

  // AuthService is looked up lazily: it needs HttpClient, which needs the interceptors.
  constructor(private oauthService: OAuthService, private injector: Injector) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const guestToken = localStorage.getItem(GUEST_TOKEN_KEY);
    if (!req.url.startsWith('/api') || guestToken === null || this.oauthService.hasValidAccessToken()) {
      return next.handle(req);
    }
    const guestReq = req.clone({ setHeaders: { Authorization: 'Bearer ' + guestToken } });
    return next.handle(guestReq).pipe(catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        localStorage.removeItem(GUEST_TOKEN_KEY);
        this.injector.get(AuthService).user$.next(null);
        this.injector.get(Router).navigate(['']);
      }
      return throwError(error);
    }));
  }
}
