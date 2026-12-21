import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GeneratedScheme } from '../../../utils/palette-generator';
import { themeStyle } from '../../../utils/theme-vars';
import { ComponentSamplesComponent } from './component-samples/component-samples.component';
import { DesktopMoreSamplesComponent } from './desktop-more-samples/desktop-more-samples.component';
import { DesktopSamplesComponent } from './desktop-samples/desktop-samples.component';
import { MobileMoreSamplesComponent } from './mobile-more-samples/mobile-more-samples.component';
import { MobileSamplesComponent } from './mobile-samples/mobile-samples.component';

export type GalleryView = 'all' | 'mobile' | 'desktop' | 'components';

/**
 * Candidate sample screens (mobile and desktop) painted with the palette. The palette is set as CSS custom
 * properties on this element, and the child screens inherit them.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-template-gallery',
    templateUrl: './template-gallery.component.html',
    styleUrls: ['./template-gallery.component.scss'],
    imports: [MobileSamplesComponent, MobileMoreSamplesComponent, DesktopSamplesComponent, DesktopMoreSamplesComponent, ComponentSamplesComponent]
})
export class TemplateGalleryComponent {
  scheme = input.required<GeneratedScheme>();

  /** Which group of screens to show. */
  view = input<GalleryView>('all');
  protected readonly showMobile = computed(() => this.view() === 'all' || this.view() === 'mobile');
  protected readonly showDesktop = computed(() => this.view() === 'all' || this.view() === 'desktop');
  protected readonly showComponents = computed(() => this.view() === 'all' || this.view() === 'components');
  /** Shows the sample screens with dark surfaces and light text. */
  dark = input(false);

  /** Inline custom properties (`--c-primary: #...`) applied to the gallery root. */
  style = computed(() => themeStyle(this.scheme(), this.dark() ? 'dark' : 'light'));
}
