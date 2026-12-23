import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { PasteHint } from '../../services/paste-hint.service';
import { Detection } from '../../utils/detect-input';
import { DetectHintComponent } from './detect-hint.component';

const jwt: Detection = { kind: 'jwt', path: '/text/jwt', labelKey: 'TEXT.TOOL.jwt', confidence: 'high' };
const json: Detection = { kind: 'json', path: '/json/format', labelKey: 'TEXT.TOOL.format', confidence: 'high' };
const openapi: Detection = { kind: 'openapi', path: '/json/openapi', labelKey: 'TEXT.TOOL.openapi', confidence: 'high' };

describe('DetectHintComponent', () => {
  let fixture: ComponentFixture<DetectHintComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const buttons = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.choices button'));

  const create = async (detections: Detection[], floating = false) => {
    await TestBed.configureTestingModule({ imports: [DetectHintComponent], providers: [provideTaiga(), provideTranslateService()] }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', {
      DETECT: { LOOKS_LIKE: 'Looks like {{kind}}.', OPEN_IN: 'Open in {{tool}}', DISMISS: 'Dismiss', KIND: { jwt: 'a JWT', json: 'JSON' } },
      TEXT: { TOOL: { jwt: 'JWT', format: 'Format & minify', openapi: 'OpenAPI check' } },
    });
    TestBed.inject(TranslateService).use('en');
    fixture = TestBed.createComponent(DetectHintComponent);
    fixture.componentRef.setInput('hint', { text: 'pasted', detections } satisfies PasteHint);
    fixture.componentRef.setInput('floating', floating);
    fixture.detectChanges();
  };

  it('says what the text looks like and offers the tool', async () => {
    await create([jwt]);
    expect(el().querySelector('.message')?.textContent).toBe('Looks like a JWT.');
    expect(buttons().map(button => button.textContent?.trim())).toEqual(['Open in JWT']);
    expect(el().querySelector('[role="status"]')).not.toBeNull();
  });

  it('offers every fitting tool, the first as the main action', async () => {
    await create([json, openapi]);
    expect(el().querySelector('.message')?.textContent).toBe('Looks like JSON.');
    expect(buttons().map(button => button.textContent?.trim())).toEqual(['Open in Format & minify', 'Open in OpenAPI check']);
  });

  it('emits the chosen tool', async () => {
    await create([json, openapi]);
    const opened: Detection[] = [];
    fixture.componentInstance.open.subscribe(item => opened.push(item));
    buttons()[1].click();
    expect(opened).toEqual([openapi]);
  });

  it('emits dismiss, with a labelled button', async () => {
    await create([jwt]);
    let dismissed = 0;
    fixture.componentInstance.dismiss.subscribe(() => dismissed++);
    const button = el().querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!;
    button.click();
    expect(dismissed).toBe(1);
  });

  it('floats only when asked', async () => {
    await create([jwt], true);
    expect(el().classList).toContain('floating');
    TestBed.resetTestingModule();
    await create([jwt], false);
    expect(el().classList).not.toContain('floating');
  });

  it('never takes focus', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    await create([jwt]);
    expect(document.activeElement).toBe(field);
    field.remove();
  });
});
