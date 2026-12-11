import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { QuizService } from './quiz-service.service';
import { UserListsResponse } from './models';

const STORAGE_KEY = 'chosenWordList';

const userList: UserListsResponse = {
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

describe('api-client contract', () => {
  let service: QuizService;
  let http: HttpTestingController;
  let savedChosen: string | null;

  beforeEach(() => {
    savedChosen = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
    });
    service = TestBed.inject(QuizService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    if (savedChosen === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, savedChosen);
    }
  });

  it('FE-API-1: shared lists are requested with one GET /api/vocabulary/shared-lists', () => {
    service.getAvailableWordLists().subscribe();
    const req = http.expectOne('/api/vocabulary/shared-lists');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('FE-API-2: user lists are requested with one GET /api/vocabulary/user-lists', () => {
    service.getUserWordLists().subscribe();
    const req = http.expectOne('/api/vocabulary/user-lists');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('FE-API-3: cloning shared list 5 sends one POST /api/vocabulary/user-lists with body {"sharedListId": 5}; '
    + 'the returned user list is handed back on 201 and on 200', () => {
    for (const status of [201, 200]) {
      const results: unknown[] = [];
      service.postCloneWordList(5).subscribe(list => results.push(list));
      const req = http.expectOne(r => r.urlWithParams === '/api/vocabulary/user-lists');
      expect(req.request.method).toBe('POST');
      expect(JSON.parse(req.request.serializeBody() as string)).toEqual({ sharedListId: 5 });
      req.flush(userList, { status, statusText: status === 201 ? 'Created' : 'OK' });
      expect(results).withContext(`server answers ${status}`).toEqual([userList]);
    }
  });

  it('FE-API-4: a quiz round for user list 7 is one GET /api/vocabulary/user-lists/7/quiz', () => {
    service.getPickedQuestion(7).subscribe();
    const req = http.expectOne(r => r.urlWithParams === '/api/vocabulary/user-lists/7/quiz');
    expect(req.request.method).toBe('GET');
    req.flush({ quizList: [], learningProgress: 0 });
  });

  it('FE-API-5: answers for user list 7 are one POST /api/vocabulary/user-lists/7/answers with the answers body', () => {
    service.postAnswerQuestion(7, { 0: true, 3: false }).subscribe();
    const req = http.expectOne(r => r.urlWithParams === '/api/vocabulary/user-lists/7/answers');
    expect(req.request.method).toBe('POST');
    expect(JSON.parse(req.request.serializeBody() as string)).toEqual({ answers: { 0: true, 3: false } });
    req.flush({ learningProgress: 0.5 });
  });

  it('FE-API-6: with nothing stored the chosen list is null', () => {
    expect(service.getChosenWordList()).toBeNull();
  });

  it('FE-API-7: a stored chosen list is read back equal, from localStorage["chosenWordList"]', () => {
    service.setChosenWordList(userList);
    expect(service.getChosenWordList()).toEqual(userList);

    const other = { ...userList, userWordListId: 8, wordListDisplayName: 'Other' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(other));
    expect(service.getChosenWordList()).toEqual(other);
  });

  it('FE-API-8: a guest login is one POST /api/vocabulary/auth/register-guest with an empty body; the returned token is handed back',
    () => {
      const tokens: string[] = [];
      service.registerGuest().subscribe(token => tokens.push(token));
      const req = http.expectOne('/api/vocabulary/auth/register-guest');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      req.flush({ token: 'g1' });
      expect(tokens).toEqual(['g1']);
    });
});
