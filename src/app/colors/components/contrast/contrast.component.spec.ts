import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { ContrastComponent } from './contrast.component';

describe('ContrastComponent', () => {
  let fixture: ComponentFixture<ContrastComponent>;
  let component: ContrastComponent;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(query: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [ContrastComponent, MatIconTestingModule],
      providers: [provideRouter([]), {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } }
      }]
    }).compileComponents();
    fixture = TestBed.createComponent(ContrastComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('reads colors from the URL and reports a passing pair', async () => {
    await create({ fg: '000000', bg: 'ffffff' });
    expect(component.ratioLabel()).toBe('21.00:1');
    expect(host().querySelectorAll('.checks li.pass').length).toBe(5);
    expect(host().querySelector('.suggestion')).toBeNull();
  });

  it('flags a failing pair and offers a passing text color', async () => {
    await create({ fg: '9575cd', bg: 'ffffff' });
    expect(component.failsAa()).toBeTrue();
    expect(host().querySelector('.suggestion')).toBeTruthy();
    component.applySuggestion();
    fixture.detectChanges();
    expect(component.failsAa()).toBeFalse();
  });

  it('swaps text and background and ignores invalid input', async () => {
    await create({ fg: '000000', bg: 'ffffff' });
    component.swap();
    expect([component.fg(), component.bg()]).toEqual(['#FFFFFF', '#000000']);
    component.onFg('not a color');
    expect(component.fg()).toBe('#FFFFFF');
    expect(component.fgInvalid()).toBeTrue();
  });
});
