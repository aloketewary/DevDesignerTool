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

  it('titles the JSON page as JSON, not as text tools', async () => {
    await create('format', 'json');
    expect(host().querySelector('h1')?.textContent).toBe('TEXT.JSON_PAGE.TITLE');
  });

  it('formats JSON with the chosen indent', async () => {
    await create('format', 'json');
    type('#text-input', '{"a":1}');
    expect(output()).toBe('{\n  "a": 1\n}');
    const four = Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"] button')).find(b => b.textContent?.includes('INDENT_4'))!;
    four.click();
    fixture.detectChanges();
    expect(output()).toBe('{\n    "a": 1\n}');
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

  it('puts the old, new and output panes in one horizontal track on the JSON tab', async () => {
    await create('compare', 'json');
    const panes = host().querySelectorAll('.io-track--panes > .io');
    expect(panes.length).toBe(3);
    expect(host().querySelector('.pane-nav')).not.toBeNull();
  });

  it('highlights the changed line in both compare panes', async () => {
    await create('compare', 'json');
    type('#text-input', 'x\ny');
    type('#text-right', 'x\nz');
    expect(host().querySelectorAll('.diff-line[data-kind="changed"]').length).toBe(2);
    expect(host().querySelector('#text-input')!.closest('.diff-field')!.classList).toContain('diff-field--active');
  });

  it('puts input and output in the pane track on the text tools', async () => {
    await create('separator');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(2);
    expect(host().querySelector('.pane-nav')).not.toBeNull();
    expect(host().querySelector('.diff-legend')).toBeNull();
  });

  it('shows only the output pane, with no arrows, for UUID', async () => {
    await create('uuid');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(1);
    expect(host().querySelector('.pane-nav')).toBeNull();
  });
});
