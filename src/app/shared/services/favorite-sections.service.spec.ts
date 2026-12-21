import { TestBed } from '@angular/core/testing';
import { FavoriteSectionsService } from './favorite-sections.service';

describe('FavoriteSectionsService', () => {
  beforeEach(() => localStorage.removeItem('favoriteSections'));
  afterEach(() => localStorage.removeItem('favoriteSections'));

  it('starts empty, pins in order, and unpins', () => {
    const service = TestBed.inject(FavoriteSectionsService);
    expect(service.favorites()).toEqual([]);
    service.toggle('colors');
    service.toggle('icons');
    expect(service.favorites()).toEqual(['colors', 'icons']);
    expect(service.has('icons')).toBeTrue();
    service.toggle('colors');
    expect(service.favorites()).toEqual(['icons']);
    expect(service.has('colors')).toBeFalse();
  });

  it('saves the pins and reads them back', () => {
    TestBed.inject(FavoriteSectionsService).toggle('fonts');
    expect(localStorage.getItem('favoriteSections')).toBe('["fonts"]');
    TestBed.resetTestingModule();
    expect(TestBed.inject(FavoriteSectionsService).favorites()).toEqual(['fonts']);
  });

  it('ignores a damaged saved value', () => {
    localStorage.setItem('favoriteSections', '{"not":"a list"}');
    expect(TestBed.inject(FavoriteSectionsService).favorites()).toEqual([]);
    TestBed.resetTestingModule();
    localStorage.setItem('favoriteSections', '["icons", 4, null]');
    expect(TestBed.inject(FavoriteSectionsService).favorites()).toEqual(['icons']);
  });

  it('keeps working when storage is unavailable', () => {
    const service = TestBed.inject(FavoriteSectionsService);
    spyOn(Storage.prototype, 'setItem').and.throwError('full');
    service.toggle('kit');
    expect(service.favorites()).toEqual(['kit']);
  });
});
