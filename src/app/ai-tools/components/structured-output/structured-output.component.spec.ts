import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { UtilService } from '../../../shared/services/util.service';
import { StructuredOutputComponent } from './structured-output.component';

describe('StructuredOutputComponent', () => {
  let fixture: ComponentFixture<StructuredOutputComponent>;
  const copyMessage = jasmine.createSpy('copyMessage');
  const host = (): HTMLElement => fixture.nativeElement;
  const type = (selector: string, value: string) => {
    const field = host().querySelector<HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const output = () => host().querySelector<HTMLTextAreaElement>('#structured-output')!.value;
  const button = (text: string) => Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(item => item.textContent?.includes(text))!;
  const settle = async () => {
    await new Promise(resolve => setTimeout(resolve, 400));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    copyMessage.calls.reset();
    await TestBed.configureTestingModule({
      imports: [StructuredOutputComponent],
      providers: [provideTaiga(), provideTranslateService(), { provide: UtilService, useValue: { copyMessage } }],
    }).compileComponents();
    fixture = TestBed.createComponent(StructuredOutputComponent);
    fixture.detectChanges();
  });

  it('starts empty with the copy button disabled', () => {
    expect(output()).toBe('');
    expect(button('Copy').disabled).toBeTrue();
  });

  it('builds the OpenAI request from the example and lists what it changed', async () => {
    button('Example').click();
    fixture.detectChanges();
    expect(JSON.parse(output()).type).toBe('json_schema');
    expect(host().querySelector('.notes')?.textContent).toContain('assignee');
    button('Copy').click();
    expect(copyMessage).toHaveBeenCalledWith(output());
  });

  it('switches to another provider shape', () => {
    button('Example').click();
    button('Anthropic tool').click();
    fixture.detectChanges();
    expect(JSON.parse(output()).input_schema.type).toBe('object');
    expect(button('Anthropic tool').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows why a schema cannot be used', () => {
    type('#structured-schema', '{"type":"array"}');
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('root must be an object');
    expect(output()).toBe('');
  });

  it('checks a reply against the schema and reads JSON out of a code fence', async () => {
    button('Example').click();
    fixture.detectChanges();
    await settle();
    expect(host().querySelector('.issues')?.textContent).toContain('priority');
    type('#structured-reply', '```json\n{"title":"x","priority":"low","tags":[]}\n```');
    await settle();
    expect(host().querySelector('.ok')?.textContent).toContain('matches');
  });

  it('says when the reply is not JSON', async () => {
    button('Example').click();
    fixture.detectChanges();
    type('#structured-reply', 'not json at all');
    await settle();
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('reply is not valid JSON');
  });
});
