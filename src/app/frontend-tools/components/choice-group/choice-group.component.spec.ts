import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTaiga } from '@taiga-ui/core';
import { ChoiceGroupComponent } from './choice-group.component';

describe('ChoiceGroupComponent', () => {
  let fixture: ComponentFixture<ChoiceGroupComponent>;
  const buttons = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChoiceGroupComponent], providers: [provideTaiga()] }).compileComponents();
    fixture = TestBed.createComponent(ChoiceGroupComponent);
    fixture.componentRef.setInput('label', 'Direction');
    fixture.componentRef.setInput('options', [{ id: 'row', label: 'Row' }, { id: 'column', label: 'Column' }]);
    fixture.componentRef.setInput('value', 'row');
    fixture.detectChanges();
  });

  it('marks the chosen option as pressed and names the group', () => {
    expect(buttons().map(button => button.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Direction');
  });

  it('emits the id of the clicked option', () => {
    const picked: string[] = [];
    fixture.componentInstance.valueChange.subscribe(id => picked.push(id));
    buttons()[1].click();
    expect(picked).toEqual(['column']);
  });
});
