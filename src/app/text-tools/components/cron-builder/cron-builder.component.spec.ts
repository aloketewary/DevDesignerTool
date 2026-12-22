import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { CronFormat } from '../../utils/cron';
import { CronBuilderComponent } from './cron-builder.component';

describe('CronBuilderComponent', () => {
  let fixture: ComponentFixture<CronBuilderComponent>;
  const host = (): HTMLElement => fixture.nativeElement;

  async function create(expression: string, format: CronFormat = 'unix'): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [CronBuilderComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(CronBuilderComponent);
    fixture.componentRef.setInput('expression', expression);
    fixture.componentRef.setInput('format', format);
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const fields = (): HTMLFieldSetElement[] => [...host().querySelectorAll<HTMLFieldSetElement>('fieldset.builder__field')];
  const modeSelect = (index: number): HTMLSelectElement => fields()[index].querySelector('select')!;

  async function choose(select: HTMLSelectElement, optionIndex: number): Promise<void> {
    select.selectedIndex = optionIndex;
    select.dispatchEvent(new Event('change'));
    await settle();
  }

  it('shows one block per unix field, and a year as well for aws', async () => {
    await create('*/15 9-17 * * 1-5');
    expect(fields().length).toBe(5);
    fixture.componentRef.setInput('format', 'aws');
    fixture.componentRef.setInput('expression', '0 9 ? * 2-6 *');
    await settle();
    expect(fields().length).toBe(6);
  });

  it('changes one field and keeps the rest', async () => {
    await create('*/15 9-17 * * 1-5');
    await choose(modeSelect(0), 0);
    expect(fixture.componentInstance.expression()).toBe('* 9-17 * * 1-5');
    await choose(modeSelect(1), 1);
    expect(fixture.componentInstance.expression()).toBe('* 9/2 * * 1-5');
  });

  it('adds and removes values of a list, and keeps the last one', async () => {
    await create('5,10 * * * *');
    const buttons = (): HTMLButtonElement[] => [...fields()[0].querySelectorAll<HTMLButtonElement>('.builder__values button')];
    expect(buttons().filter(button => button.getAttribute('aria-pressed') === 'true').map(button => button.textContent!.trim())).toEqual(['05', '10']);
    buttons()[15].click();
    await settle();
    expect(fixture.componentInstance.expression()).toBe('5,10,15 * * * *');
    buttons()[5].click();
    await settle();
    buttons()[10].click();
    await settle();
    buttons()[15].click();
    await settle();
    expect(fixture.componentInstance.expression()).toBe('15 * * * *');
  });

  it('switches to aws and moves the weekdays', async () => {
    await create('0 9 * * 1-5');
    await choose(host().querySelector<HTMLSelectElement>('#cron-format')!, 1);
    expect(fixture.componentInstance.format()).toBe('aws');
    expect(fixture.componentInstance.expression()).toBe('0 9 ? * 2-6 *');
    await choose(host().querySelector<HTMLSelectElement>('#cron-format')!, 0);
    expect(fixture.componentInstance.expression()).toBe('0 9 * * 1-5');
  });

  it('says so when both aws day fields are set', async () => {
    await create('0 9 15 * ? *', 'aws');
    expect(host().querySelector('.builder__note')).toBeNull();
    await choose(modeSelect(4), 2);
    expect(fixture.componentInstance.expression()).toBe('0 9 ? * 1 *');
    expect(host().querySelector('.builder__note')).not.toBeNull();
    await choose(modeSelect(2), 3);
    expect(fixture.componentInstance.expression()).toBe('0 9 1 * ? *');
    await choose(modeSelect(3), 1);
    expect(host().querySelector('.builder__note')).toBeNull();
  });

  it('keeps the last fields when the text is not something it can show', async () => {
    await create('*/15 * * * *');
    fixture.componentRef.setInput('expression', '1-30/5 * * * *');
    await settle();
    expect(fields()[0].querySelector('select')!.selectedOptions[0].textContent).toContain('TEXT.CRON.MODE.STEP');
  });
});
