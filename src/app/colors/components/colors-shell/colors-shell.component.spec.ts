import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTaiga } from '@taiga-ui/core';
import { ColorsShellComponent } from './colors-shell.component';

@Component({ template: 'tool', standalone: true })
class ToolComponent { }

describe('ColorsShellComponent', () => {
  it('links to each tool and marks the active one as the current page', async () => {
    await TestBed.configureTestingModule({
      imports: [ColorsShellComponent],
      providers: [provideTaiga(), provideRouter([{
        path: 'colors', component: ColorsShellComponent,
        children: [{ path: 'inspector', component: ToolComponent }, { path: 'contrast', component: ToolComponent }, { path: 'generator', component: ToolComponent }, { path: 'material', component: ToolComponent }]
      }])]
    }).compileComponents();
    const harness = await RouterTestingHarness.create('/colors/contrast');
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelectorAll('nav.tool-nav a').length).toBe(4);
    expect(el.querySelector('h1')?.textContent).toContain('Colors');
    expect(el.querySelector('a[aria-current=page]')?.textContent).toContain('Contrast');
  });
});
