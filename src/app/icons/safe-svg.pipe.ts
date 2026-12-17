import { inject, Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * Marks icon markup as trusted HTML so the SVG survives `[innerHTML]`. Angular's sanitizer
 * strips `<svg>` entirely. The input is only ever the bundled, open-source icon data, never user text.
 * Pure, so each markup string is wrapped once.
 */
@Pipe({ name: 'safeSvg' })
export class SafeSvgPipe implements PipeTransform {
  private sanitizer = inject(DomSanitizer);

  transform(svg: string | undefined): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(svg ?? '');
  }
}
