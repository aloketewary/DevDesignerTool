import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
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

@Component({
  imports: [PageHeaderComponent],
  template: `<app-page-header heading="Tool" intro="Intro." localOnly><p class="extra">More</p></app-page-header>`
})
class LocalHostComponent { }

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

describe('PageHeaderComponent local-only notice', () => {
  const NOTICE = 'Processed locally. Nothing is sent to a server.';

  const render = async (localOnly: boolean | null): Promise<HTMLElement> => {
    await TestBed.configureTestingModule({
      imports: [PageHeaderComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', { APP: { LOCAL_ONLY: NOTICE } });
    TestBed.inject(TranslateService).use('en');
    const fixture = TestBed.createComponent(PageHeaderComponent);
    fixture.componentRef.setInput('heading', 'Tool');
    if (localOnly !== null) {
      fixture.componentRef.setInput('localOnly', localOnly);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('shows the notice with a decorative lock icon when localOnly is set', async () => {
    const el = await render(true);
    expect(el.querySelector('.local')?.textContent?.trim()).toBe(NOTICE);
    expect(el.querySelector('.local tui-icon')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows nothing by default or when localOnly is false', async () => {
    expect((await render(null)).querySelector('.local')).toBeNull();
    TestBed.resetTestingModule();
    expect((await render(false)).querySelector('.local')).toBeNull();
  });

  it('puts the notice after the intro and before projected content', async () => {
    await TestBed.configureTestingModule({ imports: [LocalHostComponent], providers: [provideTaiga(), provideTranslateService()] }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', { APP: { LOCAL_ONLY: NOTICE } });
    TestBed.inject(TranslateService).use('en');
    const fixture = TestBed.createComponent(LocalHostComponent);
    fixture.detectChanges();
    const order = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.copy > *')).map(item => item.className.split(' ')[0] || item.tagName.toLowerCase());
    expect(order).toEqual(['title', 'intro', 'local', 'extra']);
  });
});
