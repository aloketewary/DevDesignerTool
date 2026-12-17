/** Keeps items where any of the given fields contains the term (case-insensitive, plain text). */
export function filterByTerm<T>(items: readonly T[] | null | undefined, fields: readonly (keyof T & string)[], term: string): T[] {
  const needle = (term || '').trim().toLowerCase();
  const list = items ?? [];
  if (!needle) {
    return [...list];
  }
  return list.filter(item => fields.some(field => {
    const value = item?.[field] as unknown;
    const haystack = Array.isArray(value) ? value.join(' ') : String(value ?? '');
    return haystack.toLowerCase().includes(needle);
  }));
}
