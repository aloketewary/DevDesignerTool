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
        { provide: UtilService, useValue: { openSnackBar: () => undefined } }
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
});
