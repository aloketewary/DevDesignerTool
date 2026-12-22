import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { UtilService } from '../../../shared/services/util.service';
import { CODE_LANGUAGES } from '../../utils/json-to-code';
import { TextToolsComponent } from './text-tools.component';

describe('TextToolsComponent', () => {
  let fixture: ComponentFixture<TextToolsComponent>;
  const host = (): HTMLElement => fixture.nativeElement;

  async function create(tool: string, base: 'text' | 'json' = 'text'): Promise<void> {
    const tools =
      base === 'json'
        ? ['format', 'compare', 'schema', 'code', 'yaml']
        : ['separator', 'lines', 'base64', 'url', 'sql', 'uuid', 'hash', 'jwt', 'time', 'cron', 'regex', 'urlparts', 'curl', 'numbers', 'chmod'];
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
    expect(host().querySelectorAll('.regex-view mark').length).toBe(2);
    expect(host().querySelectorAll('.regex-match').length).toBe(2);
    const first = host().querySelector('.regex-match')!;
    expect(first.querySelector('.regex-text-value')!.textContent).toBe('1a');
    expect(first.querySelector('.regex-groups')!.textContent).toContain('letter');
    expect(first.querySelector('.regex-groups')!.textContent).toContain('a');
  });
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

  it('shows only the output pane, with no arrows, for UUID', async () => {
    await create('uuid');
    expect(host().querySelectorAll('.io-track--panes > .io').length).toBe(1);
    expect(host().querySelector('.pane-nav')).toBeNull();
  });
});
