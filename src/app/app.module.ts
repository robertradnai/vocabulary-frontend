import { BrowserModule } from '@angular/platform-browser';
import { NgModule, NgModuleRef } from '@angular/core';
import { HttpClientModule } from '@angular/common/http';


import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { httpInterceptorProviders } from './http-interceptors';
import { QuizComponent } from './quiz/quiz.component';
import { WordListChoiceComponent } from './word-list-choice/word-list-choice.component';
import { OAuthModule } from 'angular-oauth2-oidc';
import { GUEST_LOGIN } from './auth.service';
import { environment } from 'src/environments/environment';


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
  providers: [httpInterceptorProviders, { provide: GUEST_LOGIN, useValue: environment.guestLogin }],
  bootstrap: [AppComponent]
})
export class AppModule { }

/**
 * Starts the app (called by `src/main.ts`): reads `config.json` through config and, if it is valid,
 * bootstraps `AppModule` with its values; otherwise shows the error of FE-CFG-3 and starts nothing.
 * Resolves with the started module, or `null` when the configuration is invalid.
 */
export function startApp(): Promise<NgModuleRef<AppModule> | null> {
  throw new Error('not implemented');
}
