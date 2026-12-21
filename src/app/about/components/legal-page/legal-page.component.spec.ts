import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { LegalPageComponent } from './legal-page.component';

@Component({
  imports: [LegalPageComponent],
  template: `
    <app-legal-page heading="Sample terms" intro="What this covers." [updated]="updated">
      <h2>First part</h2><p>One</p>
      <h2>Second part</h2><p>Two</p>
      <h2>First part</h2><p>Same title again</p>
    </app-legal-page>`
})
class HostComponent {
  updated = '2026-12-22';
}

describe('LegalPageComponent', () => {
  async function create() {
    await TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTaiga(), provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('shows the title, the intro, the date and a way back to About', async () => {
    const root = (await create()).nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Sample terms');
    expect(root.querySelector('.intro')?.textContent).toContain('What this covers.');
    expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-22');
    expect(root.querySelector('a[href="/about"]')).toBeTruthy();
  });

  it('builds "On this page" from the headings, with unique ids on the headings', async () => {
    const root = (await create()).nativeElement as HTMLElement;
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.toc a'));
    expect(links.map(link => link.textContent?.trim())).toEqual(['First part', 'Second part', 'First part']);
    const ids = Array.from(root.querySelectorAll('.legal h2'), heading => heading.id);
    expect(new Set(ids).size).toBe(3);
    expect(links.map(link => link.getAttribute('href'))).toEqual(ids.map(id => `#${id}`));
  });

  it('scrolls to a section and marks it as the current one when its link is used', async () => {
    const fixture = await create();
    const root = fixture.nativeElement as HTMLElement;
    const target = root.querySelectorAll<HTMLElement>('.legal h2')[1];
    const scroll = spyOn(target, 'scrollIntoView');
    root.querySelectorAll<HTMLAnchorElement>('.toc a')[1].click();
    fixture.detectChanges();
    expect(scroll).toHaveBeenCalled();
    expect(root.querySelectorAll('.toc a')[1].getAttribute('aria-current')).toBe('location');
  });

  it('links to the three legal pages', async () => {
    const root = (await create()).nativeElement as HTMLElement;
    expect(Array.from(root.querySelectorAll('.others a'), a => a.getAttribute('href'))).toEqual(['/about/terms', '/about/privacy', '/about/licence']);
  });

  it('leaves the date out when the page has none', async () => {
    await TestBed.configureTestingModule({ imports: [LegalPageComponent], providers: [provideTaiga(), provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(LegalPageComponent);
    fixture.componentRef.setInput('heading', 'No date');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('time')).toBeNull();
  });
});
