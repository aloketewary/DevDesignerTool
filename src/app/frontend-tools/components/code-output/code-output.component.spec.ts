import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { CodeOutputComponent } from './code-output.component';

describe('CodeOutputComponent', () => {
  let fixture: ComponentFixture<CodeOutputComponent>;
  const host = (): HTMLElement => fixture.nativeElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CodeOutputComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(CodeOutputComponent);
    fixture.componentRef.setInput('code', 'a { color: red; }');
  });

  it('shows the code and no format switch for a single output', () => {
    fixture.componentRef.setInput('label', 'Base size');
    fixture.detectChanges();
    const code = host().querySelector('.code') as HTMLPreElement;
    expect(code.textContent).toBe('a { color: red; }');
    expect(code.getAttribute('role')).toBe('region');
    expect(code.getAttribute('aria-label')).toBe('Base size generated code');
    expect(code.tabIndex).toBe(0);
    expect(host().querySelector('tui-segmented')).toBeNull();
  });

  it('emits the id of the chosen format', () => {
    fixture.componentRef.setInput('formats', [{ id: 'css', label: 'CSS' }, { id: 'tw', label: 'Tailwind' }]);
    fixture.componentRef.setInput('format', 'css');
    const picked: string[] = [];
    fixture.componentInstance.formatChange.subscribe(id => picked.push(id));
    fixture.detectChanges();
    host().querySelectorAll<HTMLButtonElement>('tui-segmented button')[1].click();
    expect(picked).toEqual(['tw']);
  });

  it('cuts long code in the display only', () => {
    fixture.componentRef.setInput('code', 'a'.repeat(50));
    fixture.componentRef.setInput('limit', 10);
    fixture.detectChanges();
    expect(host().querySelector('.code')?.textContent).toContain('aaaaaaaaaa\n... 40 more characters');
    expect(fixture.componentInstance.code().length).toBe(50);
  });
});
