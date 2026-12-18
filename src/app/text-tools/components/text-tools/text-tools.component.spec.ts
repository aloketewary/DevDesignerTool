import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { UtilService } from '../../../shared/services/util.service';
import { TextToolsComponent } from './text-tools.component';

describe('TextToolsComponent', () => {
  let fixture: ComponentFixture<TextToolsComponent>;
  const host = (): HTMLElement => fixture.nativeElement;

  async function create(tool: string, base: 'text' | 'json' = 'text'): Promise<void> {
    const tools = base === 'json' ? ['format', 'compare'] : ['separator', 'base64', 'url', 'lines', 'uuid', 'hash', 'jwt', 'time'];
    await TestBed.configureTestingModule({
      imports: [TextToolsComponent],
      providers: [
        provideRouter([]),
        provideTaiga(),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ tool })), data: of({ base, tools }) } },
        { provide: UtilService, useValue: { copyMessage: () => undefined, showMessage: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TextToolsComponent);
    fixture.detectChanges();
  }

  function type(selector: string, value: string): void {
    const field = host().querySelector<HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  const output = (): string => host().querySelector<HTMLTextAreaElement>('#text-output')!.value;

  it('separates a list with the default options', async () => {
    await create('separator');
    type('#text-input', 'b\na\nb');
    expect(output()).toBe('b,a');
  });

  it('falls back to the separator for an unknown tool name', async () => {
    await create('does-not-exist');
    expect(host().querySelector('#text-tool-separator')).not.toBeNull();
  });

  it('shows the parser message for invalid JSON', async () => {
    await create('format', 'json');
    type('#text-input', '{bad');
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(output()).toBe('');
  });

  it('formats valid JSON', async () => {
    await create('format', 'json');
    type('#text-input', '{"a":1}');
    expect(output()).toBe('{\n  "a": 1\n}');
  });

  it('compares two JSON documents on the JSON tab', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{"a":2}');
    expect(output()).toBe('changed $.a: 1 -> 2');
  });
});
