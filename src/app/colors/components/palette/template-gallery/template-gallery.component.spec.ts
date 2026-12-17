import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTaiga } from '@taiga-ui/core';
import { generateScheme } from '../../../utils/palette-generator';
import { TemplateGalleryComponent } from './template-gallery.component';

describe('TemplateGalleryComponent', () => {
  let fixture: ComponentFixture<TemplateGalleryComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTaiga()],
      imports: [TemplateGalleryComponent]
    }).compileComponents();
    fixture = TestBed.createComponent(TemplateGalleryComponent);
    fixture.componentRef.setInput('scheme', generateScheme(() => 0.5));
    fixture.detectChanges();
  });

  it('shows all candidate screens: mobile, then desktop, then component states', () => {
    const captions = Array.from(host().querySelectorAll('figcaption')).map(caption => caption.textContent?.trim());
    expect(captions.length).toBe(32);
    expect(captions[0]).toBe('Mobile app home');
    expect(captions[6]).toBe('Mobile bottom sheet');
    expect(captions[15]).toBe('Design system');
    expect(captions[captions.length - 1]).toBe('Badges, avatars and progress');
  });

  it('applies the generated palette as custom properties on the gallery', () => {
    const gallery = host().querySelector('.gallery') as HTMLElement;
    expect(gallery.getAttribute('style')).toContain('--c-primary: #');
    expect(gallery.getAttribute('style')).toContain('--c-text-primary: #');
  });

  it('draws the mini FAB in the mobile app screen', () => {
    expect(host().querySelector('.m-mini-fab')).toBeTruthy();
  });
});
