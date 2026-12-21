import iconsList from '../../../assets/config/icons_list.json';
import iconSources from '../../../assets/config/icon_sources.json';
import { CollectionProvenance } from './collection-provenance';

describe('icon_sources.json provenance registry', () => {
  const records = iconSources as readonly CollectionProvenance[];

  it('has exactly one record for each icons_list.json collection ID', () => {
    const listed = iconsList.map(item => item.for).sort();
    expect(records.map(record => record.collectionId).sort()).toEqual(listed);
    expect(listed.length).toBe(14);
  });

  it('gives every verified record concrete source, version, license, attribution, and date', () => {
    const verified = records.filter(record => record.status === 'verified');
    expect(verified.map(record => record.collectionId).sort()).toEqual(
      records.map(record => record.collectionId).filter(id => id !== 'mdi').sort());
    for (const record of verified) {
      expect(record.sourceUrl).toMatch(/^https:\/\//);
      expect(record.version).toBeTruthy();
      expect(record.license).toBeTruthy();
      expect(record.licenseUrl).toMatch(/^https:\/\//);
      expect(record.attribution?.length).toBeGreaterThan(0);
      expect(record.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(record.unavailableReason).toBeUndefined();
    }
  });
  it('keeps unverified and disallowed records unavailable-reasoned and without SVG export', () => {
    const unavailable = records.filter(record => record.status !== 'verified');
    expect(unavailable.length).toBeGreaterThan(0);
    for (const record of unavailable) {
      expect(record.verifiedOn).toBeNull();
      expect(record.unavailableReason?.length).toBeGreaterThan(0);
      expect(record.svgExportAllowed).toBeFalse();
    }
  });
  it('allows SVG export only for verified inline-svg records', () => {
    for (const record of records) {
      if (record.svgExportAllowed) {
        expect(record.status).toBe('verified');
        expect(record.rendererKind).toBe('inline-svg');
      }
    }
  });
  it('links each record to the data path and format hint from icons_list.json', () => {
    for (const item of iconsList) {
      const record = records.find(source => source.collectionId === item.for);
      expect(record?.dataPath).toBe(item.data.replace('./', 'src/'));
      expect(record?.rendererKind).toBe(item.format === 'fa' ? 'font-class' : 'inline-svg');
    }
  });

  it('records the existing MDI file path but keeps MDI unverified', () => {
    const mdi = records.find(record => record.collectionId === 'mdi');
    expect(mdi?.dataPath).toBe('src/assets/config/icons/mdi.json');
    expect(mdi?.status).toBe('unverified');
  });
});
