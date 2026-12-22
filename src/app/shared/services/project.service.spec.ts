import { TestBed } from '@angular/core/testing';
import { encodeScheme, generateScheme } from '../../colors/utils/palette-generator';
import { MAX_PROJECT_ICONS, ProjectService } from './project.service';

describe('ProjectService', () => {
  const palette = encodeScheme(generateScheme(() => 0.4));

  beforeEach(() => localStorage.removeItem('project'));
  afterEach(() => localStorage.removeItem('project'));

  it('starts empty', () => {
    const service = TestBed.inject(ProjectService);
    expect(service.isEmpty()).toBeTrue();
    expect(service.scheme()).toBeNull();
  });

  it('keeps a palette and a font and saves them', () => {
    const service = TestBed.inject(ProjectService);
    service.setPalette(palette);
    service.setFont('Lora');
    expect(service.scheme()?.families.length).toBe(8);
    expect(JSON.parse(localStorage.getItem('project')!)).toEqual({ palette, font: 'Lora', headingFont: null, icons: [] });
  });

  it('keeps a heading font and restores it in a new session', () => {
    TestBed.inject(ProjectService).setHeadingFont('Playfair Display');
    expect(JSON.parse(localStorage.getItem('project')!).headingFont).toBe('Playfair Display');
    TestBed.resetTestingModule();
    expect(TestBed.inject(ProjectService).project().headingFont).toBe('Playfair Display');
    expect(TestBed.inject(ProjectService).isEmpty()).toBeFalse();
  });
  it('reads a project saved before heading fonts existed', () => {
    localStorage.setItem('project', JSON.stringify({ palette, font: 'Inter' }));
    expect(TestBed.inject(ProjectService).project().headingFont).toBeNull();
  });
  it('ignores a palette that does not decode', () => {
    const service = TestBed.inject(ProjectService);
    service.setPalette('not-a-palette');
    expect(service.project().palette).toBeNull();
  });

  it('restores the saved project in a new session', () => {
    localStorage.setItem('project', JSON.stringify({ palette, font: 'Inter' }));
    const service = TestBed.inject(ProjectService);
    expect(service.project().font).toBe('Inter');
    expect(service.scheme()).not.toBeNull();
  });

  it('survives damaged storage', () => {
    localStorage.setItem('project', '{oops');
    expect(TestBed.inject(ProjectService).isEmpty()).toBeTrue();
  });

  it('clears everything and removes the storage key', () => {
    const service = TestBed.inject(ProjectService);
    service.setFont('Lora');
    service.clear();
    expect(service.isEmpty()).toBeTrue();
    expect(localStorage.getItem('project')).toBeNull();
  });
  describe('icons', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M0 0h24v24H0z"/></svg>';
    const icon = { id: 'lucide:star', name: 'star', libraryName: 'Lucide', svg, exportable: true };

    it('adds an icon, keeps it across sessions and removes it on a second toggle', () => {
      const service = TestBed.inject(ProjectService);
      expect(service.toggleIcon(icon)).toBeTrue();
      expect(service.hasIcon('lucide:star')).toBeTrue();
      expect(service.isEmpty()).toBeFalse();
      TestBed.resetTestingModule();
      expect(TestBed.inject(ProjectService).project().icons).toEqual([icon]);
      TestBed.inject(ProjectService).toggleIcon(icon);
      expect(TestBed.inject(ProjectService).isEmpty()).toBeTrue();
      expect(localStorage.getItem('project')).toBeNull();
    });

    it('refuses an icon whose markup is not a plain allowed SVG', () => {
      const service = TestBed.inject(ProjectService);
      expect(service.toggleIcon({ ...icon, svg: '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>' })).toBeFalse();
      expect(service.project().icons).toEqual([]);
    });

    it('stops at the limit', () => {
      const service = TestBed.inject(ProjectService);
      for (let i = 0; i < MAX_PROJECT_ICONS; i++) {
        expect(service.toggleIcon({ ...icon, id: `lucide:star-${i}` })).toBeTrue();
      }
      expect(service.toggleIcon({ ...icon, id: 'lucide:extra' })).toBeFalse();
      expect(service.project().icons.length).toBe(MAX_PROJECT_ICONS);
    });

    it('drops saved icons that fail validation when it reads storage', () => {
      localStorage.setItem('project', JSON.stringify({
        palette: null, font: 'Inter', icons: [icon, { ...icon, id: 'lucide:evil', svg: '<svg viewBox="0 0 24 24" onload="x()"></svg>' }, 'junk']
      }));
      expect(TestBed.inject(ProjectService).project().icons.map(item => item.id)).toEqual(['lucide:star']);
    });
  });
});
