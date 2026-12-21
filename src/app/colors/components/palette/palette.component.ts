import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ProjectService } from '../../../shared/services/project.service';
import { UtilService } from '../../../shared/services/util.service';
import { hexToRgb } from '../../utils/color-utils';
import { decodeScheme, encodeScheme, generateScheme, GeneratedScheme } from '../../utils/palette-generator';
import { GalleryView, TemplateGalleryComponent } from './template-gallery/template-gallery.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

export interface SwatchCard {
  /** Family name, or `Roles`. */
  family: string;
  /** Step (`500`) or role name (`text-primary`). */
  label: string;
  /** Uppercase `#RRGGBB`. Copy uses this value. */
  hex: string;
  rgbText: string;
}

export interface SwatchGroup {
  name: string;
  /** Color shown on the family card. */
  band: string;
  cards: SwatchCard[];
}

/** Sample screens for the palette in the URL, plus a scrollable color picker that applies the chosen shade. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-palette',
    host: { class: 'page' },
    templateUrl: './palette.component.html',
    styleUrls: ['./palette.component.scss'],
    imports: [PageHeaderComponent, TuiButton, TuiIcon, TuiSegmented, RouterLink, TemplateGalleryComponent]
})
export class PaletteComponent implements OnDestroy {
  private route = inject(ActivatedRoute);
  private util = inject(UtilService);
  private router = inject(Router);
  protected project = inject(ProjectService);
  private doc = inject(DOCUMENT);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private linkTimer: ReturnType<typeof setTimeout> | undefined;
  linkState = signal<'idle' | 'copied' | 'failed'>('idle');

  /** Null when the URL has no valid palette, so a refresh keeps the palette. */
  scheme = toSignal(
    this.route.queryParamMap.pipe(map(params => decodeScheme(params.get('p')))),
    { requireSync: true }
  );

  /** Sample screens in dark mode when the URL has `mode=dark`. */
  darkPreview = toSignal(
    this.route.queryParamMap.pipe(map(params => params.get('mode') === 'dark')),
    { requireSync: true }
  );

  /** Which screens to show, from `?view=` (`mobile`, `desktop`, `components`). Anything else shows all. */
  view = toSignal(
    this.route.queryParamMap.pipe(map((params): GalleryView => {
      const value = params.get('view');
      return value === 'mobile' || value === 'desktop' || value === 'components' ? value : 'all';
    })),
    { requireSync: true }
  );
  readonly views: readonly { id: GalleryView; label: string }[] = [
    { id: 'all', label: 'All screens' },
    { id: 'mobile', label: 'Mobile' },
    { id: 'desktop', label: 'Desktop' },
    { id: 'components', label: 'Components' }
  ];
  viewIndex = computed(() => this.views.findIndex(item => item.id === this.view()));
  /** Families followed by roles, as cards. */
  groups = computed<SwatchGroup[]>(() => {
    const current = this.scheme();
    return current ? toGroups(current) : [];
  });

  /** Family whose shades are shown in the scroller, or null. */
  activeFamily = signal<string | null>(null);

  /** Card the user chose. Its hex is what copy uses. */
  selected = signal<SwatchCard | null>(null);

  copied = signal(false);

  activeCards = computed(() => this.groups().find(group => group.name === this.activeFamily())?.cards ?? []);

  /**
   * Palette for the sample screens. A chosen family shade becomes that family's primary color, so the
   * screens show the selection before it is copied. Roles keep the original palette.
   */
  previewScheme = computed<GeneratedScheme | null>(() => {
    const current = this.scheme();
    const sel = this.selected();
    if (!current || !sel || sel.family === 'Roles') {
      return current;
    }
    return {
      ...current,
      families: current.families.map(scale => scale.name !== sel.family ? scale : {
        ...scale,
        shades: scale.shades.map(shade => shade.step === 500 ? { ...shade, hex: sel.hex } : shade)
      })
    };
  });

  setDark(dark: boolean) {
    if (dark !== this.darkPreview()) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { mode: dark ? 'dark' : null },
        queryParamsHandling: 'merge'
      });
    }
  }

  setView(index: number) {
    const item = this.views[index];
    if (item && item.id !== this.view()) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { view: item.id === 'all' ? null : item.id },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
  }

  /** Copies the address of this page. It holds the palette, the light or dark mode and the screen group. */
  async copyLink() {
    try {
      await navigator.clipboard.writeText(this.doc.location.href);
      this.linkState.set('copied');
    } catch {
      this.linkState.set('failed');
    }
    clearTimeout(this.linkTimer);
    this.linkTimer = setTimeout(() => this.linkState.set('idle'), 2500);
  }

  clearSelection() {
    this.selected.set(null);
    this.copied.set(false);
  }

  /** Fills the empty screen with a random palette, so the sample screens can be seen without visiting the generator. */
  trySample(): void {
    void this.router.navigate([], { queryParams: { p: encodeScheme(generateScheme()) }, queryParamsHandling: 'merge' });
  }

  /** Opens the palette saved in the project, so the screen does not start empty after a visit to the Kit. */
  openProjectPalette(): void {
    const palette = this.project.project().palette;
    if (palette) {
      void this.router.navigate([], { queryParams: { p: palette }, queryParamsHandling: 'merge' });
    }
  }

  selectFamily(name: string) {
    this.activeFamily.set(this.activeFamily() === name ? null : name);
  }

  selectCard(card: SwatchCard) {
    this.selected.set(card);
    this.copied.set(false);
  }

  isSelected(card: SwatchCard): boolean {
    const sel = this.selected();
    return sel !== null && sel.family === card.family && sel.label === card.label;
  }

  copySelected() {
    const sel = this.selected();
    if (!sel) {
      return;
    }
    this.util.copyMessage(sel.hex);
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), 1500);
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
    clearTimeout(this.linkTimer);
  }
}

function toGroups(scheme: GeneratedScheme): SwatchGroup[] {
  const card = (family: string, label: string, hex: string): SwatchCard => {
    const rgb = hexToRgb(hex);
    return { family, label, hex, rgbText: rgb ? `rgb(${rgb.join(', ')})` : '' };
  };
  const families = scheme.families.map(scale => {
    const cards = scale.shades.map(shade => card(scale.name, String(shade.step), shade.hex));
    return { name: scale.name, band: scale.shades.find(shade => shade.step === 500)?.hex ?? cards[0].hex, cards };
  });
  const roles = scheme.roles.map(role => card('Roles', role.name, role.hex));
  return [...families, { name: 'Roles', band: roles[0]?.hex ?? '#FFFFFF', cards: roles }];
}
