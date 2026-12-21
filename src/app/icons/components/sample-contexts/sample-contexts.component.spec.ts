import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CatalogEntry } from '../../models/catalog';
import { SampleContextsComponent } from './sample-contexts.component';

const base = { collectionId: 'c', collectionName: 'C', libraryName: 'C', category: 'all', copyFormats: [] };
const entries: Record<string, CatalogEntry> = {
  'inline-svg': {
    ...base,
    id: 'lucide:house',
    name: 'house',
    ligature: 'house',
    renderer: { kind: 'inline-svg', value: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>' }
  },
  'font-class': {
    ...base,
    id: 'fa:fa-home',
    name: 'home',
    ligature: 'fa-home',
    renderer: { kind: 'font-class', value: 'fa-home' }
  },
  ligature: {
    ...base,
    id: 'material:home',
    name: 'home',
    ligature: 'home',
    renderer: { kind: 'ligature', value: 'home' }
  }
};

// Light/dark values copied from src/themes/taiga-brand.css and the Taiga defaults it builds on. Translucent Taiga text
// colors are written as the opaque color they produce on the page background, so the check measures what a user sees.
const THEME_TOKENS = `
  html { --tui-text-action:#9a5f17; --tui-text-primary-on-accent-1:#ffffff; --tui-text-primary:#1b1f3b;
    --tui-text-secondary:#5b5e72; --tui-background-elevation-1:#ffffff; --tui-background-base:#f5f6f8;
    --tui-background-base-alt:#eceef2; --tui-border-normal:#dcdee3; }
  html.dark-theme { --tui-text-action:#d4a15f; --tui-text-primary-on-accent-1:#1a1208; --tui-text-primary:#f4f6f8;
    --tui-text-secondary:#b7bec8; --tui-background-elevation-1:#12151a; --tui-background-base:#0d0f12;
    --tui-background-base-alt:#181c22; --tui-border-normal:#2a2e35; }
`;
function channels(css: string): number[] {
  const match = css.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Unparseable colour: ${css}`);
  return match[1].split(',').slice(0, 3).map(part => parseFloat(part));
}

function luminance(css: string): number {
  const [r, g, b] = channels(css).map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('SampleContextsComponent', () => {
  let fixture: ComponentFixture<SampleContextsComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  function render(entry: CatalogEntry) {
    fixture = TestBed.createComponent(SampleContextsComponent);
    fixture.componentRef.setInput('entry', entry);
    fixture.detectChanges();
  }

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [SampleContextsComponent],
      providers: [provideTranslateService()]
    }).compileComponents()
  );

  for (const kind of Object.keys(entries)) {
    it(`renders the ${kind} entry in a button, a navigation item and a list row`, () => {
      render(entries[kind]);
      const contexts = Array.from(host().querySelectorAll('.sample')).map(el => el.getAttribute('data-context'));
      expect(contexts).toEqual(['button', 'navigation', 'list-row']);
      for (const selector of ['.sample-button', '.sample-nav', '.sample-row']) {
        const surface = host().querySelector(selector)!;
        expect(surface.querySelector('app-icon-glyph')).not.toBeNull();
        expect(surface.textContent).toContain(entries[kind].name);
      }
      expect(host().querySelector('.sample-row .sample-secondary')).not.toBeNull();
      const glyphs = host().querySelectorAll('app-icon-glyph');
      expect(glyphs.length).toBe(3);
      if (kind === 'inline-svg') expect(host().querySelectorAll('.glyph-svg svg').length).toBe(3);
      if (kind === 'font-class') expect(host().querySelectorAll('i.fa.fa-home').length).toBe(3);
      if (kind === 'ligature') expect(host().querySelectorAll('i.material-icons').length).toBe(3);
    });
  }

  it('exposes a labelled region and keeps the previews static and hidden from assistive tech', () => {
    render(entries['inline-svg']);
    const region = host().querySelector('section')!;
    expect(region.hasAttribute('aria-label')).toBeTrue();
    const stages = host().querySelectorAll('.sample-stage');
    expect(stages.length).toBe(3);
    stages.forEach(stage => {
      expect(stage.getAttribute('aria-hidden')).toBe('true');
      expect(stage.querySelector('button, a, input, [tabindex]')).toBeNull();
    });
  });

  describe('theme contrast', () => {
    let style: HTMLStyleElement;
    beforeEach(() => {
      style = document.createElement('style');
      style.textContent = THEME_TOKENS;
      document.head.appendChild(style);
    });
    afterEach(() => {
      style.remove();
      document.documentElement.classList.remove('dark-theme');
    });

    for (const theme of ['light', 'dark']) {
      it(`keeps text at 4.5:1 and glyphs at 3:1 against each surface in the ${theme} theme`, () => {
        document.documentElement.classList.toggle('dark-theme', theme === 'dark');
        render(entries['ligature']);
        document.body.appendChild(host());
        const surfaces: [string, string][] = [
          ['.sample-button', '.sample-button .sample-text'],
          ['.sample-nav', '.sample-nav .sample-text'],
          ['.sample-row', '.sample-row .sample-text'],
          ['.sample-row', '.sample-row .sample-secondary']
        ];
        for (const [surfaceSel, textSel] of surfaces) {
          const background = getComputedStyle(host().querySelector(surfaceSel)!).backgroundColor;
          const text = getComputedStyle(host().querySelector(textSel)!).color;
          expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
        }
        for (const surfaceSel of ['.sample-button', '.sample-nav', '.sample-row']) {
          const surface = host().querySelector(surfaceSel)!;
          const glyph = getComputedStyle(surface.querySelector('app-icon-glyph')!).color;
          expect(contrast(glyph, getComputedStyle(surface).backgroundColor)).toBeGreaterThanOrEqual(3);
        }
        host().remove();
      });
    }
  });
});
