import { Component, Inject, OnInit } from '@angular/core';
import { AuthService, GUEST_LOGIN, User } from './auth.service';


@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: false
})
export class AppComponent implements OnInit {


  constructor(public authService: AuthService, @Inject(GUEST_LOGIN) public guestLogin: boolean) {
    authService.init();
  }

  user: User;

  title = 'Vocabulary quiz demo';

  showDemo = false;

  ngOnInit(): void {
    this.authService.user$.subscribe((user: User) => {
      this.user = user;
      console.log('User received through observable: ' + JSON.stringify(user));
    });
  }

  showDemoFunc(): void {
    this.showDemo = false;
  }

}


