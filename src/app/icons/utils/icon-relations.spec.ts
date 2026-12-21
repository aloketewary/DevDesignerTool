import { CatalogEntry } from '../models/catalog';
import { coreTokens, findRelatedIcons, MAX_RELATED, MAX_RELATED_PER_COLLECTION, nameTokens } from './icon-relations';

function entry(collectionId: string, name: string): CatalogEntry {
  return {
    id: `${collectionId}:${name}`,
    collectionId,
    collectionName: collectionId,
    libraryName: collectionId,
    category: 'all',
    name,
    ligature: name,
    renderer: { kind: 'inline-svg', value: '<svg></svg>' },
    copyFormats: []
  };
}

describe('icon relations', () => {
  it('splits names on any separator', () => {
    expect(nameTokens('cc_amazon-pay')).toEqual(['cc', 'amazon', 'pay']);
    expect(nameTokens('fa-address-book')).toEqual(['address', 'book']);
  });

  it('drops style words from the core of a name, but keeps a name made only of them', () => {
    expect(coreTokens('brand-amazon')).toEqual(['amazon']);
    expect(coreTokens('home_outlined')).toEqual(['home']);
    expect(coreTokens('address-book-o')).toEqual(['address', 'book']);
    expect(coreTokens('outline')).toEqual(['outline']);
  });

  it('finds the same name in other collections, ignoring style words', () => {
    const selected = entry('fa', 'amazon');
    const result = findRelatedIcons(selected, [
      selected,
      entry('fa6-brands', 'amazon'),
      entry('tabler', 'brand-amazon'),
      entry('phosphor', 'amazon-logo'),
      entry('lucide', 'anchor')
    ]);
    expect(result.same.map(item => item.id)).toEqual(['fa6-brands:amazon', 'tabler:brand-amazon', 'phosphor:amazon-logo']);
    expect(result.related).toEqual([]);
  });

  it('treats the other style collections of one family as variants', () => {
    const selected = entry('material-filled', 'home');
    const result = findRelatedIcons(selected, [
      selected, entry('material-outlined', 'home'), entry('material-round', 'home'), entry('heroicons', 'home-modern')
    ]);
    expect(result.same.map(item => item.collectionId)).toEqual(['material-outlined', 'material-round']);
    expect(result.related.map(item => item.id)).toEqual(['heroicons:home-modern']);
  });

  it('never lists entries from the selected icon\'s own collection', () => {
    const selected = entry('fa6-brands', 'amazon');
    const result = findRelatedIcons(selected, [selected, entry('fa6-brands', 'amazon-pay'), entry('fa6-brands', 'cc-amazon-pay')]);
    expect(result).toEqual({ same: [], related: [] });
  });

  it('relates names that add or drop words, closest first', () => {
    const selected = entry('fa', 'amazon');
    const result = findRelatedIcons(selected, [
      entry('fa6-brands', 'cc-amazon-pay'), entry('fa6-brands', 'amazon-pay'), entry('bootstrap', 'amazon-alexa')
    ]);
    expect(result.related.map(item => item.id)).toEqual(['fa6-brands:amazon-pay', 'bootstrap:amazon-alexa', 'fa6-brands:cc-amazon-pay']);
  });

  it('relates a longer name to the shorter name it contains', () => {
    const selected = entry('fa6-brands', 'amazon-pay');
    const result = findRelatedIcons(selected, [entry('fa', 'amazon')]);
    expect(result.related.map(item => item.id)).toEqual(['fa:amazon']);
  });

  it('caps related entries per collection and overall', () => {
    const selected = entry('fa', 'arrow');
    const many = Array.from({ length: 6 }, (_, i) => entry('lucide', `arrow-${i}`));
    const capped = findRelatedIcons(selected, many);
    expect(capped.related.length).toBe(MAX_RELATED_PER_COLLECTION);
    const spread = Array.from({ length: 20 }, (_, i) => entry(`set-${i}`, `arrow-${i}`));
    expect(findRelatedIcons(selected, spread).related.length).toBe(MAX_RELATED);
  });

  it('does not relate unrelated words that merely share letters', () => {
    const selected = entry('fa', 'car');
    expect(findRelatedIcons(selected, [entry('lucide', 'cart'), entry('lucide', 'card')])).toEqual({ same: [], related: [] });
  });
});
