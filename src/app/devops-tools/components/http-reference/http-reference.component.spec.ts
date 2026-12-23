import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { HttpReferenceComponent } from './http-reference.component';

describe('HttpReferenceComponent', () => {
  let fixture: ComponentFixture<HttpReferenceComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const titles = () => Array.from(host().querySelectorAll('.entry-title')).map(item => item.firstChild?.textContent?.trim());
  const summary = () => host().querySelector('[role="status"]')?.textContent?.trim();
  const search = async (value: string) => {
    const input = host().querySelector<HTMLInputElement>('label.option input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const choose = (group: string, label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>(`[role="group"][aria-label="${group}"] button`)).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttpReferenceComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(HttpReferenceComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('starts with every status code', () => {
    expect(host().querySelector('h1')?.textContent).toBe('HTTP status codes and headers');
    expect(summary()).toMatch(/^(\d+) of \1 status codes$/);
    expect(titles()[0]).toBe('Continue');
    expect(host().querySelector('.badge')?.textContent?.trim()).toBe('100');
    expect(host().querySelector('[aria-pressed="true"]')?.textContent?.trim()).toBe('Status codes');
  });

  it('finds a code by number', async () => {
    await search('404');
    expect(titles()[0]).toBe('Not Found');
    expect(host().querySelector('.badge')?.textContent?.trim()).toBe('404');
    expect(host().querySelector('.badge')?.getAttribute('data-class')).toBe('4xx');
  });

  it('finds a code by topic', async () => {
    await search('rate limit');
    expect(titles()).toContain('Too Many Requests');
  });

  it('filters by class', () => {
    choose('Class', '3xx Redirect');
    expect(summary()).toMatch(/^8 of \d+ status codes$/);
    expect(titles()).toContain('Permanent Redirect');
    expect(titles()).not.toContain('Not Found');
  });

  it('tags deprecated and nonstandard codes', async () => {
    await search('use proxy');
    expect(host().querySelector('.entry .tag')?.textContent?.trim()).toBe('Deprecated');
  });

  it('says when nothing matches', async () => {
    await search('zzzzzz');
    expect(host().querySelector('.entry')).toBeNull();
    expect(host().querySelector('.note')?.textContent).toContain('Nothing matches "zzzzzz"');
    expect(summary()).toMatch(/^0 of \d+ status codes$/);
  });

  it('switches to headers with their own filter and examples', async () => {
    choose('Reference', 'Headers');
    expect(summary()).toMatch(/^(\d+) of \1 headers$/);
    expect(host().querySelector('[role="group"][aria-label="Group"]')).not.toBeNull();
    await search('etag');
    expect(titles()).toContain('ETag');
    expect(host().querySelector('.example')?.textContent).toContain('ETag:');
    choose('Group', 'CORS');
    expect(titles()).toEqual(['Access-Control-Expose-Headers']);
    await search('');
    expect(titles().every(title => title?.startsWith('Access-Control') || title === 'Origin')).toBeTrue();
  });

  it('keeps a separate filter for each reference', () => {
    choose('Class', '5xx Server error');
    choose('Reference', 'Headers');
    expect(host().querySelector('[role="group"][aria-label="Group"] [aria-pressed="true"]')?.textContent?.trim()).toBe('All');
    choose('Reference', 'Status codes');
    expect(host().querySelector('[role="group"][aria-label="Class"] [aria-pressed="true"]')?.textContent?.trim()).toBe('5xx Server error');
  });
});
