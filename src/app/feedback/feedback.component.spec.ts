import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FeedbackComponent } from './feedback.component';
import { QuizService } from '../quiz-service.service';

describe('FeedbackComponent', () => {
  it('should create', async () => {
    await TestBed.configureTestingModule({
      declarations: [FeedbackComponent],
      imports: [ReactiveFormsModule],
      providers: [{ provide: QuizService, useValue: jasmine.createSpyObj('QuizService', ['submitFeedback']) }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    const fixture = TestBed.createComponent(FeedbackComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
