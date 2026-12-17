import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { InspectorComponent } from './inspector.component';

describe('InspectorComponent', () => {
  let fixture: ComponentFixture<InspectorComponent>;
  let component: InspectorComponent;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(query: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [InspectorComponent, MatIconTestingModule],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
        { provide: UiService, useValue: { getColorsData: () => of([{ color: 'Deep Purple', variations: [{ weight: 300, hex: '#9575CD' }] }]) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(InspectorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('starts from the color in the URL and lists every format', async () => {
    await create({ c: '663399' });
    expect(component.hex()).toBe('#663399');
    const labels = [...host().querySelectorAll('.row-label')].map(el => el.textContent?.trim());
    expect(labels).toEqual(jasmine.arrayContaining(['HEX', 'RGB', 'HSL', 'OKLCH', 'Compose']));
    expect(host().textContent).toContain('rebeccapurple');
  });

  it('accepts any CSS color syntax and keeps the last valid color while typing', async () => {
    await create();
    component.onText('hsl(0 100% 50%)');
    expect(component.hex()).toBe('#FF0000');
    component.onText('hsl(');
    expect(component.hex()).toBe('#FF0000');
    expect(component.invalid()).toBeTrue();
  });

  it('shows the closest Material shade', async () => {
    await create({ c: '9575cd' });
    expect(host().textContent).toContain('Deep Purple 300');
  });
});
