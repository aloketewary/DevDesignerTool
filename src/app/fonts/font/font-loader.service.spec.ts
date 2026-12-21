import { TestBed } from '@angular/core/testing';
import { FontsData } from '../models/fonts-data';
import { FontLoaderService } from './font-loader.service';

const noto = {
  family: 'Noto Sans JP',
  category: 'sans-serif',
  subsets: ['latin', 'japanese'],
  files: { regular: 'https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-jp@latest/latin-400-normal.woff2' },
  source: 'google',
  slug: 'noto-sans-jp'
} as unknown as FontsData;

describe('FontLoaderService', () => {
  let service: FontLoaderService;
  let faces: { family: string; source: string; descriptors?: FontFaceDescriptors }[];

  beforeEach(() => {
    service = TestBed.inject(FontLoaderService);
    faces = [];
    spyOn(window, 'FontFace' as never).and.callFake(function (this: unknown, family: string, source: string, descriptors?: FontFaceDescriptors) {
      faces.push({ family, source, descriptors });
      return { load: () => Promise.resolve({ family }) };
    } as never);
    spyOn(document.fonts, 'add').and.returnValue(document.fonts);
  });

  it('loads the subset file for another script from jsDelivr', async () => {
    spyOn(window, 'fetch');
    await service.loadSubset(noto, 'japanese');
    expect(faces.map(face => face.source)).toEqual(['url(https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-jp@latest/japanese-400-normal.woff2)']);
    expect(window.fetch).not.toHaveBeenCalled();
  });

  it('asks Google for a file with only the sample characters when text is given', async () => {
    const css = '@font-face { font-family: "Noto Sans JP"; src: url(https://fonts.gstatic.com/l/font?kit=abc) format("woff2"); unicode-range: U+3053, U+3093; }';
    spyOn(window, 'fetch').and.resolveTo(new Response(css));
    await service.loadSubset(noto, 'japanese', 'こん');
    expect((window.fetch as jasmine.Spy).calls.mostRecent().args[0]).toContain('family=Noto+Sans+JP&text=');
    expect(faces.length).toBe(1);
    expect(faces[0].source).toBe('url(https://fonts.gstatic.com/l/font?kit=abc)');
    expect(faces[0].descriptors?.unicodeRange).toBe('U+3053, U+3093');
  });

  it('falls back to the subset file when Google has no small file', async () => {
    spyOn(window, 'fetch').and.resolveTo(new Response('', { status: 400 }));
    await service.loadSubset(noto, 'japanese', 'こん');
    expect(faces[0].source).toContain('japanese-400-normal.woff2');
  });

  it('loads each script once', async () => {
    spyOn(window, 'fetch');
    await service.loadSubset(noto, 'japanese');
    await service.loadSubset(noto, 'japanese');
    expect(faces.length).toBe(1);
  });

  it('uses the default file when the subset is the one the catalog already points at', async () => {
    await service.loadSubset(noto, 'latin');
    expect(faces[0].source).toContain('latin-400-normal.woff2');
  });
});
