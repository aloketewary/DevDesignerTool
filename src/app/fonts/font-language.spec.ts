import { FONT_LANGUAGES, languageById, languagesOf, subsetFor, supportsLanguage } from './font-language';

describe('font languages', () => {
  const noto = { subsets: ['latin', 'japanese', 'cyrillic'] };

  it('finds the subset a font offers for a language', () => {
    expect(subsetFor(noto, languageById('japanese')!)).toBe('japanese');
    expect(subsetFor(noto, languageById('cyrillic')!)).toBe('cyrillic');
    expect(subsetFor(noto, languageById('korean')!)).toBeNull();
  });

  it('accepts extended subsets for a language', () => {
    expect(supportsLanguage({ subsets: ['cyrillic-ext'] }, languageById('cyrillic')!)).toBeTrue();
    expect(supportsLanguage({ subsets: ['chinese-hongkong'] }, languageById('chinese-traditional')!)).toBeTrue();
  });

  it('lists the languages a font covers in picker order', () => {
    expect(languagesOf(noto).map(language => language.id)).toEqual(['latin', 'cyrillic', 'japanese']);
    expect(languagesOf({ subsets: [] })).toEqual([]);
  });

  it('gives every language except plain Latin a sample and a language tag', () => {
    for (const language of FONT_LANGUAGES) {
      expect(language.lang).toBeTruthy();
      if (language.id !== 'latin') {
        expect(language.sample?.length).toBeGreaterThan(5);
      }
    }
  });

  it('returns null for an unknown id', () => {
    expect(languageById('nope')).toBeNull();
    expect(languageById(null)).toBeNull();
  });
});
