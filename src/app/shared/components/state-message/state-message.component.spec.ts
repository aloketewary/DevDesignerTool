import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { StateMessageComponent } from './state-message.component';

describe('StateMessageComponent', () => {
  let fixture: ComponentFixture<StateMessageComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StateMessageComponent, MatIconTestingModule] }).compileComponents();
    fixture = TestBed.createComponent(StateMessageComponent);
    fixture.componentRef.setInput('heading', 'Could not load fonts');
  });

  it('announces errors with role=alert and emits the action', () => {
    fixture.componentRef.setInput('kind', 'error');
    fixture.componentRef.setInput('actionLabel', 'Retry');
    fixture.detectChanges();
    expect(host().getAttribute('role')).toBe('alert');
    let emitted = 0;
    fixture.componentInstance.action.subscribe(() => emitted++);
    host().querySelector('button')?.click();
    expect(emitted).toBe(1);
  });

  it('renders no role or button for a plain empty state', () => {
    fixture.detectChanges();
    expect(host().getAttribute('role')).toBeNull();
    expect(host().querySelector('button')).toBeNull();
  });
});
