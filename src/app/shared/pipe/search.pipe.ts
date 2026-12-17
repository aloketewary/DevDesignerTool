import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'search' })
export class SearchPipe implements PipeTransform {
  public transform<T>(value: Array<T>, keys: string, term: string): Array<T> {
    const needle = (term || '').trim().toLowerCase();
    if (!needle) {
      return value || [];
    }
    const fields = keys.split(',');
    return (value || []).filter(item => fields.some(key => {
      const field = item?.[key];
      const haystack = Array.isArray(field) ? field.join(' ') : String(field ?? '');
      return haystack.toLowerCase().includes(needle);
    }));
  }
}
