import { Component, Inject, OnInit } from '@angular/core';
import { version } from '../version';
import { AuthService, GUEST_LOGIN, User } from './auth.service';
import { environment } from 'src/environments/environment';


@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: false
})
export class AppComponent implements OnInit {


  constructor(public authService: AuthService, @Inject(GUEST_LOGIN) public guestLogin: boolean) {


    console.log('Vocabulary front end version: ' + version.number);
    console.log('Build type: ' + environment.build_type);
    console.log('Build date: ' + version.build_date);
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


