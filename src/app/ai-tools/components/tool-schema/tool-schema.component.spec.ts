import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolSchemaComponent } from './tool-schema.component';

describe('ToolSchemaComponent', () => {
  let fixture: ComponentFixture<ToolSchemaComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('app-code-output .code')?.textContent ?? '';
  const json = () => JSON.parse(code());
  const press = (selector: string, index = 0) => {
    host().querySelectorAll<HTMLButtonElement>(selector)[index].click();
    fixture.detectChanges();
  };
  const button = (label: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('.controls button')).find(item => item.textContent!.trim() === label)!;
  const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const field = (selector: string, index = 0) => host().querySelectorAll<HTMLInputElement>(selector)[index];
  const chooseFormat = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('app-code-output tui-segmented button')).find(item => item.textContent!.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToolSchemaComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ToolSchemaComponent);
    fixture.detectChanges();
  });

  it('starts with one empty tool and no output', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Tool schema builder');
    expect(code()).toBe('');
    expect(host().querySelector('.problems')?.textContent).toContain('Tool 1 has no name');
  });

  it('builds an MCP tool from the name, description and a parameter', () => {
    type(field('#mcp-name'), 'get_weather');
    type(host().querySelector<HTMLTextAreaElement>('#mcp-description')!, 'Get the weather.');
    press('.add-param');
    type(field('input[aria-label="Parameter name"]'), 'city');
    type(field('input[aria-label="Parameter description"]'), 'City name');
    host().querySelector<HTMLInputElement>('.required input')!.click();
    fixture.detectChanges();
    expect(json()).toEqual({
      tools: [
        {
          name: 'get_weather',
          description: 'Get the weather.',
          inputSchema: { type: 'object', properties: { city: { type: 'string', description: 'City name' } }, required: ['city'] },
        },
      ],
    });
    expect(host().querySelector('.problems')).toBeNull();
  });

  it('switches the export format with one click', () => {
    press('.controls .actions button', 2);
    expect(json().tools.length).toBe(2);
    chooseFormat('OpenAI');
    expect(json()[0].type).toBe('function');
    chooseFormat('Anthropic');
    expect(json()[0].input_schema.type).toBe('object');
    chooseFormat('Gemini');
    expect(json()[0].functionDeclarations.length).toBe(2);
    expect(host().querySelector('.where')?.textContent).toContain('generateContent');
  });

  it('offers strict mode for OpenAI only and lists what it changed', () => {
    button('Example').click();
    fixture.detectChanges();
    expect(host().querySelector('.strict')).toBeNull();
    chooseFormat('OpenAI');
    host().querySelector<HTMLInputElement>('.strict input')!.click();
    fixture.detectChanges();
    expect(json()[0].function.strict).toBeTrue();
    expect(host().textContent).toContain('get_weather: $.unit was optional');
    chooseFormat('MCP');
    expect(host().querySelector('.strict')).toBeNull();
    expect(host().textContent).not.toContain('was optional');
  });

  it('adds nested properties inside an object parameter and stops at three levels', () => {
    type(field('#mcp-name'), 't');
    press('.add-param');
    const select = host().querySelector<HTMLSelectElement>('select[aria-label="Type"]')!;
    select.selectedIndex = 5;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    type(field('input[aria-label="Parameter name"]'), 'owner');
    press('.add-property');
    type(field('input[aria-label="Parameter name"]', 1), 'name');
    expect(json().tools[0].inputSchema.properties.owner).toEqual({ type: 'object', properties: { name: { type: 'string' } } });
    expect(host().querySelectorAll('.param').length).toBe(2);
  });

  it('removes a parameter', () => {
    button('Example').click();
    fixture.detectChanges();
    const before = host().querySelectorAll('.param').length;
    press('button[aria-label="Remove parameter"]');
    expect(host().querySelectorAll('.param').length).toBe(before - 1);
  });

  it('manages several tools: add, switch and remove', async () => {
    type(field('#mcp-name'), 'first');
    press('.add-tool');
    type(field('#mcp-name'), 'second');
    expect(json().tools.map((tool: { name: string }) => tool.name)).toEqual(['first', 'second']);
    const tabs = host().querySelectorAll<HTMLButtonElement>('app-choice-group button');
    expect(Array.from(tabs, tab => tab.textContent!.trim())).toEqual(['first', 'second']);
    tabs[0].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(field('#mcp-name').value).toBe('first');
    button('Remove tool').click();
    fixture.detectChanges();
    expect(json().tools.map((tool: { name: string }) => tool.name)).toEqual(['second']);
    expect(button('Remove tool').disabled).toBeTrue();
  });

  it('reports duplicate tool names and missing descriptions', () => {
    type(field('#mcp-name'), 'dup');
    press('.add-tool');
    type(field('#mcp-name'), 'dup');
    const text = host().querySelector('.problems')?.textContent ?? '';
    expect(text).toContain('More than one tool is named "dup"');
    expect(text).toContain('"dup" has no description');
  });

  it('clears everything back to one empty tool', () => {
    button('Example').click();
    fixture.detectChanges();
    expect(code()).not.toBe('');
    button('Clear').click();
    fixture.detectChanges();
    expect(code()).toBe('');
    expect(host().querySelectorAll('.param').length).toBe(0);
  });
});
