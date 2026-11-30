import { BrowserModule } from '@angular/platform-browser';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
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
    FormsModule, ReactiveFormsModule,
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
