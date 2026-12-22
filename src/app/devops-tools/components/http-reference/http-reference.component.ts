import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiTextfield } from '@taiga-ui/core';
import { ChoiceGroupComponent, ChoiceOption } from '../../../frontend-tools/components/choice-group/choice-group.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { HEADER_GROUPS, HTTP_HEADERS, searchHeaders, searchStatus, STATUS_CLASSES, STATUS_CODES, statusClass } from '../../utils/http-reference';

type Reference = 'status' | 'headers';

const ALL: ChoiceOption = { id: '', label: 'All' };
const REFERENCES: readonly ChoiceOption[] = [{ id: 'status', label: 'Status codes' }, { id: 'headers', label: 'Headers' }];
const CLASS_OPTIONS: readonly ChoiceOption[] = [ALL, ...STATUS_CLASSES.map(item => ({ id: item.id, label: item.label }))];
const GROUP_OPTIONS: readonly ChoiceOption[] = [ALL, ...HEADER_GROUPS.map(group => ({ id: group, label: group }))];

/** A searchable list of HTTP status codes and headers, each with what it means and where it is defined. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-http-reference',
  host: { class: 'page' },
  templateUrl: './http-reference.component.html',
  styleUrls: ['./http-reference.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiInput, TuiTextfield, ChoiceGroupComponent],
})
export class HttpReferenceComponent {
  protected readonly references = REFERENCES;
  protected readonly reference = signal<Reference>('status');
  protected readonly query = signal('');
  protected readonly statusFilter = signal('');
  protected readonly headerFilter = signal('');

  protected readonly filterOptions = computed(() => (this.reference() === 'status' ? CLASS_OPTIONS : GROUP_OPTIONS));
  protected readonly filterLabel = computed(() => (this.reference() === 'status' ? 'Class' : 'Group'));
  protected readonly filterValue = computed(() => (this.reference() === 'status' ? this.statusFilter() : this.headerFilter()));

  protected readonly statuses = computed(() => searchStatus(this.query(), this.statusFilter()));
  protected readonly headers = computed(() => searchHeaders(this.query(), this.headerFilter()));

  protected readonly summary = computed(() => {
    const status = this.reference() === 'status';
    const shown = status ? this.statuses().length : this.headers().length;
    const total = status ? STATUS_CODES.length : HTTP_HEADERS.length;
    return `${shown} of ${total} ${status ? 'status codes' : 'headers'}`;
  });

  protected readonly empty = computed(() => (this.reference() === 'status' ? this.statuses().length : this.headers().length) === 0);

  protected pickReference(id: string): void {
    this.reference.set(id as Reference);
  }

  protected pickFilter(id: string): void {
    (this.reference() === 'status' ? this.statusFilter : this.headerFilter).set(id);
  }

  protected classOf(code: number): string {
    return statusClass(code);
  }
}
