import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { QuizComponent } from './quiz.component';
import { QuizService } from '../quiz-service.service';
import { Flashcard, MultipleChoiceQuiz, PickQuestionsResponse, QuizEntry, UserListsResponse } from '../models';

const chosenList: UserListsResponse = {
  availableWordListId: 1,
  wordListDisplayName: 'Basics',
  description: null,
  lang1: 'Finnish',
  lang2: 'English',
  isAddedToUserWordLists: true,
  userWordListId: 7,
  progress: 0.0333,
  createdAt: null,
  lastOpenedAt: null,
};

const flashcard: Flashcard = {
  lang1: 'kissa',
  lang2: 'cat',
  remarks: 'a common pet',
  lang1Header: 'Expression in Finnish',
  lang2Header: 'Meaning in English',
  remarksHeader: 'Usage remarks',
};

function question(rowKey: number, options: string[], correctIndex: number): MultipleChoiceQuiz {
  return {
    rowKey,
    instructionHeader: 'Finnish',
    instructionContent: `word ${rowKey}`,
    optionsHeader: 'English',
    options,
    correctAnswerIndices: [correctIndex],
  };
}

function round(...entries: QuizEntry[]): PickQuestionsResponse {
  return { quizList: entries, learningProgress: 0.0333 } as PickQuestionsResponse;
}

const card = (f: Flashcard): QuizEntry => ({ question: null, flashcard: f });
const ask = (q: MultipleChoiceQuiz): QuizEntry => ({ question: q, flashcard: null });

describe('quiz contract', () => {
  let fixture: ComponentFixture<QuizComponent>;
  let quizService: jasmine.SpyObj<QuizService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    quizService = jasmine.createSpyObj<QuizService>('QuizService', [
      'getChosenWordList', 'setChosenWordList', 'getPickedQuestion', 'postAnswerQuestion',
      'getAvailableWordLists', 'getUserWordLists', 'postCloneWordList',
    ]);
    quizService.postAnswerQuestion.and.returnValue(of({ learningProgress: 0.0667 }));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    await TestBed.configureTestingModule({
      declarations: [QuizComponent],
      providers: [
        { provide: QuizService, useValue: quizService },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();
  });

  async function openPage(list: UserListsResponse, response: Observable<PickQuestionsResponse>): Promise<void> {
    quizService.getChosenWordList.and.returnValue(list);
    quizService.getPickedQuestion.and.returnValue(response);
    fixture = TestBed.createComponent(QuizComponent);
    fixture.detectChanges();
    await settle();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(): string {
    return fixture.nativeElement.textContent;
  }

  // Elements by role, marked with data-testid in the template: 'intro', 'next-button', 'back-button',
  // each answer option 'option', the feedback 'answer-correct' / 'answer-wrong', and the 'summary' with
  // 'correct-count' and 'question-count'.
  function byTestId(id: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  }

  function button(id: string): HTMLButtonElement {
    const found = byTestId(id) as HTMLButtonElement;
    expect(found).toBeTruthy(id);
    return found;
  }

  async function clickNext(): Promise<void> {
    button('next-button').click();
    await settle();
  }

  async function clickOption(option: string): Promise<void> {
    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[data-testid="option"]'));
    const found = items.find(li => li.textContent.trim() === option);
    expect(found).toBeTruthy(option);
    found.click();
    await settle();
  }

  it('FE-QUIZ-1: without a chosen list opening the quiz page navigates to \'\'', async () => {
    quizService.getChosenWordList.and.returnValue(null);
    fixture = TestBed.createComponent(QuizComponent);
    try {
      fixture.detectChanges();
    } catch (e) {
      // The template needs a chosen list (TECHNICAL_DEBT.md); the row is only about the navigation.
    }
    await fixture.whenStable();

    expect(router.navigate).toHaveBeenCalledWith(['']);
  });

  it('FE-QUIZ-2: with chosen list 7 opening the quiz page requests a round for list 7 and shows the intro', async () => {
    await openPage(chosenList, of(round(card(flashcard))));

    expect(quizService.getPickedQuestion).toHaveBeenCalledTimes(1);
    expect(quizService.getPickedQuestion.calls.mostRecent().args[0]).toBe(7);
    expect(byTestId('intro')).toBeTruthy('intro');
  });

  it('FE-QUIZ-3: the next button on a round starting with a flashcard shows all its fields', async () => {
    await openPage(chosenList, of(round(card(flashcard), ask(question(3, ['dog', 'cat'], 1)))));

    await clickNext();

    for (const field of ['Expression in Finnish', 'kissa', 'Meaning in English', 'cat', 'Usage remarks', 'a common pet']) {
      expect(text()).toContain(field);
    }
  });

  it('FE-QUIZ-4: the correct option shows feedback that it is correct, records row 3 as correct, and further clicks are ignored',
    async () => {
      await openPage(chosenList, of(round(ask(question(3, ['dog', 'cat', 'fish'], 1)))));
      await clickNext();

      await clickOption('cat');
      expect(byTestId('answer-correct')).toBeTruthy('feedback: correct');
      expect(byTestId('answer-wrong')).toBeNull('feedback: wrong');

      await clickOption('dog');
      expect(byTestId('answer-correct')).toBeTruthy('feedback: correct');
      expect(byTestId('answer-wrong')).toBeNull('feedback: wrong');

      await clickNext();
      expect(quizService.postAnswerQuestion).toHaveBeenCalledWith(7, { 3: true });
    });

  it('FE-QUIZ-5: a wrong option shows feedback that it is wrong and records row 3 as wrong', async () => {
    await openPage(chosenList, of(round(ask(question(3, ['dog', 'cat', 'fish'], 1)))));
    await clickNext();

    await clickOption('fish');
    expect(byTestId('answer-wrong')).toBeTruthy('feedback: wrong');
    expect(byTestId('answer-correct')).toBeNull('feedback: correct');

    await clickNext();
    expect(quizService.postAnswerQuestion).toHaveBeenCalledWith(7, { 3: false });
  });

  it('FE-QUIZ-6: the next button after the last entry shows the summary 1 of 2, sends the answers, shows 6.7%, requests a new round',
    async () => {
      await openPage(chosenList, of(round(
        ask(question(3, ['dog', 'cat'], 1)),
        ask(question(5, ['house', 'tree'], 0)),
      )));
      await clickNext();
      await clickOption('cat');
      await clickNext();
      await clickOption('tree');
      expect(quizService.postAnswerQuestion).not.toHaveBeenCalled();

      await clickNext();

      const summary = byTestId('summary');
      expect(summary).toBeTruthy('summary');
      expect(summary?.querySelector('[data-testid="correct-count"]')?.textContent.trim()).toBe('1', 'correct-count');
      expect(summary?.querySelector('[data-testid="question-count"]')?.textContent.trim()).toBe('2', 'question-count');
      expect(quizService.postAnswerQuestion).toHaveBeenCalledTimes(1);
      expect(quizService.postAnswerQuestion).toHaveBeenCalledWith(7, { 3: true, 5: false });
      expect(text()).toContain('6.7%');
      expect(quizService.getPickedQuestion).toHaveBeenCalledTimes(2);
      expect(quizService.getPickedQuestion.calls.mostRecent().args[0]).toBe(7);
    });

  it('FE-QUIZ-7: when requesting the round fails the app navigates to \'\'', async () => {
    await openPage(chosenList, throwError({ status: 500 }));

    expect(router.navigate).toHaveBeenCalledWith(['']);
  });

  it('FE-QUIZ-8: the back-to-list-choice button navigates to \'\'', async () => {
    await openPage(chosenList, of(round(card(flashcard))));

    button('back-button').click();

    expect(router.navigate).toHaveBeenCalledWith(['']);
  });
});
