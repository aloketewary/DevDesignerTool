import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { PasteHintService } from '../../services/paste-hint.service';
import { ToolInputService } from '../../services/tool-input.service';
import { PasteHintComponent } from './paste-hint.component';

@Component({ template: '' })
class BlankComponent { }

const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

describe('PasteHintComponent', () => {
  let fixture: ComponentFixture<PasteHintComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  const paste = async (text: string, target: HTMLElement = document.body): Promise<void> => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PasteHintComponent],
      providers: [provideRouter([{ path: '**', component: BlankComponent }]), provideTaiga(), provideTranslateService()],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', {
      DETECT: { LOOKS_LIKE: 'Looks like {{kind}}.', OPEN_IN: 'Open in {{tool}}', DISMISS: 'Dismiss', KIND: { jwt: 'a JWT' } },
      TEXT: { TOOL: { jwt: 'JWT' } },
    });
    TestBed.inject(TranslateService).use('en');
    fixture = TestBed.createComponent(PasteHintComponent);
    fixture.detectChanges();
    await TestBed.inject(PasteHintService).loadDetector();
  });

  it('shows nothing until something fitting is pasted on the page', async () => {
    expect(el().querySelector('app-detect-hint')).toBeNull();
    await paste('some ordinary words to paste');
    expect(el().querySelector('app-detect-hint')).toBeNull();
  });

  it('floats a suggestion after a fitting paste, and ignores a paste into a field', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    await paste(JWT, field);
    expect(el().querySelector('app-detect-hint')).toBeNull();
    field.remove();
    await paste(JWT);
    expect(el().querySelector('app-detect-hint.floating')).not.toBeNull();
    expect(el().querySelector('.message')?.textContent).toBe('Looks like a JWT.');
  });

  it('opens the tool with the pasted text when the button is pressed', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    await paste(JWT);
    el().querySelector<HTMLButtonElement>('.choices button')!.click();
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith(['/text/jwt'], { queryParams: undefined });
    expect(TestBed.inject(ToolInputService).take('/text/jwt')?.text).toBe(JWT);
    expect(el().querySelector('app-detect-hint')).toBeNull();
  });

  it('goes away when dismissed', async () => {
    await paste(JWT);
    el().querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!.click();
    fixture.detectChanges();
    expect(el().querySelector('app-detect-hint')).toBeNull();
  });
});
