import { TestBed } from '@angular/core/testing';
import { AboutComponent } from './about.component';

describe('AboutComponent', () => {
  it('should create', async () => {
    await TestBed.configureTestingModule({ declarations: [AboutComponent] }).compileComponents();
    expect(TestBed.createComponent(AboutComponent).componentInstance).toBeTruthy();
  });
});
