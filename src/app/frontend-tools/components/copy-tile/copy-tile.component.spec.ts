import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { UtilService } from '../../../shared/services/util.service';
import { CopyTileComponent } from './copy-tile.component';

describe('CopyTileComponent', () => {
  let fixture: ComponentFixture<CopyTileComponent>;
  let copied: string[];

  beforeEach(async () => {
    copied = [];
    await TestBed.configureTestingModule({
      imports: [CopyTileComponent],
      providers: [provideTaiga(), provideTranslateService(), { provide: UtilService, useValue: { copyMessage: (text: string) => copied.push(text) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(CopyTileComponent);
    fixture.componentRef.setInput('label', 'rem');
    fixture.componentRef.setInput('value', '1.5rem');
    fixture.detectChanges();
  });

  it('shows the label and value, and copies the value on click', () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.textContent).toContain('rem');
    expect(button.getAttribute('aria-label')).toBe('rem: 1.5rem, Copy');

    button.click();
    expect(copied).toEqual(['1.5rem']);
  });
});
