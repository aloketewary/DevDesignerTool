import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { CatalogEntry } from '../../models/catalog';
import { RelatedIconsComponent } from './related-icons.component';

function entry(collectionId: string, name: string, collectionName = collectionId): CatalogEntry {
  return {
    id: `${collectionId}:${name}`, collectionId, collectionName, libraryName: collectionName, category: 'all', name,
    ligature: name, renderer: { kind: 'inline-svg', value: '<svg viewBox="0 0 1 1"></svg>' }, copyFormats: []
  };
}

const selected = entry('fa', 'amazon', 'Font Awesome 4.7');
const all = [
  selected,
  entry('fa6-brands', 'amazon', 'Font Awesome 6 Brands'),
  entry('tabler', 'brand-amazon', 'Tabler Icons'),
  entry('bootstrap', 'amazon-alexa', 'Bootstrap Icons'),
  entry('lucide', 'anchor', 'Lucide')
];

@Component({
  imports: [RelatedIconsComponent],
  template: '<app-related-icons [entry]="entry()" [entries]="entries" (picked)="picked.push($event)" (compared)="compared.push($event)" />'
})
class HostComponent {
  entry = signal(selected);
  entries = all;
  picked: CatalogEntry[] = [];
  compared: CatalogEntry[] = [];
}

describe('RelatedIconsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = (index: number) => Array.from(el().querySelectorAll('ul.rows')[index]?.querySelectorAll('.row') ?? []);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTaiga(), provideTranslateService()] }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', {
      ICONS: { RELATED: { PICK: 'Show {{name}} from {{collection}}', NONE: 'Nothing else with this name.' } }
    });
    TestBed.inject(TranslateService).use('en');
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('lists the same name in other libraries, with the library name', () => {
    const same = rows(0);
    expect(same.map(row => row.querySelector('.name')?.textContent)).toEqual(['amazon', 'brand-amazon']);
    expect(same.map(row => row.querySelector('.collection')?.textContent)).toEqual(['Font Awesome 6 Brands', 'Tabler Icons']);
  });

  it('lists similar names in their own group', () => {
    expect(rows(1).map(row => row.querySelector('.name')?.textContent)).toEqual(['amazon-alexa']);
  });

  it('gives every row an accessible name and emits the entry on click', () => {
    const row = rows(0)[1] as HTMLButtonElement;
    expect(row.getAttribute('aria-label')).toBe('Show brand-amazon from Tabler Icons');
    row.click();
    expect(fixture.componentInstance.picked.map(item => item.id)).toEqual(['tabler:brand-amazon']);
  });

  it('gives every row a compare button that emits the entry without picking it', () => {
    const buttons = Array.from(el().querySelectorAll<HTMLButtonElement>('button.compare'));
    expect(buttons.length).toBe(3);
    buttons[1].click();
    expect(fixture.componentInstance.compared.map(item => item.id)).toEqual(['tabler:brand-amazon']);
    expect(fixture.componentInstance.picked).toEqual([]);
    expect(buttons[1].getAttribute('aria-label')).toBeTruthy();
  });

  it('says so when no other library has the name, and drops the similar group', () => {
    fixture.componentInstance.entry.set(all[4]);
    fixture.detectChanges();
    expect(el().querySelector('.empty')?.textContent).toContain('Nothing else with this name.');
    expect(el().querySelectorAll('ul.rows').length).toBe(0);
  });
});
