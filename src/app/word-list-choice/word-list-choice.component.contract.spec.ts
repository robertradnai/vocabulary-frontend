import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { WordListChoiceComponent } from './word-list-choice.component';
import { QuizService } from '../quiz-service.service';
import { AuthService, User } from '../auth.service';
import { SharedListsResponse, UserListsResponse } from '../models';

// QuizService methods that call the server.
const SERVER_CALLS: (keyof QuizService)[] = [
  'getAvailableWordLists', 'getUserWordLists', 'postRegisterGuest', 'postCloneWordList',
  'getPickedQuestion', 'postAnswerQuestion', 'submitFeedback',
];

const ownList: UserListsResponse = {
  availableWordListId: 1,
  wordListDisplayName: 'Basics',
  description: null,
  lang1: 'Finnish',
  lang2: 'English',
  isAddedToUserWordLists: true,
  userWordListId: 7,
  progress: 0.0667,
  createdAt: null,
  lastOpenedAt: null,
};

const sharedList: SharedListsResponse = {
  availableWordListId: 5,
  wordListDisplayName: 'Alapok',
  description: null,
  lang1: 'German',
  lang2: 'Hungarian',
  isAddedToUserWordLists: false,
  userWordListId: null,
};

const clonedList: UserListsResponse = {
  ...sharedList,
  isAddedToUserWordLists: true,
  userWordListId: 9,
  progress: 0,
  createdAt: null,
  lastOpenedAt: null,
};

describe('word-list-choice contract', () => {
  let fixture: ComponentFixture<WordListChoiceComponent>;
  let quizService: jasmine.SpyObj<QuizService>;
  let router: jasmine.SpyObj<Router>;
  let user$: BehaviorSubject<User>;

  beforeEach(async () => {
    quizService = jasmine.createSpyObj<QuizService>('QuizService', [
      ...SERVER_CALLS, 'setChosenWordList', 'getChosenWordList', 'getStoredGuestJwt', 'setStoredGuestJwt',
    ]);
    quizService.getUserWordLists.and.returnValue(of([ownList]));
    quizService.getAvailableWordLists.and.returnValue(of([sharedList]));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    user$ = new BehaviorSubject<User>(null);
    await TestBed.configureTestingModule({
      declarations: [WordListChoiceComponent],
      providers: [
        { provide: QuizService, useValue: quizService },
        { provide: AuthService, useValue: { user$ } },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();
  });

  function showPage(user: User): void {
    user$.next(user);
    fixture = TestBed.createComponent(WordListChoiceComponent);
    fixture.detectChanges();
  }

  function itemsUnder(heading: string): HTMLLIElement[] {
    const headings: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('b'));
    const h = headings.find(b => b.textContent.includes(heading));
    expect(h).toBeTruthy(heading);
    const list = h.nextElementSibling;
    expect(list.tagName).toBe('UL');
    return Array.from(list.querySelectorAll('li'));
  }

  function serverCallsMade(): string[] {
    return SERVER_CALLS.filter(m => (quizService[m] as jasmine.Spy).calls.any());
  }

  it('FE-WL-1: without a user the text "Log in to see the word lists" is shown and no server call is made', () => {
    showPage(null);

    const texts: string[] = Array.from(fixture.nativeElement.querySelectorAll('p'))
      .map((p: HTMLElement) => p.textContent.trim());
    expect(texts.some(t => t.startsWith('Log in to see the word lists'))).toBe(true);
    expect(serverCallsMade()).toEqual([]);
  });

  it('FE-WL-2: with user alice the own and the shared list are shown under their headings', () => {
    showPage({ username: 'alice' });

    expect(itemsUnder('My word lists').map(li => li.textContent.trim()))
      .toEqual(['[6.7%] Finnish (for English speakers) / Basics']);
    expect(itemsUnder('Available word lists').map(li => li.textContent.trim()))
      .toEqual(['German (for Hungarian speakers) / Alapok']);
  });

  it('FE-WL-3: clicking the shared list clones it, stores the returned list as chosen and navigates to /quiz', async () => {
    quizService.postCloneWordList.and.returnValue(of(clonedList));
    showPage({ username: 'alice' });

    itemsUnder('Available word lists')[0].click();
    await fixture.whenStable();

    expect(quizService.postCloneWordList).toHaveBeenCalledTimes(1);
    expect(quizService.postCloneWordList).toHaveBeenCalledWith(5);
    expect(quizService.setChosenWordList).toHaveBeenCalledTimes(1);
    expect(quizService.setChosenWordList).toHaveBeenCalledWith(clonedList);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/quiz']);
  });

  it('FE-WL-4: when cloning fails, clicking the shared list does not navigate', async () => {
    quizService.postCloneWordList.and.returnValue(throwError({ status: 500 }));
    showPage({ username: 'alice' });

    itemsUnder('Available word lists')[0].click();
    await fixture.whenStable();

    expect(quizService.postCloneWordList).toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('FE-WL-5: clicking the own list stores it as chosen and navigates to /quiz without a server call', async () => {
    showPage({ username: 'alice' });
    SERVER_CALLS.forEach(m => (quizService[m] as jasmine.Spy).calls.reset());

    itemsUnder('My word lists')[0].click();
    await fixture.whenStable();

    expect(quizService.setChosenWordList).toHaveBeenCalledTimes(1);
    expect(quizService.setChosenWordList).toHaveBeenCalledWith(ownList);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/quiz']);
    expect(serverCallsMade()).toEqual([]);
  });
});
