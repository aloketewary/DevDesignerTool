import { base64Length, decodeBase64, decodeImage, fileExtension, formatBytes, mimeOfFile, parseDataUri, sniffImageMime } from './data-uri';

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('data-uri', () => {
  describe('parseDataUri', () => {
    it('splits the type, the Base64 flag and the data', () => {
      expect(parseDataUri('data:image/png;base64,AAAA')).toEqual({ mime: 'image/png', base64: true, data: 'AAAA' });
      expect(parseDataUri('data:image/svg+xml;charset=utf-8,%3Csvg%3E')).toEqual({ mime: 'image/svg+xml', base64: false, data: '%3Csvg%3E' });
      expect(parseDataUri('data:,hello')).toEqual({ mime: 'text/plain', base64: false, data: 'hello' });
    });

    it('returns null for other text', () => {
      expect(parseDataUri('AAAA')).toBeNull();
      expect(parseDataUri('https://example.com/a.png')).toBeNull();
    });
  });

  it('names an image from the start of its Base64', () => {
    expect(sniffImageMime(PNG_1X1)).toBe('image/png');
    expect(sniffImageMime('/9j/4AAQSkZJRg==')).toBe('image/jpeg');
    expect(sniffImageMime('R0lGODlhAQABAAAAACw=')).toBe('image/gif');
    expect(sniffImageMime(btoa('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('image/svg+xml');
    expect(sniffImageMime(btoa('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('image/webp');
    expect(sniffImageMime('SGVsbG8=')).toBeNull();
  });

  describe('decodeBase64', () => {
    it('reads standard, URL-safe and unpadded text with line breaks', () => {
      expect(Array.from(decodeBase64('SGVs\nbG8=')!)).toEqual([72, 101, 108, 108, 111]);
      expect(Array.from(decodeBase64('SGVsbG8')!)).toEqual([72, 101, 108, 108, 111]);
      expect(Array.from(decodeBase64('-_8')!)).toEqual([251, 255]);
    });

    it('refuses other text', () => {
      expect(decodeBase64('')).toBeNull();
      expect(decodeBase64('not base64!')).toBeNull();
    });
  });

  describe('decodeImage', () => {
    it('reads a data URI and raw Base64', () => {
      const fromUri = decodeImage(`data:image/png;base64,${PNG_1X1}`).image!;
      expect(fromUri.mime).toBe('image/png');
      expect(fromUri.bytes.length).toBe(70);
      expect(decodeImage(PNG_1X1).image?.mime).toBe('image/png');
      expect(decodeImage(`data:;base64,${PNG_1X1}`).image?.mime).toBe('image/png');
    });

    it('reads a URL-encoded SVG data URI', () => {
      const result = decodeImage("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E").image!;
      expect(result.mime).toBe('image/svg+xml');
      expect(new TextDecoder().decode(result.bytes)).toBe("<svg xmlns='http://www.w3.org/2000/svg'/>");
    });

    it('explains what went wrong', () => {
      expect(decodeImage('').error).toBeNull();
      expect(decodeImage('not base64!').error).toContain('not valid');
      expect(decodeImage('SGVsbG8=').error).toContain('Could not tell');
      expect(decodeImage('data:text/plain;base64,SGVsbG8=').error).toContain('Could not tell');
      expect(decodeImage('data:image/svg+xml,%E0%A4%A').error).toContain('not valid');
    });
  });

  it('maps types and extensions', () => {
    expect(fileExtension('image/jpeg')).toBe('jpg');
    expect(fileExtension('application/zip')).toBe('bin');
    expect(mimeOfFile('logo.SVG', '')).toBe('image/svg+xml');
    expect(mimeOfFile('a.png', 'image/png')).toBe('image/png');
    expect(mimeOfFile('a.xyz', '')).toBe('application/octet-stream');
  });

  it('formats sizes and the Base64 length', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
    expect(base64Length(3)).toBe(4);
    expect(base64Length(4)).toBe(8);
  });
});
