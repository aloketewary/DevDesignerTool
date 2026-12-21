import { DatePipe } from '@angular/common';
import {
  afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, signal, viewChild
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TuiButton, TuiLink } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

export interface LegalSection {
  readonly id: string;
  readonly title: string;
}

const OTHER_PAGES = [
  { path: '/about/terms', label: 'Terms of use' },
  { path: '/about/privacy', label: 'Privacy policy' },
  { path: '/about/licence', label: 'Licences' }
] as const;

/**
 * Shared frame for the Terms, Privacy and Licences pages. The body is projected; every `<h2>` in it becomes an
 * entry in the "On this page" list, which also follows the reader down the page.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-legal-page',
  templateUrl: './legal-page.component.html',
  styleUrls: ['./legal-page.component.scss'],
  imports: [DatePipe, RouterLink, RouterLinkActive, TuiButton, TuiLink, PageHeaderComponent]
})
export class LegalPageComponent {
  heading = input.required<string>();
  /** One line under the title saying what the page covers. */
  intro = input('');
  /** Date the page last changed, as `YYYY-MM-DD`. Left out when not given. */
  updated = input('');

  protected readonly otherPages = OTHER_PAGES;
  protected readonly sections = signal<readonly LegalSection[]>([]);
  protected readonly activeId = signal<string | null>(null);

  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const headings = Array.from(this.body().nativeElement.querySelectorAll<HTMLElement>('h2'));
      const used = new Set<string>();
      this.sections.set(headings.map((heading, index) => {
        const title = heading.textContent?.trim() ?? '';
        let id = slug(title) || `section-${index + 1}`;
        while (used.has(id)) {
          id = `${id}-${index + 1}`;
        }
        used.add(id);
        heading.id = id;
        return { id, title };
      }));
      this.activeId.set(headings[0]?.id ?? null);
      this.trackActive(headings);
    });
  }

  /** Scrolls the section into view and moves the keyboard focus there. */
  protected goTo(id: string, event: Event): void {
    event.preventDefault();
    const target = this.body().nativeElement.querySelector<HTMLElement>(`[id="${id}"]`);
    if (!target) {
      return;
    }
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    this.activeId.set(id);
  }

  /** Marks the section whose heading was last above the upper third of the screen. */
  private trackActive(headings: readonly HTMLElement[]): void {
    if (typeof IntersectionObserver === 'undefined' || !headings.length) {
      return;
    }
    const observer = new IntersectionObserver(entries => {
      const crossing = entries.filter(entry => entry.isIntersecting).map(entry => entry.target.id);
      if (crossing.length) {
        this.activeId.set(crossing[0]);
      }
    }, { rootMargin: '0px 0px -66% 0px' });
    headings.forEach(heading => observer.observe(heading));
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
