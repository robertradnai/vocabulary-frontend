import { TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { AppComponent } from './app.component';
import { AuthService, GUEST_LOGIN, User } from './auth.service';

describe('AppComponent', () => {
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['init', 'login', 'logout']);
    (authService as any).user$ = new BehaviorSubject<User>(null);

    await TestBed.configureTestingModule({
      declarations: [AppComponent],
      providers: [{ provide: AuthService, useValue: authService }, { provide: GUEST_LOGIN, useValue: false }],
      schemas: [NO_ERRORS_SCHEMA],  // router-outlet
    }).compileComponents();
  });

  it('should create and initialise authentication', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
    expect(authService.init).toHaveBeenCalled();
  });

  it('shows the login button and calls login() when no user is logged in', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.login-row button').click();
    expect(authService.login).toHaveBeenCalled();
  });

  it('shows the user name and calls logout() when a user is logged in', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    authService.user$.next({ username: 'alice' });
    fixture.detectChanges();
    const row: HTMLElement = fixture.nativeElement.querySelector('.login-row');
    expect(row.textContent).toContain('Hello, alice!');
    row.querySelector('button').click();
    expect(authService.logout).toHaveBeenCalled();
  });
});
