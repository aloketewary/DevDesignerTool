import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Kit" heading="Project kit" intro="Pick a color." headingId="kit-title">
      <p class="extra">3 items</p>
      <button pageActions type="button">Download</button>
    </app-page-header>`
})
class HostComponent { }

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('renders the eyebrow, the one h1 with its id, and the intro', () => {
    expect(el().querySelector('.eyebrow')?.textContent).toBe('Kit');
    const h1 = el().querySelectorAll('h1');
    expect(h1.length).toBe(1);
    expect(h1[0].textContent).toBe('Project kit');
    expect(h1[0].id).toBe('kit-title');
    expect(el().querySelector('.intro')?.textContent).toBe('Pick a color.');
  });

  it('projects meta content under the intro and page actions into the actions area', () => {
    expect(el().querySelector('.copy .extra')?.textContent).toBe('3 items');
    expect(el().querySelector('.actions button')?.textContent).toBe('Download');
  });
});

describe('PageHeaderComponent without optional inputs', () => {
  it('omits the eyebrow, intro and id', async () => {
    await TestBed.configureTestingModule({ imports: [PageHeaderComponent] }).compileComponents();
    const fixture = TestBed.createComponent(PageHeaderComponent);
    fixture.componentRef.setInput('heading', 'Fonts');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.eyebrow')).toBeNull();
    expect(el.querySelector('.intro')).toBeNull();
    expect(el.querySelector('h1')?.hasAttribute('id')).toBeFalse();
  });
});
