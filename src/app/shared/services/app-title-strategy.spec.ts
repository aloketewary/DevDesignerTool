import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { Component } from '@angular/core';
import { AppTitleStrategy } from './app-title-strategy';

@Component({ template: '', standalone: true })
class BlankComponent { }

describe('AppTitleStrategy', () => {
  it('sets the title from the route', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'colors', title: 'Colors', component: BlankComponent }]),
        { provide: TitleStrategy, useExisting: AppTitleStrategy }
      ]
    });
    await TestBed.inject(Router).navigateByUrl('/colors');
    expect(TestBed.inject(Title).getTitle()).toBe('Colors | Dev Designer Tool');
  });

  it('uses a route title that already names the site as is', async () => {
    const title = 'Dev Designer Tool – Free Icons, Google Fonts & Color Tools';
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', title, component: BlankComponent }]),
        { provide: TitleStrategy, useExisting: AppTitleStrategy }
      ]
    });
    await TestBed.inject(Router).navigateByUrl('/');
    expect(TestBed.inject(Title).getTitle()).toBe(title);
  });
});
