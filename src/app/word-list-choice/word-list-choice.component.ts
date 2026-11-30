import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { SharedListsResponse, UserListsResponse } from '../models';
import { QuizService } from '../quiz-service.service';
import { AuthService, User } from '../auth.service';

@Component({
  selector: 'app-word-list-choice',
  templateUrl: './word-list-choice.component.html',
  styleUrls: ['./word-list-choice.component.css']
})
export class WordListChoiceComponent implements OnInit {

  constructor(private quizService: QuizService, private router: Router, private authService: AuthService) { }

  availableWordLists: SharedListsResponse[];
  userWordLists: UserListsResponse[];
  user: User;

  ngOnInit(): void {


    this.authService.user$.subscribe((user: User) => {

      if (user) {
        this.quizService.getAvailableWordLists().subscribe(content => {
          this.availableWordLists = content;
        });

        this.quizService.getUserWordLists().subscribe(content => {
          this.userWordLists = content;
        });
      }

      this.user = user;
    });

  }

  async chooseAvailableList(wordList: SharedListsResponse): Promise<void> {
    console.log(JSON.stringify(wordList) + ' was chosen.');
    // Store the chosen list
    // this.quizService.setChosenWordList(wordList);

    // await this.ensureRegistration()

    await this.quizService.postCloneWordList(wordList.availableWordListId)
      .toPromise()
      .then(resCloneList => {
        console.log('Cloned list info: ' + JSON.stringify(resCloneList));
        this.quizService.setChosenWordList(resCloneList);
        this.router.navigate(['/quiz']);
      }, errPickedQuestion => {
        console.warn(JSON.stringify(errPickedQuestion));
        this.quizService.setStoredGuestJwt(null);
        // this.router.navigate(["/word-lists"]);
      });
  }

  async chooseUserList(wordList: UserListsResponse): Promise<void> {
    this.quizService.setChosenWordList(wordList);
    this.router.navigate(['/quiz']);
  }

  async ensureRegistration(): Promise<void> {
    // Registering the guest user if needed
    // console.log("Stored guest jwt type in pickQuestion: "+(typeof this.quizService.getStoredGuestJwt()));
    // console.log("Stored guest jwt value in pickQuestion: "+(localStorage.getItem("guestJwt")));
    if (this.quizService.getStoredGuestJwt() === null || this.quizService.getStoredGuestJwt() === 'null') {
      console.log('No guest JWT is found, registering guest user...');
      // console.log("Guest JWT before registering: "+localStorage.getItem("guestJwt"))
      const res = await this.quizService.postRegisterGuest().toPromise();
      localStorage.setItem('guestJwt', (res as any).guestJwt);
      // console.log("Guest JWT was received and stored: "+localStorage.getItem("guestJwt"))
      console.log('Guest user was registered.');
    } else {
      console.log('The user is registered, fetching new question...');
    }

  }

}
