import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';
import { AppComponent } from './app.component';
import { AuthService, User } from './auth.service';

describe('shell contract', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let user$: BehaviorSubject<User>;
  let fixture: ComponentFixture<AppComponent>;

  function buttonByText(text: string): HTMLButtonElement {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    return buttons.find(b => b.textContent.trim() === text);
  }

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['init', 'login', 'logout']);
    user$ = new BehaviorSubject<User>(null);
    authService.user$ = user$;
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [AppComponent],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compileComponents();
  });

  it('FE-APP-1: without a user a "Login" button is shown; clicking it starts the login', () => {
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const login = buttonByText('Login');
    expect(login).toBeTruthy();
    login.click();
    expect(authService.login).toHaveBeenCalledTimes(1);
  });

  it('FE-APP-2: with user alice "Hello, alice!" and a "Logout" button are shown; clicking it logs out', () => {
    user$.next({ username: 'alice' });
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Hello, alice!');
    const logout = buttonByText('Logout');
    expect(logout).toBeTruthy();
    logout.click();
    expect(authService.logout).toHaveBeenCalledTimes(1);
  });
});
