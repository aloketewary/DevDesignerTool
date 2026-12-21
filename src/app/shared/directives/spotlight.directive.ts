import { Directive, input } from '@angular/core';

/**
 * Moves the glow of an `.app-glow` card to the pointer by setting `--spot-x` and `--spot-y` on it.
 *
 * On the card itself, use `appSpotlight`. On a container of many cards, give it a selector
 * (`appSpotlight=".tile"`) so one listener serves every card and only the hovered one is updated.
 */
@Directive({
  selector: '[appSpotlight]',
  host: { '(pointermove)': 'move($event)' }
})
export class SpotlightDirective {
  /** Selector of the cards inside the host. Empty means the host is the card. */
  readonly appSpotlight = input('');

  protected move(event: PointerEvent): void {
    const selector = this.appSpotlight();
    const card = selector
      ? (event.target as Element | null)?.closest<HTMLElement>(selector)
      : (event.currentTarget as HTMLElement | null);
    if (!card) {
      return;
    }
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  }
}
