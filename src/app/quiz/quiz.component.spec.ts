import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { QuizComponent } from './quiz.component';
import { QuizService } from '../quiz-service.service';

describe('QuizComponent', () => {
  let fixture: ComponentFixture<QuizComponent>;
  let quizService: jasmine.SpyObj<QuizService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    quizService = jasmine.createSpyObj<QuizService>('QuizService',
      ['getChosenWordList', 'getPickedQuestion', 'postAnswerQuestion', 'setStoredGuestJwt']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    await TestBed.configureTestingModule({
      declarations: [QuizComponent],
      providers: [
        { provide: QuizService, useValue: quizService },
        { provide: Router, useValue: router },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('should create and fetch questions for the chosen word list', async () => {
    quizService.getChosenWordList.and.returnValue({ userWordListId: 3 } as any);
    quizService.getPickedQuestion.and.returnValue(of({ quizList: [] }));
    fixture = TestBed.createComponent(QuizComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance).toBeTruthy();
    expect(quizService.getPickedQuestion).toHaveBeenCalledWith(3, 'dummy');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('navigates to the start page when no word list is chosen', async () => {
    quizService.getChosenWordList.and.returnValue(null);
    fixture = TestBed.createComponent(QuizComponent);
    // Not detectChanges(): the template dereferences chosenWordList (see TECHNICAL_DEBT.md)
    await fixture.componentInstance.fetchQuizesFromServer();

    expect(router.navigate).toHaveBeenCalledWith(['']);
    expect(quizService.getPickedQuestion).not.toHaveBeenCalled();
  });
});
