import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { QuizService } from './quiz-service.service';

describe('QuizService', () => {
  let service: QuizService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) }],
    });
    service = TestBed.inject(QuizService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('getAvailableWordLists() calls /api/vocabulary/shared-lists', () => {
    service.getAvailableWordLists().subscribe();
    const req = http.expectOne('/api/vocabulary/shared-lists');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('postCloneWordList() posts the shared list id to /api/vocabulary/user-lists', () => {
    service.postCloneWordList(5).subscribe();
    const req = http.expectOne('/api/vocabulary/user-lists');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ sharedListId: 5 });
    req.flush({});
  });

  it('getPickedQuestion() requests the quiz round of the user list, without query parameters', () => {
    service.getPickedQuestion(7).subscribe();
    const req = http.expectOne('/api/vocabulary/user-lists/7/quiz');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ quizList: [] });
  });

  it('postAnswerQuestion() posts the answers to the user list', () => {
    service.postAnswerQuestion(7, { 1: true }).subscribe();
    const req = http.expectOne('/api/vocabulary/user-lists/7/answers');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ answers: { 1: true } });
    req.flush({});
  });

  it('stores the chosen word list in the local storage', () => {
    expect(service.getChosenWordList()).toBeNull();
    const list: any = { userWordListId: 3 };
    service.setChosenWordList(list);
    expect(service.getChosenWordList()).toEqual(list);
  });
});
