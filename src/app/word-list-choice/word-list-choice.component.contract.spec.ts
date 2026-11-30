import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { WordListChoiceComponent } from './word-list-choice.component';
import { QuizService } from '../quiz-service.service';
import { AuthService, User } from '../auth.service';
import { SharedListsResponse, UserListsResponse } from '../models';

// QuizService methods that call the server.
const SERVER_CALLS: (keyof QuizService)[] = [
  'getAvailableWordLists', 'getUserWordLists', 'registerGuest', 'postCloneWordList',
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
      ...SERVER_CALLS, 'setChosenWordList', 'getChosenWordList',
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

  // Elements by role, marked with data-testid in the template: the sections 'own-lists' and
  // 'available-lists', each entry in them a clickable 'word-list'.
  function byTestId(id: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  }

  function itemsUnder(section: string): HTMLElement[] {
    const s = byTestId(section);
    expect(s).toBeTruthy(section);
    return s ? Array.from(s.querySelectorAll('[data-testid="word-list"]')) : [];
  }

  function expectShows(item: HTMLElement, data: string[]): void {
    for (const d of data) {
      expect(item.textContent).toContain(d);
    }
  }

  function serverCallsMade(): string[] {
    return SERVER_CALLS.filter(m => (quizService[m] as jasmine.Spy).calls.any());
  }

  it('FE-WL-1: without a user a hint to log in is shown, no word lists and no server call is made', () => {
    showPage(null);

    expect(byTestId('login-hint')).toBeTruthy('login hint');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="word-list"]').length).toBe(0);
    expect(serverCallsMade()).toEqual([]);
  });

  it('FE-WL-2: for alice or a guest the own list (languages, Basics, 6.7%) and the shared list (languages, Alapok) show in their sections',
    () => {
      for (const user of [{ username: 'alice' }, { username: 'guest', isGuest: true }]) {
        showPage(user);

        const own = itemsUnder('own-lists');
        expect(own.length).toBe(1, user.username);
        expectShows(own[0], ['Finnish', 'English', 'Basics', '6.7%']);

        const available = itemsUnder('available-lists');
        expect(available.length).toBe(1, user.username);
        expectShows(available[0], ['German', 'Hungarian', 'Alapok']);
      }
    });

  it('FE-WL-3: clicking the shared list clones it, stores the returned list as chosen and navigates to /quiz', async () => {
    quizService.postCloneWordList.and.returnValue(of(clonedList));
    showPage({ username: 'alice' });

    itemsUnder('available-lists')[0].click();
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

    itemsUnder('available-lists')[0].click();
    await fixture.whenStable();

    expect(quizService.postCloneWordList).toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('FE-WL-5: clicking the own list stores it as chosen and navigates to /quiz without a server call', async () => {
    showPage({ username: 'alice' });
    SERVER_CALLS.forEach(m => (quizService[m] as jasmine.Spy).calls.reset());

    itemsUnder('own-lists')[0].click();
    await fixture.whenStable();

    expect(quizService.setChosenWordList).toHaveBeenCalledTimes(1);
    expect(quizService.setChosenWordList).toHaveBeenCalledWith(ownList);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/quiz']);
    expect(serverCallsMade()).toEqual([]);
  });
});
