import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { PickQuestionsResponse, SharedListsResponse, UserListsResponse } from './models';

@Injectable({
  providedIn: 'root'
})
export class QuizService {

  pickedWordCollection: string;
  pickedWordList: string;

  constructor(private http: HttpClient) { }

  // Webpage access functions
  getAvailableWordLists(): Observable<SharedListsResponse[]> {
    const url = '/api/vocabulary/shared-lists';
    return this.http.get<SharedListsResponse[]>(url)
      .pipe(tap(res => console.log(`${url} response: ${JSON.stringify(res)}`)));
  }

  getUserWordLists(): Observable<UserListsResponse[]> {
    const url = '/api/vocabulary/user-lists';
    return this.http.get<UserListsResponse[]>(url)
      .pipe(tap(res => console.log(`${url} response: ${JSON.stringify(res)}`)));
  }

  registerGuest(): Observable<string> {
    return this.http.post<{ token: string }>('/api/vocabulary/auth/register-guest', null)
      .pipe(map(res => res.token));
  }

  postCloneWordList(sharedListId: number): Observable<any> {
    return this.http.post<any>('/api/vocabulary/user-lists', { sharedListId });
  }

  getPickedQuestion(userWordListId: number): Observable<PickQuestionsResponse> {
    const url = `/api/vocabulary/user-lists/${userWordListId}/quiz`;
    return this.http.get<PickQuestionsResponse>(url)
      .pipe(tap(res => console.log(`${url} response: ${JSON.stringify(res)}`)));
  }

  postAnswerQuestion(userWordListId: number, answers: any): Observable<any> {
    const url = `/api/vocabulary/user-lists/${userWordListId}/answers`;
    console.log('Sending answers: ' + JSON.stringify(answers));
    return this.http.post(url, { answers })
      .pipe(tap(res => console.log(`${url} response: ${JSON.stringify(res)}`)));
  }

  // Local storage functions
  setChosenWordList(wordList: SharedListsResponse): void {
    localStorage.setItem('chosenWordList', JSON.stringify(wordList));
  }
  getChosenWordList(): SharedListsResponse {
    return JSON.parse(localStorage.getItem('chosenWordList'));
  }
}
