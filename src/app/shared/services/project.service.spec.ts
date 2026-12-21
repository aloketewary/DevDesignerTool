import { TestBed } from '@angular/core/testing';
import { encodeScheme, generateScheme } from '../../colors/utils/palette-generator';
import { ProjectService } from './project.service';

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
    expect(JSON.parse(localStorage.getItem('project')!)).toEqual({ palette, font: 'Lora' });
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
});
