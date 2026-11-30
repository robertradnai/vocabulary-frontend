import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';
import { AppComponent } from './app.component';
import { AuthService, GUEST_LOGIN, User } from './auth.service';
import { environment as defaultEnvironment } from '../environments/environment';
import { environment as developEnvironment } from '../environments/environment.develop';
import { environment as prodEnvironment } from '../environments/environment.prod';

describe('shell contract', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let user$: BehaviorSubject<User>;
  let fixture: ComponentFixture<AppComponent>;

  // Elements by role, marked with data-testid in the template.
  function byTestId(id: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  }

  async function showPage(user: User, guestLogin: boolean): Promise<void> {
    TestBed.resetTestingModule();
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['init', 'login', 'loginAsGuest', 'logout']);
    user$ = new BehaviorSubject<User>(user);
    authService.user$ = user$;
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [AppComponent],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: GUEST_LOGIN, useValue: guestLogin },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  }

  it('FE-APP-1: without a user a login button starts the Cognito login; a guest-login button exists only with the flag on',
    async () => {
      await showPage(null, true);
      const login = byTestId('login-button');
      expect(login).toBeTruthy('login button, flag on');
      login.click();
      expect(authService.login).toHaveBeenCalledTimes(1);
      expect(authService.loginAsGuest).not.toHaveBeenCalled();

      const guestLogin = byTestId('guest-login-button');
      expect(guestLogin).toBeTruthy('guest-login button, flag on');
      guestLogin.click();
      expect(authService.loginAsGuest).toHaveBeenCalledTimes(1);
      expect(authService.login).toHaveBeenCalledTimes(1);

      await showPage(null, false);
      const loginFlagOff = byTestId('login-button');
      expect(loginFlagOff).toBeTruthy('login button, flag off');
      loginFlagOff.click();
      expect(authService.login).toHaveBeenCalledTimes(1);
      expect(byTestId('guest-login-button')).toBeNull('guest-login button, flag off');
    });

  it('FE-APP-2: with Cognito user alice a greeting with alice and a logout button that logs out; no guest-login button',
    async () => {
      await showPage({ username: 'alice' }, true);

      const greeting = byTestId('greeting');
      expect(greeting).toBeTruthy('greeting');
      expect(greeting.textContent).toContain('alice');
      expect(byTestId('guest-login-button')).toBeNull('guest-login button');
      const logout = byTestId('logout-button');
      expect(logout).toBeTruthy('logout button');
      logout.click();
      expect(authService.logout).toHaveBeenCalledTimes(1);
    });

  it('FE-APP-3: with the guest a guest greeting without an id, a logout button, the login button; no guest-login button',
    async () => {
      await showPage({ username: 'guest', isGuest: true }, true);

      const greeting = byTestId('greeting');
      expect(greeting).toBeTruthy('greeting');
      // The srv's guest id has the form guest:<random id>; the greeting must not show it.
      expect(greeting.textContent).not.toContain('guest:');
      expect(byTestId('guest-login-button')).toBeNull('guest-login button');

      const login = byTestId('login-button');
      expect(login).toBeTruthy('login button');
      login.click();
      expect(authService.login).toHaveBeenCalledTimes(1);

      const logout = byTestId('logout-button');
      expect(logout).toBeTruthy('logout button');
      logout.click();
      expect(authService.logout).toHaveBeenCalledTimes(1);
    });

  it('FE-APP-4: guestLogin is true only in environment.ts, false in environment.develop.ts and environment.prod.ts', () => {
    // Read by key, so a missing field fails the test instead of the compilation.
    const guestLogin = (env: object): unknown => (env as { [key: string]: unknown }).guestLogin;

    expect(guestLogin(defaultEnvironment)).toBe(true, 'environment.ts');
    expect(guestLogin(developEnvironment)).toBe(false, 'environment.develop.ts');
    expect(guestLogin(prodEnvironment)).toBe(false, 'environment.prod.ts');
  });
});
