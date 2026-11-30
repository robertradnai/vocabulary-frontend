import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { WordListChoiceComponent } from './word-list-choice.component';
import { QuizService } from '../quiz-service.service';
import { AuthService, User } from '../auth.service';

describe('WordListChoiceComponent', () => {
  let fixture: ComponentFixture<WordListChoiceComponent>;
  let quizService: jasmine.SpyObj<QuizService>;
  let user$: BehaviorSubject<User>;

  beforeEach(async () => {
    quizService = jasmine.createSpyObj<QuizService>('QuizService',
      ['getAvailableWordLists', 'getUserWordLists', 'setChosenWordList']);
    quizService.getAvailableWordLists.and.returnValue(of([]));
    quizService.getUserWordLists.and.returnValue(of([]));
    user$ = new BehaviorSubject<User>(null);
    await TestBed.configureTestingModule({
      declarations: [WordListChoiceComponent],
      providers: [
        { provide: QuizService, useValue: quizService },
        { provide: AuthService, useValue: { user$ } },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(WordListChoiceComponent);
    fixture.detectChanges();
  });

  it('should create without loading lists while nobody is logged in', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(quizService.getAvailableWordLists).not.toHaveBeenCalled();
  });

  it('loads the word lists once a user is logged in', () => {
    user$.next({ username: 'alice' });
    expect(quizService.getAvailableWordLists).toHaveBeenCalled();
    expect(quizService.getUserWordLists).toHaveBeenCalled();
  });
});
