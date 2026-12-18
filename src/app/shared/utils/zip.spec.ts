import { createZip, crc32 } from './zip';

describe('zip', () => {
  it('computes the standard CRC-32 check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes local headers, a central directory and an end record for each entry', async () => {
    const zip = createZip([
      { path: 'a.txt', text: 'hello' },
      { path: 'dir/b.css', text: ':root{}' },
    ]);
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);

    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const endAt = bytes.length - 22;
    expect(view.getUint32(endAt, true)).toBe(0x06054b50);
    expect(view.getUint16(endAt + 10, true)).toBe(2);

    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('a.txt');
    expect(text).toContain('dir/b.css');
    expect(zip.type).toBe('application/zip');
  });

  it('stores the CRC of each file in its local header', async () => {
    const data = new TextEncoder().encode('hello');
    const bytes = new Uint8Array(await createZip([{ path: 'a.txt', text: 'hello' }]).arrayBuffer());
    expect(new DataView(bytes.buffer).getUint32(14, true)).toBe(crc32(data));
  });
});
