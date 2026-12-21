import * as fc from 'fast-check';
import { normalizeIconName } from './icon-matching';

describe('normalizeIconName properties', () => {
  // Feature: icons-browser-redesign, Property 3: Name normalization is idempotent
  // **Property 3: Name normalization is idempotent**
  // **Validates: Requirements 1.3**
  it('Property 3: normalizing an already-normalized name changes nothing', () => {
    const separator = fc.constantFrom(
      ' ', '-', '_', '  ', '--', '__', ' - ', '_ _', '\t', '\n', '\u00a0', '\u2003', '\ufeff'
    );
    const token = fc.oneof(
      fc.constantFrom('fa', 'fa_', 'FA_', 'Fa-', 'fa ', 'home', 'Arrow', 'a', ''),
      fc.string({ unit: 'grapheme', maxLength: 6 })
    );
    const structured = fc
      .array(fc.oneof(separator, token), { maxLength: 12 })
      .map(parts => parts.join(''));

    fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ unit: 'binary', maxLength: 40 }),
          fc.string({ unit: 'grapheme', maxLength: 40 }),
          structured
        ),
        value => {
          const once = normalizeIconName(value);
          expect(normalizeIconName(once)).toBe(once);
        }
      ),
      { numRuns: 500 }
    );
  });
});
