import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { UtilService } from '../../../shared/services/util.service';
import { PromptComponent } from './prompt.component';

describe('PromptComponent', () => {
  let fixture: ComponentFixture<PromptComponent>;
  let component: PromptComponent;
  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PromptComponent],
      providers: [
        provideTaiga(),
        provideTranslateService(),
        { provide: UtilService, useValue: { showMessage: () => undefined } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PromptComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('asks for a request before showing a prompt', () => {
    expect(host().querySelector('pre.prompt-output')).toBeNull();
    expect(host().textContent).toContain('Describe what you need');
    const copy = host().querySelector<HTMLButtonElement>('.output-head button');
    expect(copy?.disabled).toBeTrue();
  });

  it('shows the generated prompt once a request is written', () => {
    component.request.set('Update the UI of my icon page');
    fixture.detectChanges();
    const output = host().querySelector('pre.prompt-output');
    expect(output?.textContent).toContain('Task:\nUpdate the UI of my icon page');
  });

  it('switches the task type and rebuilds the prompt with its role', () => {
    component.request.set('Explain closures');
    component.selectTask('explain');
    fixture.detectChanges();
    expect(host().querySelector('pre.prompt-output')?.textContent).toContain('patient technical teacher');
  });
  it('groups the task types as tabs and marks the chosen one', () => {
    expect(host().querySelectorAll('app-tool-tabs .group').length).toBe(2);
    const tabs = [...host().querySelectorAll<HTMLButtonElement>('app-tool-tabs button.tab')];
    expect(tabs.map(tab => tab.textContent?.trim())).toEqual(['New feature', 'UI revamp', 'Write tests', 'Bug fix', 'Code review', 'Explain']);
    expect(tabs.filter(tab => tab.getAttribute('aria-pressed') === 'true').map(tab => tab.textContent?.trim())).toEqual(['UI revamp']);
  });
  it('switches the task when a tab is clicked', () => {
    component.request.set('Why is this slow?');
    const bug = [...host().querySelectorAll<HTMLButtonElement>('app-tool-tabs button.tab')].find(tab => tab.textContent?.includes('Bug fix'))!;
    bug.click();
    fixture.detectChanges();
    expect(component.task()).toBe('bug-fix');
    expect(bug.getAttribute('aria-pressed')).toBe('true');
    expect(host().querySelector('pre.prompt-output')?.textContent).toContain('debugs problems to their root cause');
  });
});
