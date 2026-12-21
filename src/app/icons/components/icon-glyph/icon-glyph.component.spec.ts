import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogEntry } from '../../models/catalog';
import { IconGlyphComponent } from './icon-glyph.component';

const base = { collectionId: 'c', collectionName: 'C', libraryName: 'C', category: 'all', copyFormats: [] };
const svgEntry: CatalogEntry = {
  ...base,
  id: 'lucide:house',
  name: 'house',
  ligature: 'house',
  renderer: { kind: 'inline-svg', value: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>' }
};
const fontEntry: CatalogEntry = {
  ...base,
  id: 'fa:fa-home',
  name: 'home',
  ligature: 'fa-home',
  renderer: { kind: 'font-class', value: 'fa-home' }
};
const ligatureEntry: CatalogEntry = {
  ...base,
  id: 'material:home',
  name: 'home',
  ligature: 'home',
  renderer: { kind: 'ligature', value: 'home' }
};

describe('IconGlyphComponent', () => {
  let fixture: ComponentFixture<IconGlyphComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  function render(entry: CatalogEntry, inputs: { size?: number; label?: string } = {}) {
    fixture = TestBed.createComponent(IconGlyphComponent);
    fixture.componentRef.setInput('entry', entry);
    if (inputs.size !== undefined) fixture.componentRef.setInput('size', inputs.size);
    if (inputs.label !== undefined) fixture.componentRef.setInput('label', inputs.label);
    fixture.detectChanges();
  }

  beforeEach(() => TestBed.configureTestingModule({ imports: [IconGlyphComponent] }).compileComponents());

  it('renders inline-svg entries as an SVG element', () => {
    render(svgEntry);
    expect(host().querySelector('.glyph-svg svg path')).not.toBeNull();
    expect(host().querySelector('i')).toBeNull();
  });

  it('renders font-class entries with the Font Awesome 4 classes', () => {
    render(fontEntry);
    const icon = host().querySelector('i');
    expect(icon?.classList.contains('fa')).toBeTrue();
    expect(icon?.classList.contains('fa-home')).toBeTrue();
    expect(host().querySelector('svg')).toBeNull();
  });

  it('renders ligature entries as Material font text', () => {
    render(ligatureEntry);
    const icon = host().querySelector('i.material-icons');
    expect(icon?.textContent?.trim()).toBe('home');
  });

  it('defaults to a 24px box and applies the size input for every renderer kind', () => {
    for (const entry of [svgEntry, fontEntry, ligatureEntry]) {
      render(entry);
      expect(host().style.getPropertyValue('--icon-glyph-size')).toBe('24px');
      render(entry, { size: 40 });
      expect(host().style.getPropertyValue('--icon-glyph-size')).toBe('40px');
      expect(host().getBoundingClientRect().width).toBe(40);
      expect(host().getBoundingClientRect().height).toBe(40);
    }
  });

  it('is aria-hidden when decorative and an image when labelled', () => {
    render(svgEntry);
    expect(host().getAttribute('aria-hidden')).toBe('true');
    expect(host().hasAttribute('role')).toBeFalse();

    render(svgEntry, { label: 'house icon' });
    expect(host().hasAttribute('aria-hidden')).toBeFalse();
    expect(host().getAttribute('role')).toBe('img');
    expect(host().getAttribute('aria-label')).toBe('house icon');
  });

  it('inherits the surrounding text colour', () => {
    @Component({
      imports: [IconGlyphComponent],
      template: `<span style="color: rgb(1, 2, 3)"><app-icon-glyph [entry]="entry" /></span>`
    })
    class HostComponent {
      entry = ligatureEntry;
    }
    const hostFixture = TestBed.createComponent(HostComponent);
    hostFixture.detectChanges();
    const glyph = hostFixture.nativeElement.querySelector('app-icon-glyph') as HTMLElement;
    expect(getComputedStyle(glyph).color).toBe('rgb(1, 2, 3)');
  });
});
