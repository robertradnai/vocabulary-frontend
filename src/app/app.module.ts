import { BrowserModule } from '@angular/platform-browser';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { NgModule, NgModuleRef, provideZoneChangeDetection } from '@angular/core';
import { HttpClientModule } from '@angular/common/http';


import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { httpInterceptorProviders } from './http-interceptors';
import { QuizComponent } from './quiz/quiz.component';
import { WordListChoiceComponent } from './word-list-choice/word-list-choice.component';
import { OAuthModule } from 'angular-oauth2-oidc';
import { GUEST_LOGIN } from './auth.service';
import { APP_CONFIG, AppConfig, loadAppConfig } from './app-config';


@NgModule({
  declarations: [
    AppComponent,
    QuizComponent,
    WordListChoiceComponent,
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    HttpClientModule,
    AppRoutingModule,
    OAuthModule.forRoot({
      resourceServer: {
        allowedUrls: ['/api'],
        sendAccessToken: true
      }
    })
  ],
  providers: [
    httpInterceptorProviders,
    { provide: GUEST_LOGIN, useFactory: (config: AppConfig): boolean => config.guestLogin, deps: [APP_CONFIG] },
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }

/**
 * Starts the app (called by `src/main.ts`): reads `config.json` through config and, if it is valid,
 * bootstraps `AppModule` with its values; otherwise shows the error of FE-CFG-3 and starts nothing.
 * Resolves with the started module, or `null` when the configuration is invalid.
 */
export async function startApp(): Promise<NgModuleRef<AppModule> | null> {
  const config = await loadAppConfig();
  if (config === null) {
    showConfigError();
    return null;
  }
  return platformBrowserDynamic().bootstrapModule(AppModule, {
    applicationProviders: [provideZoneChangeDetection(), { provide: APP_CONFIG, useValue: config }],
  });
}

// Shown instead of the app; plain DOM, because without a configuration there is no app to render it.
function showConfigError(): void {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'The app could not start: its configuration (config.json) is missing or invalid.';
  (document.querySelector('app-root') ?? document.body).appendChild(message);
}
