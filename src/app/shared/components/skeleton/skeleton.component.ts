import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'grid' | 'cards' | 'rows' | 'swatches';

/** Placeholder shapes that match the layout of the content being loaded. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-skeleton',
  templateUrl: './skeleton.component.html',
  styleUrls: ['./skeleton.component.scss'],
  host: { role: 'status', 'aria-live': 'polite', '[attr.aria-label]': 'label()', '[class]': '"skeleton-" + variant()' }
})
export class SkeletonComponent {
  variant = input<SkeletonVariant>('rows');
  count = input(8);
  label = input('Loading');

  items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
