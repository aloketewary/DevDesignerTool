import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga, TuiRoot } from '@taiga-ui/core';
import { of } from 'rxjs';
import { PasteHintService } from '../../../shared/services/paste-hint.service';
import { ToolInputService } from '../../../shared/services/tool-input.service';
import { UtilService } from '../../../shared/services/util.service';
import { CODE_LANGUAGES } from '../../utils/json-to-code';
import { TextToolsComponent } from './text-tools.component';

/** Taiga dropdowns open into the page's `tui-root`, so a spec that opens one mounts the tool inside it. */
@Component({ imports: [TuiRoot, TextToolsComponent], template: '<tui-root><app-text-tools /></tui-root>' })
class RootHostComponent { }

describe('TextToolsComponent', () => {
  let fixture: ComponentFixture<TextToolsComponent>;
  let instance: TextToolsComponent;
  const host = (): HTMLElement => fixture.nativeElement;

  async function create(tool: string, base: 'text' | 'json' | 'ai' = 'text', beforeCreate?: () => void, inRoot = false): Promise<void> {
    const tools =
      base === 'json'
        ? ['format', 'compare', 'schema', 'openapi', 'code', 'yaml', 'mock']
        : base === 'ai'
          ? ['tokens']
          : ['separator', 'lines', 'base64', 'url', 'sql', 'uuid', 'hash', 'jwt', 'time', 'cron', 'regex', 'urlparts', 'curl', 'numbers', 'chmod'];
    await TestBed.configureTestingModule({
      imports: [TextToolsComponent, RootHostComponent],
      providers: [
        provideRouter([]),
        provideTaiga(),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ tool })), data: of({ base, tools }) } },
        { provide: UtilService, useValue: { copyMessage: () => undefined, showMessage: () => undefined } },
      ],
    }).compileComponents();
    beforeCreate?.();
    if (inRoot) {
      const wrapper = TestBed.createComponent(RootHostComponent);
      wrapper.detectChanges();
      fixture = wrapper as unknown as ComponentFixture<TextToolsComponent>;
      instance = wrapper.debugElement.query(By.directive(TextToolsComponent)).componentInstance;
      return;
    }
    fixture = TestBed.createComponent(TextToolsComponent);
    instance = fixture.componentInstance;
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

  it('explains a cron expression and lists its next runs', async () => {
    await create('cron');
    type('#text-input', '30 9 * * 1-5');
    const lines = output().split('\n');
    expect(lines[0]).toBe('At 09:30, on Monday through Friday');
    expect(lines.length).toBe(13);
    expect(lines[4]).toMatch(/^\d{4}-\d{2}-\d{2} (Mon|Tue|Wed|Thu|Fri) 09:30$/);
  });
  it('shows which cron field is wrong', async () => {
    await create('cron');
    type('#text-input', '61 * * * *');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('Minute: 61 is outside 0-59.');
  });
  it('fills the input from a cron example', async () => {
    await create('cron');
    host().querySelector<HTMLButtonElement>('.segments button:not([aria-pressed])')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('*/5 * * * *');
    expect(output().split('\n')[0]).toBe('Every 5 minutes');
  });
  it('builds and explains an AWS EventBridge cron expression', async () => {
    await create('cron');
    const format = host().querySelector<HTMLSelectElement>('#cron-format')!;
    format.selectedIndex = 1;
    format.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('* * * * ? *');
    type('#text-input', '0 18 ? * MON-FRI *');
    expect(output().split('\n')[0]).toBe('At 18:00, on Monday through Friday');
    type('#text-input', '0 18 * * * *');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('one of them must be "?"');
  });
  it('turns JSON into TypeScript, then Go when the language changes', async () => {
    await create('code', 'json');
    type('#text-input', '{"id":1}');
    expect(output()).toBe('export interface Root {\n  id: number;\n}');
    fixture.componentInstance.pickLanguage(CODE_LANGUAGES.find(option => option.id === 'go')!);
    fixture.detectChanges();
    expect(output()).toBe('type Root struct {\n\tID int64 `json:"id"`\n}');
  });
  it('picks the language from a searchable box and ignores text that is not an option', async () => {
    await create('code', 'json');
    expect(host().querySelector('input#code-language')).not.toBeNull();
    expect(host().querySelectorAll('.code-language .segments button').length).toBe(0);
    type('#text-input', '{"id":1}');
    fixture.componentInstance.pickLanguage('Ru');
    fixture.componentInstance.pickLanguage(null);
    fixture.detectChanges();
    expect(output()).toContain('export interface Root');
    fixture.componentInstance.pickLanguage(CODE_LANGUAGES.find(option => option.id === 'rust')!);
    fixture.detectChanges();
    expect(output()).toContain('pub struct Root');
  });
  it('explains why JSON cannot become a type', async () => {
    await create('code', 'json');
    type('#text-input', '42');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('object');
  });
  it('converts JSON to YAML, and YAML back to JSON when the direction changes', async () => {
    await create('yaml', 'json');
    type('#text-input', '{"a":[1,2]}');
    expect(output()).toBe('a:\n  - 1\n  - 2');
    const toJson = [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(button => button.textContent?.includes('TO_JSON'))!;
    toJson.click();
    fixture.detectChanges();
    type('#text-input', 'a: [1, 2]');
    expect(output()).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
  });
  it('shows the position of a YAML error', async () => {
    await create('yaml', 'json');
    host().querySelectorAll<HTMLButtonElement>('.segments button')[1].click();
    fixture.detectChanges();
    type('#text-input', 'a: 1\n  b: 2');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('(2:4)');
  });
  it('makes mock records from a schema, and shows a bad schema as an error', async () => {
    await create('mock', 'json');
    await fixture.whenStable();
    type('#text-input', '{"type":"object","required":["email"],"properties":{"email":{"type":"string","format":"email"}}}');
    const records = JSON.parse(output()) as { email: string }[];
    expect(records.length).toBe(10);
    expect(records[0].email).toContain('@');
    type('#text-input', '{');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('not valid JSON');
  });
  it('fills the Users example and gives the same records for the same seed', async () => {
    await create('mock', 'json');
    await fixture.whenStable();
    const example = [...host().querySelectorAll<HTMLButtonElement>('.options button')].find(button => button.textContent?.includes('MOCK.EXAMPLE'))!;
    example.click();
    fixture.detectChanges();
    const first = output();
    expect(JSON.parse(first)[0].email).toContain('@');
    example.click();
    fixture.detectChanges();
    expect(output()).toBe(first);
  });
  it('fills in the first sample from the spec and lets the user pick another', async () => {
    await create('openapi', 'json');
    await fixture.whenStable();
    const example = [...host().querySelectorAll<HTMLButtonElement>('.options button')].find(button => button.textContent?.includes('OPENAPI.EXAMPLE'))!;
    example.click();
    await new Promise(resolve => setTimeout(resolve, 200));
    fixture.detectChanges();
    const body = (): string => host().querySelector<HTMLTextAreaElement>('#text-right')!.value;
    await fixture.whenStable();
    expect(JSON.parse(body())).toEqual({ email: 'ada@example.com', age: 36, role: 'editor' });
    expect(host().querySelector('.schema-issue')).toBeNull();
    const select = host().querySelector<HTMLSelectElement>('#openapi-example')!;
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 200));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(JSON.parse(body()).age).toBe(16);
    expect([...host().querySelectorAll('.schema-path')].map(node => node.textContent)).toEqual(['$.email', '$.age']);
  });
  it('keeps a body the user typed when the target changes', async () => {
    await create('openapi', 'json');
    await fixture.whenStable();
    [...host().querySelectorAll<HTMLButtonElement>('.options button')].find(button => button.textContent?.includes('OPENAPI.EXAMPLE'))!.click();
    await new Promise(resolve => setTimeout(resolve, 200));
    fixture.detectChanges();
    type('#text-right', '{"mine": true}');
    [...host().querySelectorAll<HTMLButtonElement>('.segments button')][1].click();
    await new Promise(resolve => setTimeout(resolve, 200));
    fixture.detectChanges();
    expect(host().querySelector<HTMLTextAreaElement>('#text-right')!.value).toBe('{"mine": true}');
  });
  it('shows a spec that cannot be read', async () => {
    await create('openapi', 'json');
    await fixture.whenStable();
    type('#text-input', '{"info": {}}');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('Not an OpenAPI');
  });
  it('titles each page with its own tool and has no tab strip', async () => {
    await create('format', 'json');
    expect(host().querySelector('h1')?.textContent).toBe('TEXT.TOOL.format');
    expect(host().querySelector('app-tool-tabs')).toBeNull();
  });
  it('titles a text page with its tool name', async () => {
    await create('cron');
    expect(host().querySelector('h1')?.textContent).toBe('TEXT.TOOL.cron');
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
    expect(host().querySelector('h1')?.textContent).toBe('TEXT.TOOL.separator');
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

  const button = (label: string): HTMLButtonElement =>
    [...host().querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.textContent?.trim() === label)!;
  const rows = (kind?: string): NodeListOf<HTMLElement> =>
    host().querySelectorAll<HTMLElement>(kind ? `.diff-row[data-kind="${kind}"]` : '.diff-row');
  it('shows the changed value highlighted on both sides of an aligned view', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{"a":2}');
    const changed = rows('changed');
    expect(changed.length).toBe(1);
    const marks = changed[0].querySelectorAll('mark');
    expect([...marks].map(mark => mark.textContent)).toEqual(['1', '2']);
    expect(host().querySelector('.diff-summary')!.textContent).toContain('TEXT.COMPARE.N_CHANGED');
  });
  it('lays out two inputs and one full-width result instead of the pane track', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{"a":2}');
    expect(host().querySelectorAll('.compare-inputs textarea').length).toBe(2);
    expect(host().querySelector('.io-track--panes')).toBeNull();
    expect(host().querySelector('#text-output')).toBeNull();
  });
  it('leaves a blank on the side that lacks a line', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1,"b":2}');
    type('#text-right', '{"a":1}');
    const removed = rows('removed');
    expect(removed.length).toBe(1);
    expect(removed[0].querySelector('.diff-code--right')!.textContent!.trim()).toBe('');
    expect(removed[0].querySelector('.diff-code--left')!.textContent).toContain('"b": 2');
  });
  it('says when the documents are the same', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1,"b":2}');
    type('#text-right', '{"b":2,"a":1}');
    expect(host().querySelector('.diff-same')).not.toBeNull();
    expect(rows('changed').length + rows('added').length + rows('removed').length).toBe(0);
  });
  it('shows which side has invalid JSON and no result', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{bad');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('TEXT.COMPARE.RIGHT');
    expect(host().querySelector('.diff')).toBeNull();
  });
  it('ignores array order when asked', async () => {
    await create('compare', 'json');
    type('#text-input', '["a","b"]');
    type('#text-right', '["b","a"]');
    expect(rows('changed').length + rows('added').length + rows('removed').length).toBeGreaterThan(0);
    button('TEXT.YES').click();
    fixture.detectChanges();
    expect(host().querySelector('.diff-same')).not.toBeNull();
  });
  it('folds unchanged rows when only differences are shown', async () => {
    await create('compare', 'json');
    const doc = (value: number): string => JSON.stringify(Object.fromEntries([...Array(20).keys()].map(i => [`k${i}`, i === 10 ? value : i])));
    type('#text-input', doc(0));
    type('#text-right', doc(1));
    expect(host().querySelector('.diff-fold')).toBeNull();
    const all = rows().length;
    [...host().querySelectorAll<HTMLButtonElement>('.segments button')].filter(candidate => candidate.textContent?.trim() === 'TEXT.YES')[1].click();
    fixture.detectChanges();
    expect(host().querySelectorAll('.diff-fold').length).toBe(2);
    expect(rows().length).toBeLessThan(all);
  });
  it('steps through the changes with Next and Previous', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1,"b":2,"c":3}');
    type('#text-right', '{"a":9,"b":2,"c":8}');
    expect(host().querySelectorAll('[data-block]').length).toBe(2);
    button('TEXT.COMPARE.NEXT').click();
    fixture.detectChanges();
    expect(host().querySelectorAll('.diff-row--current').length).toBe(1);
    button('TEXT.COMPARE.NEXT').click();
    button('TEXT.COMPARE.NEXT').click();
    fixture.detectChanges();
    expect(host().querySelector('.diff-row--current')!.getAttribute('data-block')).toBe('1');
    button('TEXT.COMPARE.PREVIOUS').click();
    fixture.detectChanges();
    expect(host().querySelector('.diff-row--current')!.getAttribute('data-block')).toBe('2');
  });
  it('swaps the two sides', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{"a":2}');
    button('TEXT.COMPARE.SWAP').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('{"a":2}');
    const marks = rows('changed')[0].querySelectorAll('mark');
    expect([...marks].map(mark => mark.textContent)).toEqual(['2', '1']);
  });
  it('formats both inputs', async () => {
    await create('compare', 'json');
    type('#text-input', '{"a":1}');
    type('#text-right', '{bad');
    button('TEXT.COMPARE.FORMAT_BOTH').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('{\n  "a": 1\n}');
    expect(host().querySelector<HTMLTextAreaElement>('#text-right')!.value).toBe('{bad');
  });
  it('hides and shows the inputs', async () => {
    await create('compare', 'json');
    button('TEXT.COMPARE.HIDE_INPUTS').click();
    fixture.detectChanges();
    expect(host().querySelector('.compare-inputs')).toBeNull();
    button('TEXT.COMPARE.SHOW_INPUTS').click();
    fixture.detectChanges();
    expect(host().querySelector('.compare-inputs')).not.toBeNull();
  });
  it('puts the input and output panes in one horizontal track on the JSON format tool', async () => {
    await create('format', 'json');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(2);
    expect(host().querySelector('.pane-nav')).not.toBeNull();
  });
  async function settle(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 150));
    fixture.detectChanges();
    await fixture.whenStable();
  }
  it('highlights regex matches and lists their groups', async () => {
    await create('regex');
    type('.regex-line input', '(\\d)(?<letter>[a-z])');
    type('#text-input', '1a 2b');
    await settle();
    // Each match is cut at its two capture groups, and each group has its own color.
    expect(host().querySelectorAll('.regex-view mark').length).toBe(4);
    const marks = host().querySelectorAll('.regex-view mark');
    expect(marks[0].classList.contains('g0')).toBeTrue();
    expect(marks[1].classList.contains('g1')).toBeTrue();
    expect(host().querySelectorAll('.regex-match').length).toBe(2);
    const first = host().querySelector('.regex-match')!;
    expect(first.querySelector('.regex-text-value')!.textContent).toBe('1a');
    expect(first.querySelector('.regex-groups')!.textContent).toContain('letter');
    expect(first.querySelector('.regex-groups')!.textContent).toContain('a');
  });
  it('explains the pattern and warns about nested repeats', async () => {
    await create('regex');
    type('.regex-line input', '(a+)+$');
    await settle();
    const steps = [...host().querySelectorAll('.rx-step__text')].map(step => step.textContent!.trim());
    expect(steps[0]).toBe('Capture group 1, repeated one or more times, as many as possible:');
    expect(host().querySelector('.rx-risk--high')).not.toBeNull();
    expect(host().querySelector('.rx-finding__source')!.textContent).toBe('(a+)+');
    type('.regex-line input', '(\\d+)-(\\d+)');
    await settle();
    expect(host().querySelector('.rx-risk')).toBeNull();
    expect(host().querySelector('.rx-ok')).not.toBeNull();
    expect(host().querySelectorAll('.rx-legend__item').length).toBe(2);
  });
  it('fills the sample text with a preset only when the box is empty or holds the last sample', async () => {
    await create('regex');
    const presets = (): HTMLButtonElement[] => [...host().querySelectorAll<HTMLButtonElement>('.segments button')];
    const press = async (label: string): Promise<void> => {
      presets().find(candidate => candidate.textContent?.includes(label))!.click();
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const box = (): string => host().querySelector<HTMLTextAreaElement>('#text-input')!.value;
    await press('EX_semver');
    expect(box()).toContain('1.10.0-beta.2');
    await press('EX_ipv4');
    expect(box()).toContain('192.168.0.1');
    type('#text-input', 'my own text');
    await press('EX_uuid');
    expect(box()).toBe('my own text');
  });
  it('names the part of the pattern behind a run that was stopped', async () => {
    await create('regex');
    type('.regex-line input', '^(a+)+$');
    type('#text-input', `${'a'.repeat(40)}!`);
    await new Promise(resolve => setTimeout(resolve, 2200));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('TEXT.REGEX.TIMEOUT');
    const cause = host().querySelector('.regex-stuck')!;
    expect(cause.querySelector('code')!.textContent).toBe('(a+)+');
    expect(cause.textContent).toContain('sits inside the repeat');
  }, 10000);
  it('shows the engine message for an invalid pattern', async () => {
    await create('regex');
    type('.regex-line input', '(');
    type('#text-input', 'abc');
    await settle();
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('Invalid regular expression');
  });
  it('turns a flag on and off', async () => {
    await create('regex');
    type('.regex-line input', 'abc');
    type('#text-input', 'ABC');
    await settle();
    expect(host().querySelectorAll('.regex-match').length).toBe(0);
    const flag = [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(candidate => candidate.textContent?.trim() === 'i')!;
    flag.click();
    fixture.detectChanges();
    await settle();
    expect(flag.getAttribute('aria-pressed')).toBe('true');
    expect(host().querySelectorAll('.regex-match').length).toBe(1);
  });
  it('shows the text after a replacement', async () => {
    await create('regex');
    type('.regex-line input', '(\\w)(\\d)');
    type('#text-input', 'a1 b2');
    const replace = host().querySelectorAll<HTMLInputElement>('.regex input')[1];
    replace.value = '$2$1';
    replace.dispatchEvent(new Event('input'));
    await settle();
    const views = host().querySelectorAll('.regex-view');
    expect(views[views.length - 1].textContent).toBe('1a 2b');
  });
  it('fills the pattern from an example', async () => {
    await create('regex');
    const example = [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(candidate => candidate.textContent?.includes('EX_uuid'))!;
    example.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLInputElement>('.regex-line input')!.value).toContain('[0-9a-f]{8}');
  });
  it('formats SQL and can compact it to one line', async () => {
    await create('sql');
    type('#text-input', 'select id, name from users where active = 1');
    expect(output()).toBe('SELECT\n  id,\n  name\nFROM users\nWHERE active = 1');
    [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(candidate => candidate.textContent?.includes('TEXT.SQL.COMPACT'))!.click();
    fixture.detectChanges();
    expect(output()).toBe('SELECT id, name FROM users WHERE active = 1');
  });
  it('turns a cURL command into code and switches the language', async () => {
    await create('curl');
    type('#text-input', "curl -X POST https://x.io/a -d 'k=v'");
    expect(output()).toContain("fetch('https://x.io/a'");
    [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(candidate => candidate.textContent?.includes('Python'))!.click();
    fixture.detectChanges();
    expect(output()).toContain('requests.post(');
  });
  it('shows a message for a command with no URL', async () => {
    await create('curl');
    type('#text-input', 'curl -X POST');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('No URL found');
  });
  it('splits a URL into parts', async () => {
    await create('urlparts');
    type('#text-input', 'https://example.com:8080/a?x=1&y=a%20b#top');
    expect(output()).toContain('Host:');
    expect(output()).toContain('y = a b');
    type('#text-input', 'http://');
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
  });
  it('converts a number between bases, and explains a bad one', async () => {
    await create('numbers');
    type('#text-input', '255');
    expect(output()).toContain('Hex:      0xff');
    expect(output()).toContain('Binary:   0b11111111');
    type('#text-input', '12z');
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('is not a base 10 number');
  });
  it('describes a file mode and keeps the boxes in step with the input', async () => {
    await create('chmod');
    type('#text-input', '755');
    expect(output()).toContain('Letters:   rwxr-xr-x');
    const boxes = (): HTMLInputElement[] => [...host().querySelectorAll<HTMLInputElement>('.chmod-grid .chmod-box')];
    expect(boxes().length).toBe(9);
    expect(boxes().filter(box => box.checked).length).toBe(7);
    boxes()[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('555');
    fixture.detectChanges();
    expect(output()).toContain('Letters:   r-xr-xr-x');
  });
  it('builds a mode from the boxes when the input is empty', async () => {
    await create('chmod');
    host().querySelectorAll<HTMLInputElement>('.chmod-grid .chmod-box')[0].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#text-input')!.value).toBe('400');
  });
  it('hashes with the chosen algorithm, and signs with a key', async () => {
    await create('hash');
    type('#text-input', 'abc');
    await settle();
    expect(output()).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    [...host().querySelectorAll<HTMLButtonElement>('.segments button')].find(candidate => candidate.textContent?.trim() === 'SHA-1')!.click();
    fixture.detectChanges();
    await settle();
    expect(output()).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    const key = host().querySelector<HTMLInputElement>('.options tui-textfield input')!;
    key.value = 'key';
    key.dispatchEvent(new Event('input'));
    await settle();
    expect(output()).not.toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(output().length).toBe(40);
  });
  it('lists the problems of data that does not match a schema', async () => {
    await create('schema', 'json');
    type('#text-input', '{"type":"object","required":["id"],"properties":{"id":{"type":"integer"}}}');
    type('#text-right', '{"id":"1"}');
    await settle();
    expect(host().querySelectorAll('.schema-issue').length).toBe(1);
    expect(host().querySelector('.schema-path')!.textContent).toBe('$.id');
    type('#text-right', '{"id":1}');
    await settle();
    expect(host().querySelector('.diff-same')).not.toBeNull();
    expect(host().querySelectorAll('.schema-issue').length).toBe(0);
  });
  it('says which side of the schema check is not JSON', async () => {
    await create('schema', 'json');
    type('#text-input', '{bad');
    type('#text-right', '{}');
    await settle();
    expect(host().querySelector('[role="alert"]')!.textContent).toContain('TEXT.SCHEMA.SCHEMA');
  });
  it('puts input and output in the pane track on the text tools', async () => {
    await create('separator');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(2);
    expect(host().querySelector('.pane-nav')).not.toBeNull();
  });

  /** Counting waits for typing to pause and loads the vocabulary, so give it longer than the other tools. */
  async function settleTokens(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 700));
    fixture.detectChanges();
    await fixture.whenStable();
  }
  const cell = (row: number, column: number): string =>
    host().querySelectorAll('.tokens-table tbody tr:not(.tokens-provider)')[row].children[column].textContent!.replace(/\s+/g, ' ').trim();
  it('counts tokens and prices them per model', async () => {
    await create('tokens', 'ai');
    expect(host().querySelector('.tokens-table')).toBeNull();
    type('#text-input', 'Hello, world!');
    await settleTokens();
    expect(host().querySelector('.tokens-summary')).not.toBeNull();
    expect(host().querySelectorAll('.tokens-table tbody tr:not(.tokens-provider)').length).toBeGreaterThan(10);
    // The first model is an OpenAI one: exact, so no "~".
    expect(cell(0, 1)).toContain('4');
    expect(cell(0, 1)).not.toContain('~');
    // Claude and Gemini rows are estimates.
    const estimates = Array.from(host().querySelectorAll('.tokens-kind')).filter(kind => !kind.classList.contains('tokens-kind--exact'));
    expect(estimates.length).toBeGreaterThan(0);
    expect(host().querySelector('.tokens-table')!.textContent).toContain('~');
  });
  it('recalculates the cost when the output length changes', async () => {
    await create('tokens', 'ai');
    type('#text-input', 'Hello, world!');
    await settleTokens();
    const before = cell(0, 4);
    const field = host().querySelector<HTMLInputElement>('.options tui-textfield input')!;
    field.value = '100000';
    field.dispatchEvent(new Event('input'));
    await settleTokens();
    expect(cell(0, 4)).not.toBe(before);
  });
  it('tells how many tokens minifying a JSON payload saves', async () => {
    await create('tokens', 'ai');
    type('#text-input', JSON.stringify({ name: 'Ada', tags: ['a', 'b'], nested: { id: 1 } }, null, 4));
    await settleTokens();
    expect(host().querySelector('.tokens-tip')).not.toBeNull();
    type('#text-input', 'plain prompt text');
    await settleTokens();
    expect(host().querySelector('.tokens-tip')).toBeNull();
  });
  it('clears the table when the input is emptied', async () => {
    await create('tokens', 'ai');
    type('#text-input', 'Hello');
    await settleTokens();
    expect(host().querySelector('.tokens-table')).not.toBeNull();
    type('#text-input', '');
    await settleTokens();
    expect(host().querySelector('.tokens-table')).toBeNull();
  });
  it('shows only the output pane, with no arrows, for UUID', async () => {
    await create('uuid');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(1);
    expect(host().querySelector('.pane-nav')).toBeNull();
  });

  describe('suggestions and handed-over text', () => {
    const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const hint = () => host().querySelector('app-detect-hint');
    const paste = async (text: string): Promise<void> => {
      await TestBed.inject(PasteHintService).loadDetector();
      const data = new DataTransfer();
      data.setData('text/plain', text);
      host().querySelector('#text-input')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
    };

    it('suggests the JWT decoder when a token is pasted into another tool', async () => {
      await create('base64');
      expect(hint()).toBeNull();
      await paste(JWT);
      expect(hint()).not.toBeNull();
      expect(hint()!.querySelector('.choices button')!.textContent).toContain('DETECT.OPEN_IN');
    });

    it('does not suggest the tool that is already open', async () => {
      await create('jwt');
      await paste(JWT);
      expect(hint()).toBeNull();
    });

    it('does not suggest the JSON formatter for JSON pasted into a JSON tool, nor anything in the regex tool', async () => {
      await create('schema', 'json');
      await paste('{"a":1}');
      expect(hint()).toBeNull();
      TestBed.resetTestingModule();
      await create('regex');
      await paste(JWT);
      expect(hint()).toBeNull();
    });

    it('opens the suggested tool with the pasted text, and clears the suggestion', async () => {
      await create('base64');
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      await paste(JWT);
      hint()!.querySelector<HTMLButtonElement>('.choices button')!.click();
      fixture.detectChanges();
      expect(navigate).toHaveBeenCalledWith(['/text/jwt'], { queryParams: undefined });
      expect(TestBed.inject(ToolInputService).take('/text/jwt')?.text).toBe(JWT);
      expect(hint()).toBeNull();
    });

    it('closes the suggestion when it is dismissed', async () => {
      await create('base64');
      await paste(JWT);
      hint()!.querySelector<HTMLButtonElement>('button[aria-label="DETECT.DISMISS"]')!.click();
      fixture.detectChanges();
      expect(hint()).toBeNull();
    });

    it('takes text that was sent to the tool before it opened', async () => {
      await create('separator', 'text', () => TestBed.inject(ToolInputService).send('/text/separator', { text: 'a\nb\nc' }));
      fixture.detectChanges();
      expect(output()).toBe('a,b,c');
    });

    it('opens Base64 in decode mode when sent that way', async () => {
      await create('base64', 'text', () => TestBed.inject(ToolInputService).send('/text/base64', { text: 'aGVsbG8=', direction: 'decode' }));
      fixture.detectChanges();
      expect(output()).toBe('hello');
    });

    it('takes text sent while it is open, once', async () => {
      await create('separator');
      TestBed.inject(ToolInputService).send('/text/separator', { text: 'x\ny' });
      TestBed.tick();
      fixture.detectChanges();
      expect(output()).toBe('x,y');
      type('#text-input', 'p\nq');
      TestBed.tick();
      expect(output()).toBe('p,q');
    });

    it('leaves text meant for another tool alone', async () => {
      await create('separator', 'text', () => TestBed.inject(ToolInputService).send('/text/jwt', { text: 'for the jwt tool' }));
      fixture.detectChanges();
      expect(output()).toBe('');
      expect(TestBed.inject(ToolInputService).take('/text/jwt')?.text).toBe('for the jwt tool');
    });
  });

  describe('send to', () => {
    interface Target {
      path: string;
    }
    interface Internals {
      sendOpen: { (): boolean; set(value: boolean): void };
      sendView(): { fits: Target[]; others: Target[] };
      sendTo(target: Target): void;
    }
    const state = () => instance as unknown as Internals;
    const sendButton = () => host().querySelector<HTMLButtonElement>('button.send-to')!;
    const decodeJson = () => create('base64', 'text', () => TestBed.inject(ToolInputService).send('/text/base64', { text: btoa('{"a":1}'), direction: 'decode' }), true);
    const inRoot = (tool: string) => create(tool, 'text', undefined, true);
    const paths = (targets: Target[]) => targets.map(item => item.path);

    /**
     * Renders until `done` is true, so a lazy chunk or an effect has time to finish. It waits on microtasks, not
     * timers: a headless page counts as hidden and throttles chained timers to one a minute.
     * The menu is drawn by Taiga's portal, so these specs wait on the component's own signals, not on that markup.
     */
    const until = async (done: () => boolean, rounds = 200): Promise<void> => {
      for (let i = 0; i < rounds && !done(); i++) {
        fixture.detectChanges();
        TestBed.tick();
        await Promise.resolve();
      }
      fixture.detectChanges();
    };
    const settle = () => until(() => false, 20);

    /** Opens the menu, and waits until the output has been looked at when it is expected to fit a tool. */
    const openMenu = async (expectFit: boolean): Promise<void> => {
      await TestBed.inject(PasteHintService).loadDetector();
      state().sendOpen.set(true);
      await until(() => !expectFit || state().sendView().fits.length > 0);
    };

    it('is off until there is output, and opens a menu once there is', async () => {
      await inRoot('base64');
      expect(sendButton().disabled).toBeTrue();
      type('#text-input', 'hello');
      expect(sendButton().disabled).toBeFalse();
      expect(sendButton().textContent).toContain('TEXT.SEND.LABEL');
      sendButton().click();
      await until(() => state().sendOpen());
      expect(state().sendOpen()).toBeTrue();
    });

    it('puts the tool the output fits first, such as the JSON formatter for decoded JSON', async () => {
      await decodeJson();
      fixture.detectChanges();
      expect(output()).toBe('{"a":1}');
      await openMenu(true);
      const view = state().sendView();
      expect(paths(view.fits)).toEqual(['/json/format']);
      expect(paths(view.others)).not.toContain('/json/format');
      expect(paths(view.others)).not.toContain('/text/base64');
      expect(paths(view.others)).not.toContain('/text/uuid');
      expect(view.others.length).toBeGreaterThan(15);
    });

    it('offers only the other tools when the output fits nothing', async () => {
      await inRoot('separator');
      type('#text-input', 'a\nb');
      await openMenu(false);
      expect(state().sendView().fits).toEqual([]);
      expect(paths(state().sendView().others)).not.toContain('/text/separator');
      expect(paths(state().sendView().others)).toContain('/text/hash');
    });

    it('opens the chosen tool with the output, even across Text and JSON', async () => {
      await decodeJson();
      fixture.detectChanges();
      await openMenu(true);
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      state().sendTo(state().sendView().fits[0]);
      expect(navigate).toHaveBeenCalledWith(['/json/format'], { queryParams: undefined });
      expect(TestBed.inject(ToolInputService).take('/json/format')).toEqual({ text: '{"a":1}', direction: undefined });
      expect(state().sendOpen()).toBeFalse();
    });

    it('can send to a tool the output was not recognised for', async () => {
      await inRoot('separator');
      type('#text-input', 'a\nb');
      await openMenu(false);
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      state().sendTo(state().sendView().others.find(item => item.path === '/text/hash')!);
      expect(navigate).toHaveBeenCalledWith(['/text/hash'], { queryParams: undefined });
      expect(TestBed.inject(ToolInputService).take('/text/hash')?.text).toBe('a,b');
    });

    it('sends a color by address, not as text', async () => {
      await inRoot('lines');
      type('#text-input', '#ff8800');
      await openMenu(true);
      const color = state().sendView().fits.find(item => item.path === '/colors/inspector')!;
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      state().sendTo(color);
      expect(navigate).toHaveBeenCalledWith(['/colors/inspector'], { queryParams: { c: jasmine.stringMatching(/^#ff8800$/i) } });
      expect(TestBed.inject(ToolInputService).take('/colors/inspector')).toBeNull();
    });

    it('looks at the output again each time the menu opens', async () => {
      await decodeJson();
      fixture.detectChanges();
      await openMenu(true);
      expect(paths(state().sendView().fits)).toEqual(['/json/format']);
      state().sendOpen.set(false);
      fixture.detectChanges();
      type('#text-input', 'plain words');
      state().sendOpen.set(true);
      await until(() => state().sendOpen());
      await settle();
      expect(state().sendView().fits).toEqual([]);
    });
  });
});
