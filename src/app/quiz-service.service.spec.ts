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

  it('getPickedQuestion() sends the word list and the strategy as query parameters', () => {
    service.getPickedQuestion(7, 'dummy').subscribe();
    const req = http.expectOne(r => r.url === '/api/vocabulary/pick-question');
    expect(req.request.params.get('userWordListId')).toBe('7');
    expect(req.request.params.get('wordPickStrategy')).toBe('dummy');
    req.flush({ quizList: [] });
  });

  it('postAnswerQuestion() posts the answers', () => {
    service.postAnswerQuestion(7, { 1: true }).subscribe();
    const req = http.expectOne(r => r.url === '/api/vocabulary/answer-question');
    expect(req.request.method).toBe('POST');
    expect(req.request.params.get('userWordListId')).toBe('7');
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
