// Karma bootstrap: initialises the Angular testing environment; the builder finds the .spec files itself

import 'zone.js/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting
} from '@angular/platform-browser-dynamic/testing';

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(), {
    teardown: { destroyAfterEach: false }
  }
);

// Since Angular 21 TestBed is zoneless by default; the app (see main.ts) keeps zone.js change detection,
// so the specs run the same way.
beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideZoneChangeDetection()] });
});
