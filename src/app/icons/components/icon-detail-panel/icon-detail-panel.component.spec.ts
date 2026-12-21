import { Component, TemplateRef, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CatalogEntry } from '../../models/catalog';
import { IconDetailPanelComponent, IconDetailSlotContext } from './icon-detail-panel.component';

const base = { category: 'all', copyFormats: [] };
const ligatureEntry: CatalogEntry = {
  ...base,
  id: 'material-filled:home',
  collectionId: 'material-filled',
  collectionName: 'Material Filled',
  libraryName: 'Material Icons',
  name: 'home',
  ligature: 'home',
  renderer: { kind: 'ligature', value: 'home' }
};
const svgEntry: CatalogEntry = {
  ...base,
  id: 'lucide:house',
  collectionId: 'lucide',
  collectionName: 'Lucide Icons',
  libraryName: 'Lucide',
  name: 'house',
  ligature: 'house',
  renderer: { kind: 'inline-svg', value: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>' }
};
const fontEntry: CatalogEntry = {
  ...base,
  id: 'fa:fa-home',
  collectionId: 'fa',
  collectionName: 'Font Awesome 4.7',
  libraryName: 'Font Awesome',
  name: 'home',
  ligature: 'fa-home',
  renderer: { kind: 'font-class', value: 'fa-home' }
};

@Component({
  imports: [IconDetailPanelComponent],
  template: `
    <app-icon-detail-panel [entries]="entries" [samplesTemplate]="samples()" [copyTemplate]="copy()" />
    <ng-template #samplesTpl let-entry><span class="test-samples">{{entry.id}}</span></ng-template>
    <ng-template #copyTpl let-entry><span class="test-copy">{{entry.name}}</span></ng-template>
  `
})
class HostComponent {
  entries: readonly CatalogEntry[] = [];
  useSlots = true;
  private readonly samplesTpl = viewChild<TemplateRef<IconDetailSlotContext>>('samplesTpl');
  private readonly copyTpl = viewChild<TemplateRef<IconDetailSlotContext>>('copyTpl');
  samples = () => (this.useSlots ? this.samplesTpl() ?? null : null);
  copy = () => (this.useSlots ? this.copyTpl() ?? null : null);
}

describe('IconDetailPanelComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const host = () => fixture.nativeElement as HTMLElement;
  const columns = () => Array.from(host().querySelectorAll<HTMLElement>('.entry-column'));

  function render(entries: readonly CatalogEntry[], useSlots = true): void {
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.entries = entries;
    fixture.componentInstance.useSlots = useSlots;
    fixture.detectChanges();
    fixture.detectChanges();
  }

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTranslateService()]
    }).compileComponents()
  );

  it('renders nothing for an empty selection', () => {
    render([]);
    expect(host().querySelector('.detail-panel')).toBeNull();
  });

  it('shows name, library and collection for a single entry', () => {
    render([svgEntry]);
    expect(columns().length).toBe(1);
    expect(host().querySelector('.meta-name')?.textContent?.trim()).toBe('house');
    expect(host().querySelector('.meta-library')?.textContent?.trim()).toBe('Lucide');
    expect(host().querySelector('.meta-collection')?.textContent?.trim()).toBe('Lucide Icons');
    expect(host().querySelector('.comparison-note')).toBeNull();
  });

  it('shows two entries side by side with matched glyph sizing and name-match note', () => {
    render([ligatureEntry, fontEntry]);
    expect(columns().length).toBe(2);
    expect(host().querySelector('.detail-panel')?.classList.contains('comparison')).toBeTrue();
    expect(host().querySelector('.name-match')).not.toBeNull();
    const glyphs = Array.from(host().querySelectorAll<HTMLElement>('app-icon-glyph'));
    expect(glyphs.length).toBe(2);
    const [a, b] = glyphs.map(glyph => glyph.getBoundingClientRect());
    expect(a.width).toBe(b.width);
    expect(a.height).toBe(b.height);
    expect(a.width).toBe(64);
    // Side by side: same row, distinct columns.
    const [left, right] = columns().map(column => column.getBoundingClientRect());
    expect(left.top).toBe(right.top);
    expect(right.left).toBeGreaterThan(left.left);
  });

  it('omits the name-match note when compared entries do not share a name', () => {
    render([ligatureEntry, svgEntry]);
    expect(columns().length).toBe(2);
    expect(host().querySelector('.name-match')).toBeNull();
  });

  it('caps the display at two entries', () => {
    render([ligatureEntry, fontEntry, svgEntry]);
    expect(columns().length).toBe(2);
    expect(columns().map(column => column.dataset['entryId'])).toEqual([ligatureEntry.id, fontEntry.id]);
  });

  it('renders every renderer kind through its own glyph', () => {
    render([ligatureEntry, fontEntry]);
    expect(host().querySelector('i.material-icons')?.textContent?.trim()).toBe('home');
    expect(host().querySelector('i.fa.fa-home')).not.toBeNull();
    render([svgEntry]);
    expect(host().querySelector('app-icon-glyph svg path')).not.toBeNull();
  });

  it('labels each glyph with the entry name', () => {
    render([ligatureEntry, svgEntry]);
    const labels = Array.from(host().querySelectorAll('app-icon-glyph')).map(glyph => glyph.getAttribute('aria-label'));
    expect(labels).toEqual(['home', 'house']);
  });

  it('renders the sample and copy slots once per entry with that entry as context', () => {
    render([ligatureEntry, svgEntry]);
    expect(Array.from(host().querySelectorAll('.test-samples')).map(el => el.textContent)).toEqual([
      ligatureEntry.id,
      svgEntry.id
    ]);
    expect(Array.from(host().querySelectorAll('.test-copy')).map(el => el.textContent)).toEqual(['home', 'house']);
  });

  it('renders no slot containers when no templates are provided', () => {
    render([svgEntry], false);
    expect(host().querySelector('.entry-slot')).toBeNull();
  });
});
