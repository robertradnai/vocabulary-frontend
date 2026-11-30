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
      'getAvailableWordLists', 'getUserWordLists', 'postCloneWordList', 'getStoredGuestJwt', 'setStoredGuestJwt',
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

  function button(label: string): HTMLButtonElement {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const found = buttons.find(b => b.textContent.trim() === label);
    expect(found).toBeTruthy(label);
    return found;
  }

  async function clickNext(): Promise<void> {
    button('Next').click();
    await settle();
  }

  async function clickOption(option: string): Promise<void> {
    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('li'));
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
    expect(text()).toContain('You\'ll see');
  });

  it('FE-QUIZ-3: "Next" on a round starting with a flashcard shows all its fields', async () => {
    await openPage(chosenList, of(round(card(flashcard), ask(question(3, ['dog', 'cat'], 1)))));

    await clickNext();

    for (const field of ['Expression in Finnish', 'kissa', 'Meaning in English', 'cat', 'Usage remarks', 'a common pet']) {
      expect(text()).toContain(field);
    }
  });

  it('FE-QUIZ-4: the correct option shows "Good answer!", records row 3 as correct, and further clicks are ignored', async () => {
    await openPage(chosenList, of(round(ask(question(3, ['dog', 'cat', 'fish'], 1)))));
    await clickNext();

    await clickOption('cat');
    expect(text()).toContain('Good answer!');

    await clickOption('dog');
    expect(text()).toContain('Good answer!');
    expect(text()).not.toContain('Incorrect answer!');

    await clickNext();
    expect(quizService.postAnswerQuestion).toHaveBeenCalledWith(7, { 3: true });
  });

  it('FE-QUIZ-5: a wrong option shows "Incorrect answer!" and records row 3 as wrong', async () => {
    await openPage(chosenList, of(round(ask(question(3, ['dog', 'cat', 'fish'], 1)))));
    await clickNext();

    await clickOption('fish');
    expect(text()).toContain('Incorrect answer!');

    await clickNext();
    expect(quizService.postAnswerQuestion).toHaveBeenCalledWith(7, { 3: false });
  });

  it('FE-QUIZ-6: "Next" after the last entry shows the summary, sends the answers, shows 6.7% and requests a new round', async () => {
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

    expect(text()).toContain('You answered 1 out of the 2 questions correctly.');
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

  it('FE-QUIZ-8: "Back to list choice" navigates to \'\'', async () => {
    await openPage(chosenList, of(round(card(flashcard))));

    button('Back to list choice').click();

    expect(router.navigate).toHaveBeenCalledWith(['']);
  });
});
