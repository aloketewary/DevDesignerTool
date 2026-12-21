import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SpotlightDirective } from './spotlight.directive';

@Component({
  imports: [SpotlightDirective],
  template: `
    <article class="single" appSpotlight></article>
    <ul class="grid" appSpotlight=".tile">
      <li class="tile"><span class="inner">A</span></li>
      <li class="tile">B</li>
    </ul>`
})
class HostComponent {}

describe('SpotlightDirective', () => {
  const pointer = (target: Element, x: number, y: number) =>
    target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));

  it('sets the spot on the host card, relative to its corner', () => {
    const root = TestBed.createComponent(HostComponent);
    root.detectChanges();
    const card = root.nativeElement.querySelector('.single') as HTMLElement;
    const rect = card.getBoundingClientRect();
    pointer(card, rect.left + 12, rect.top + 7);
    expect(card.style.getPropertyValue('--spot-x')).toBe('12px');
    expect(card.style.getPropertyValue('--spot-y')).toBe('7px');
  });

  it('updates only the hovered card inside a container', () => {
    const root = TestBed.createComponent(HostComponent);
    root.detectChanges();
    const [first, second] = Array.from(root.nativeElement.querySelectorAll('.tile')) as HTMLElement[];
    const inner = first.querySelector('.inner')!;
    const rect = first.getBoundingClientRect();
    pointer(inner, rect.left + 5, rect.top + 3);
    expect(first.style.getPropertyValue('--spot-x')).toBe('5px');
    expect(second.style.getPropertyValue('--spot-x')).toBe('');
  });

  it('ignores the pointer over the container but outside any card', () => {
    const root = TestBed.createComponent(HostComponent);
    root.detectChanges();
    const grid = root.nativeElement.querySelector('.grid') as HTMLElement;
    pointer(grid, 1, 1);
    expect(Array.from(root.nativeElement.querySelectorAll('.tile')).every((tile) => !(tile as HTMLElement).style.getPropertyValue('--spot-x'))).toBeTrue();
  });
});
