import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import iconsList from '../../../assets/config/icons_list.json';
import iconSources from '../../../assets/config/icon_sources.json';
import { CollectionProvenance } from '../models/collection-provenance';
import { IconData, IconsList } from '../models/icon-data';
import { UiService } from '../../shared/services/ui.service';
import { IconCatalogService, CollectionState } from './icon-catalog.service';

describe('IconCatalogService', () => {
  const records = iconSources as readonly CollectionProvenance[];
  const dataUrl = (id: string) => (iconsList as IconsList[]).find(item => item.for === id)!.data;
  const svg = '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
  const verifiedIds = records.filter(record => record.status === 'verified').map(record => record.collectionId);
  const provenanceSnapshot = JSON.parse(JSON.stringify(records)) as CollectionProvenance[];
  let service: IconCatalogService;
  let list: IconsList[];
  let requests: Map<string, Subject<IconData[]>[]>;
  let getIconsData: jasmine.Spy;

  beforeEach(() => {
    list = (iconsList as IconsList[]).map(item => ({ ...item }));
    requests = new Map();
    getIconsData = jasmine.createSpy('getIconsData').and.callFake((url: string) => {
      const request = new Subject<IconData[]>();
      requests.set(url, [...(requests.get(url) ?? []), request]);
      return request.asObservable();
    });
    TestBed.configureTestingModule({
      providers: [
        IconCatalogService,
        { provide: UiService, useValue: { getIconsList: () => of(list), getIconsData } }
      ]
    });
  });

  // The service reads the imported icon_sources.json records directly and has no provenance injection token,
  // so tests patch those records in place before creating the service and restore them here.
  afterEach(() => {
    (records as CollectionProvenance[]).forEach((record, index) => {
      for (const key of Object.keys(record)) delete (record as unknown as Record<string, unknown>)[key];
      Object.assign(record, provenanceSnapshot[index]);
    });
  });

  it('represents all 14 icons_list.json collections joined to provenance by exact ID', async () => {
    await start();
    const states = service.collections();
    expect(states.map(state => state.id)).toEqual((iconsList as IconsList[]).map(item => item.for));
    expect(states.length).toBe(14);
    for (const state of states) {
      const record = records.find(item => item.collectionId === state.id)!;
      expect(state.provenanceStatus).toBe(record.status);
      expect(state.license).toBe(record.license ?? 'Unverified');
    }
  });

  it('requests only verified collections, each from its own data path', async () => {
    await start();
    const verified = records.filter(record => record.status === 'verified').map(record => dataUrl(record.collectionId));
    expect(getIconsData.calls.allArgs().map(([url]) => url).sort()).toEqual([...verified].sort());
    expect(getIconsData.calls.allArgs().map(([url]) => url)).toContain(dataUrl('fa'));
  });

  it('keeps unverified mdi unavailable with its reason and no request or entries', async () => {
    await start();
    const mdi = collection('mdi');
    expect(mdi.status).toBe('unavailable');
    expect(mdi.reason).toBe(records.find(record => record.collectionId === 'mdi')!.unavailableReason);
    expect(mdi.entries).toEqual([]);
    expect(mdi.svgAvailable).toBeFalse();
    expect(getIconsData.calls.allArgs().map(([url]) => url)).not.toContain(dataUrl('mdi'));
  });

  it('loads a verified collection to ready, passing SVG export capability to its adapter', async () => {
    await start();
    requests.get(dataUrl('lucide'))![0].next(svgData('house'));
    requests.get(dataUrl('fa'))![0].next(faData('fa-arrow-forward'));
    await settle();
    const lucide = collection('lucide');
    expect(lucide.status).toBe('ready');
    expect(lucide.entries.map(entry => entry.collectionId)).toEqual(['lucide']);
    const svgExport = records.find(record => record.collectionId === 'lucide')!.svgExportAllowed;
    expect(lucide.entries[0].copyFormats.some(format => format.id === 'svg')).toBe(svgExport);
    expect(collection('fa').status).toBe('ready');
    expect(service.entries().length).toBe(2);
  });

  it('marks a collection unavailable without retry when its adapter rejects the data', async () => {
    await start();
    requests.get(dataUrl('lucide'))![0].next([{ name: 'x', key: 'x', icons: [{ id: '1', name: 'bad', ligature: 'bad' }] }] as IconData[]);
    await settle();
    const lucide = collection('lucide');
    expect(lucide.status).toBe('unavailable');
    expect(lucide.reason?.length).toBeGreaterThan(0);
    expect(lucide.entries).toEqual([]);
    service.retry('lucide');
    await settle();
    expect(requests.get(dataUrl('lucide'))!.length).toBe(1);
  });

  it('marks a failed request as error and retries only that collection', async () => {
    await start();
    requests.get(dataUrl('fa'))![0].next(faData('fa-arrow-forward'));
    requests.get(dataUrl('lucide'))![0].error(new Error('offline'));
    await settle();
    expect(collection('lucide').status).toBe('error');
    expect(collection('fa').status).toBe('ready');
    const faEntries = collection('fa').entries;
    const before = getIconsData.calls.count();

    service.retry('lucide');
    await settle();
    expect(collection('lucide').status).toBe('loading');
    expect(getIconsData.calls.count()).toBe(before + 1);
    expect(requests.get(dataUrl('lucide'))!.length).toBe(2);
    expect(collection('fa').entries).toEqual(faEntries);

    requests.get(dataUrl('lucide'))![1].next(svgData('house'));
    await settle();
    expect(collection('lucide').status).toBe('ready');
  });

  describe('full 14-record inventory', () => {
    it('moves every verified collection from loading to ready through its own request', async () => {
      await start();
      expect(verifiedIds.length).toBe(13);
      for (const id of verifiedIds) {
        expect(collection(id).status).withContext(id).toBe('loading');
        expect(requests.get(dataUrl(id))!.length).withContext(id).toBe(1);
      }
      for (const id of verifiedIds) requests.get(dataUrl(id))![0].next(dataFor(id));
      await settle();
      for (const id of verifiedIds) {
        const state = collection(id);
        expect(state.status).withContext(id).toBe('ready');
        expect(state.reason).withContext(id).toBeUndefined();
        expect(state.entries.length).withContext(id).toBe(1);
        expect(state.entries.every(entry => entry.collectionId === id)).withContext(id).toBeTrue();
        const svgAllowed = records.find(record => record.collectionId === id)!.svgExportAllowed;
        expect(state.svgAvailable).withContext(id).toBe(svgAllowed);
        expect(state.entries[0].copyFormats.some(format => format.id === 'svg')).withContext(id).toBe(svgAllowed);
      }
      expect(service.entries().length).toBe(verifiedIds.length);
      expect(collection('mdi').status).toBe('unavailable');
    });

    it('moves every verified collection from loading to error when its request fails', async () => {
      await start();
      for (const id of verifiedIds) requests.get(dataUrl(id))![0].error(new Error('offline'));
      await settle();
      for (const id of verifiedIds) {
        const state = collection(id);
        expect(state.status).withContext(id).toBe('error');
        expect(state.reason).withContext(id).toBe('The icon data could not be loaded.');
        expect(state.entries).withContext(id).toEqual([]);
      }
      expect(service.entries()).toEqual([]);
    });

    it('lists the unverified-only collections as unavailable in a full inventory', async () => {
      await start();
      const unavailable = service.collections().filter(state => state.status === 'unavailable').map(state => state.id);
      const unverified = records.filter(record => record.status !== 'verified').map(record => record.collectionId);
      expect(unavailable).toEqual(unverified);
      for (const id of unverified) expect(collection(id).provenanceStatus).toBe(records.find(r => r.collectionId === id)!.status);
    });
  });

  describe('provenance gates (patched records)', () => {
    it('keeps a disallowed collection unavailable with its reason, no request and no retry', async () => {
      patchProvenance('lucide', { status: 'disallowed', unavailableReason: 'License forbids bundling.' });
      await start();
      const lucide = collection('lucide');
      expect(lucide.status).toBe('unavailable');
      expect(lucide.provenanceStatus).toBe('disallowed');
      expect(lucide.reason).toBe('License forbids bundling.');
      expect(lucide.entries).toEqual([]);
      expect(lucide.svgAvailable).toBeFalse();
      expect(requests.has(dataUrl('lucide'))).toBeFalse();

      service.retry('lucide');
      await settle();
      expect(requests.has(dataUrl('lucide'))).toBeFalse();
      expect(getIconsData.calls.count()).toBe(verifiedIds.length - 1);
    });

    it('falls back to a default reason when a disallowed or unverified record gives none', async () => {
      patchProvenance('lucide', { status: 'disallowed', unavailableReason: undefined });
      patchProvenance('tabler', { status: 'unverified', unavailableReason: undefined });
      await start();
      expect(collection('lucide').reason).toBe('The license does not allow bundling this collection.');
      expect(collection('tabler').reason).toBe('Source, version, license or attribution is not verified.');
    });

    it('treats a verified record without a license as unavailable', async () => {
      patchProvenance('lucide', { license: '' });
      await start();
      expect(collection('lucide').status).toBe('unavailable');
      expect(collection('lucide').reason).toBe('No license is recorded for this collection, so bundling is not permitted.');
      expect(requests.has(dataUrl('lucide'))).toBeFalse();
    });

    it('keeps a verified collection with a missing data path unavailable without a request', async () => {
      list.find(item => item.for === 'lucide')!.data = '';
      await start();
      const lucide = collection('lucide');
      expect(lucide.status).toBe('unavailable');
      expect(lucide.reason).toBe('No data path is configured for this collection.');
      expect(lucide.entries).toEqual([]);
      expect(getIconsData.calls.allArgs().map(([url]) => url)).not.toContain('');
      expect(getIconsData.calls.count()).toBe(verifiedIds.length - 1);
    });

    it('keeps a listed collection without any provenance record unavailable', async () => {
      list.push({ ...list[0], for: 'unlisted-set', name: 'Unlisted', data: './assets/config/icons/unlisted.json' });
      await start();
      const unlisted = collection('unlisted-set');
      expect(unlisted.status).toBe('unavailable');
      expect(unlisted.provenanceStatus).toBe('unverified');
      expect(unlisted.reason).toBe('No provenance record exists for this collection, so it is not verified.');
      expect(requests.has('./assets/config/icons/unlisted.json')).toBeFalse();
    });
  });

  describe('mdi', () => {
    it('is unavailable with the service-state reason from its provenance record, despite its data file path', async () => {
      await start();
      const record = records.find(item => item.collectionId === 'mdi')!;
      const mdi = collection('mdi');
      expect(record.dataPath).toBe('src/assets/config/icons/mdi.json');
      expect(mdi.status).toBe('unavailable');
      expect(mdi.reason).toBe(record.unavailableReason);
      expect(mdi.reason).not.toMatch(/missing|absent|not found/i);
      expect(requests.has(dataUrl('mdi'))).toBeFalse();
    });

    it('loads its existing data path through the svg adapter once its record is verified', async () => {
      patchProvenance('mdi', {
        status: 'verified',
        license: 'Apache-2.0',
        attribution: 'Test notice',
        verifiedOn: '2026-01-01',
        unavailableReason: undefined,
        svgExportAllowed: true
      });
      await start();
      expect(dataUrl('mdi')).toBe('./assets/config/icons/mdi.json');
      expect(requests.get(dataUrl('mdi'))!.length).toBe(1);
      expect(collection('mdi').status).toBe('loading');

      requests.get(dataUrl('mdi'))![0].next([{
        name: 'Developer / Languages',
        key: 'developer-languages',
        icons: [{ id: 'mdi-ab-testing', name: 'ab testing', ligature: 'ab-testing', group_id: 'developer-languages', codepoint: '', keywords: [], svg }]
      }]);
      await settle();
      const mdi = collection('mdi');
      expect(mdi.status).toBe('ready');
      expect(mdi.reason).toBeUndefined();
      expect(mdi.provenanceStatus).toBe('verified');
      expect(mdi.entries.map(entry => entry.collectionId)).toEqual(['mdi']);
      expect(mdi.entries[0].copyFormats.some(format => format.id === 'svg')).toBeTrue();
      expect(service.entries().some(entry => entry.collectionId === 'mdi')).toBeTrue();
    });
  });

  describe('adapter failures', () => {
    it('rejects malformed font-class data for fa without retry or entries', async () => {
      await start();
      requests.get(dataUrl('fa'))![0].next([{ name: 'web', key: 'web', icons: [{ id: '1', name: 'bad' }] }] as unknown as IconData[]);
      await settle();
      const fa = collection('fa');
      expect(fa.status).toBe('unavailable');
      expect(fa.reason?.length).toBeGreaterThan(0);
      expect(fa.entries).toEqual([]);
    });

    it('rejects svg records that lack markup and leaves other collections unaffected', async () => {
      await start();
      requests.get(dataUrl('tabler'))![0].next(svgData('arrow').map(category => ({
        ...category,
        icons: category.icons.map(icon => ({ ...icon, svg: '' }))
      })));
      requests.get(dataUrl('lucide'))![0].next(svgData('house'));
      await settle();
      expect(collection('tabler').status).toBe('unavailable');
      expect(collection('tabler').entries).toEqual([]);
      expect(collection('lucide').status).toBe('ready');
      expect(service.entries().every(entry => entry.collectionId !== 'tabler')).toBeTrue();
    });

    it('marks a collection unavailable when no adapter supports its listed format', async () => {
      list.find(item => item.for === 'lucide')!.format = 'unknown-format' as IconsList['format'];
      await start();
      requests.get(dataUrl('lucide'))![0].next(svgData('house'));
      await settle();
      const lucide = collection('lucide');
      expect(lucide.status).toBe('unavailable');
      expect(lucide.reason).toContain('unknown-format');
      expect(lucide.entries).toEqual([]);
    });
  });

  describe('retry', () => {
    it('reloads only the failed collection when several collections have failed', async () => {
      await start();
      requests.get(dataUrl('lucide'))![0].error(new Error('offline'));
      requests.get(dataUrl('tabler'))![0].error(new Error('offline'));
      requests.get(dataUrl('fa'))![0].next(faData('fa-arrow-forward'));
      await settle();
      const before = getIconsData.calls.count();

      service.retry('lucide');
      await settle();
      expect(getIconsData.calls.count()).toBe(before + 1);
      expect(requests.get(dataUrl('lucide'))!.length).toBe(2);
      expect(requests.get(dataUrl('tabler'))!.length).toBe(1);
      expect(requests.get(dataUrl('fa'))!.length).toBe(1);
      expect(collection('lucide').status).toBe('loading');
      expect(collection('tabler').status).toBe('error');
      expect(collection('fa').status).toBe('ready');
    });

    it('ignores retry for ready, loading, unavailable, and unknown collections', async () => {
      await start();
      requests.get(dataUrl('fa'))![0].next(faData('fa-arrow-forward'));
      await settle();
      const before = getIconsData.calls.count();
      for (const id of ['fa', 'lucide', 'mdi', 'does-not-exist']) service.retry(id);
      await settle();
      expect(getIconsData.calls.count()).toBe(before);
      expect(collection('fa').status).toBe('ready');
      expect(collection('lucide').status).toBe('loading');
    });

    it('can fail again after a retry and be retried once more', async () => {
      await start();
      requests.get(dataUrl('lucide'))![0].error(new Error('offline'));
      await settle();
      service.retry('lucide');
      await settle();
      requests.get(dataUrl('lucide'))![1].error(new Error('still offline'));
      await settle();
      expect(collection('lucide').status).toBe('error');
      service.retry('lucide');
      await settle();
      requests.get(dataUrl('lucide'))![2].next(svgData('house'));
      await settle();
      expect(collection('lucide').status).toBe('ready');
    });
  });

  async function start(): Promise<void> {
    service = TestBed.inject(IconCatalogService);
    await settle();
  }

  function patchProvenance(id: string, patch: Partial<CollectionProvenance>): void {
    Object.assign(records.find(record => record.collectionId === id)!, patch);
  }

  function dataFor(id: string): IconData[] {
    const format = list.find(item => item.for === id)!.format;
    if (format === 'fa') return faData('fa-arrow-forward');
    const viewBox = id === 'phosphor' ? 256 : id === 'bootstrap' ? 16 : 24;
    return svgData('house', `<svg viewBox="0 0 ${viewBox} ${viewBox}"><path d="M0 0h${viewBox}v${viewBox}H0z"/></svg>`);
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await Promise.resolve();
      TestBed.tick();
    }
  }

  function collection(id: string): CollectionState {
    const state = service.collections().find(item => item.id === id);
    if (!state) throw new Error(`Missing ${id} collection`);
    return state;
  }

  function svgData(name: string, markup = svg): IconData[] {
    return [{
      name: 'all',
      key: 'all',
      icons: [{ codepoint: '', group_id: 'all', id: name, ligature: name, name, keywords: [], svg: markup }]
    }];
  }

  function faData(ligature: string): IconData[] {
    return [{
      name: 'web',
      key: 'web',
      icons: [{ codepoint: 'f000', group_id: 'web', id: ligature, ligature, name: ligature, keywords: [] }]
    }];
  }
});
