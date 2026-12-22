import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolInputService } from '../../../shared/services/tool-input.service';
import { EnvFileComponent } from './env-file.component';

describe('EnvFileComponent', () => {
  let fixture: ComponentFixture<EnvFileComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const codes = () => Array.from(host().querySelectorAll('.code')).map(item => item.textContent?.trim());
  const status = () => host().querySelector('[role="status"]')?.textContent?.replace(/\s+/g, ' ').trim();
  const type = async (id: string, value: string) => {
    const area = host().querySelector<HTMLTextAreaElement>(`#${id}`)!;
    area.value = value;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const toggle = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Format options"] button')).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };
  const mode = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Tool"] button')).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };
  const spans = (item: Element | null) => Array.from(item?.querySelectorAll('span') ?? []).map(span => span.textContent?.trim()).join(' ');
  const keys = (kind: string) => Array.from(host().querySelectorAll(`.result[data-kind="${kind}"] .keys li`)).map(item => item.textContent?.trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnvFileComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(EnvFileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('formats the sample and lists what it found', () => {
    expect(host().querySelector('h1')?.textContent).toBe('.env formatter and compare');
    expect(code()).toContain('DB_HOST=localhost');
    expect(code()).toContain('GREETING="hello world"');
    expect(code()).not.toContain('DB_PORT=5432');
    const issues = Array.from(host().querySelectorAll('.issue')).map(item => spans(item));
    expect(issues).toContain('Warning Line 3 Remove the space before "=" in DB_HOST.');
    expect(issues.some(item => item?.includes('DB_PORT is already set on line 2'))).toBeTrue();
    expect(status()).toBe('7 entries.');
  });

  it('sorts and groups when switched on, and only offers grouping with sorting', async () => {
    await type('env-input', 'DB_HOST=1\nAPI_KEY=2\nDB_PORT=3');
    const group = Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Format options"] button')).find(button => button.textContent?.trim() === 'Group by prefix')!;
    expect(group.disabled).toBeTrue();
    toggle('Sort A to Z');
    expect(group.disabled).toBeFalse();
    expect(code()).toBe('API_KEY=2\nDB_HOST=1\nDB_PORT=3');
    toggle('Group by prefix');
    expect(code()).toBe('API_KEY=2\n\nDB_HOST=1\nDB_PORT=3');
  });

  it('removes comments and export on request', async () => {
    await type('env-input', '# note\nexport A=1 # inline');
    expect(code()).toBe('# note\nexport A=1 # inline');
    toggle('Keep comments');
    toggle('Remove "export"');
    expect(code()).toBe('A=1');
  });

  it('shows an error for a line that is not valid', async () => {
    await type('env-input', 'A=1\nbroken');
    const issue = host().querySelector('.issue[data-level="error"]');
    expect(spans(issue)).toContain('Error Line 2 Expected KEY=value');
  });

  it('shows no output for an empty file', async () => {
    await type('env-input', '');
    expect(host().querySelector('app-code-output')).toBeNull();
  });

  describe('compare', () => {
    beforeEach(() => mode('Compare with .env.example'));

    it('lists the missing, empty and extra names of the sample', () => {
      expect(keys('missing')).toEqual(['DB_HOST', 'DB_PORT']);
      expect(keys('empty')).toEqual(['API_KEY']);
      expect(keys('extra')).toEqual(['DEBUG']);
      expect(status()).toBe('2 missing, 1 empty, 1 not in the example. Names in both: 2.');
    });

    it('gives the .env with the missing names added', () => {
      expect(code()).toBe('API_URL=http://localhost:3000\nAPI_KEY=\nDEBUG=true\n\n# Added from .env.example\nDB_HOST=localhost\nDB_PORT=5432');
    });

    it('reports when the files agree, and offers no patched file', async () => {
      await type('env-local', 'A=1\nB=2');
      await type('env-example', 'A=x\nB=y');
      expect(status()).toBe('Every name in .env.example is set in .env, and .env has nothing extra. Names in both: 2.');
      expect(codes()).toEqual([]);
    });

    it('asks for both files when they are empty', async () => {
      await type('env-local', '');
      await type('env-example', '');
      expect(host().textContent).toContain('Paste both files to compare them.');
    });

    it('names the file that has an invalid line', async () => {
      await type('env-example', 'A=1\nbad line');
      expect(host().querySelector('[role="alert"]')?.textContent).toContain('.env.example line 2: Expected KEY=value');
    });
  });

  it('takes a file sent from a suggestion and switches to the formatter', async () => {
    mode('Compare with .env.example');
    TestBed.inject(ToolInputService).send('/devops/env', { text: 'B = 2\nA=1' });
    TestBed.tick();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host().querySelector('#env-input')).not.toBeNull();
    expect(code()).toBe('B=2\nA=1');
  });
});
