import { Component } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { QuizService } from '../quiz-service.service';

@Component({
  selector: 'app-feedback',
  templateUrl: './feedback.component.html',
  styleUrls: ['./feedback.component.css'],
  standalone: false
})
export class FeedbackComponent {

  title = 'Contact and newsletter';
  formGroup: UntypedFormGroup;

  // UI
  submissionMessage = '';
  isShowForm = true;

  constructor(private formBuilder: UntypedFormBuilder,
              private quizService: QuizService) {

    this.formGroup = this.formBuilder.group({
      name: '',
      email: '',
      subscribe: true,
      subject: '',
      message: ''
    });
  }

  onSubmit(formGroup: UntypedFormGroup): void {
    // Legacy: the template passes formGroup.value, so the parameter is really the value object, not a FormGroup
    const form: any = formGroup;
    const formData: FormData = new FormData();

    formData.append('name', form.name);
    formData.append('email', form.email);
    formData.append('is_subscribe', form.subscribe);
    formData.append('subject', form.subject);
    formData.append('message', form.message);

    this.quizService.submitFeedback(formData).subscribe(
      res => {
        this.submissionMessage = 'Form submission was successful, thank you for your interest!';
        this.isShowForm = false;
      }, err => {
        this.submissionMessage = 'Form submission was not successful. '
          + 'Please check if your email address is correct and the name field is not empty. '
          + 'The backend server may also be down.';
      }
    );
  }

}
