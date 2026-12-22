import { Encoder, loadEncoder } from '../../text-tools/utils/token-cost';
import { charStarts, chunkCount, chunkText, normalizeSettings, segmentsOf, summarize, tokenStarts, wordStarts } from './rag-chunker';

/** One token per UTF-8 byte, so a character such as "é" is spread over two tokens like an emoji is in a real vocabulary. */
const byteEncoder: Encoder = {
  encode: text => Array.from(new TextEncoder().encode(text)),
  decode: tokens => new TextDecoder().decode(Uint8Array.from(tokens)),
};

describe('rag chunker', () => {
  describe('settings', () => {
    it('keeps the size at 1 or more and the overlap below the size', () => {
      expect(normalizeSettings(0, 5)).toEqual({ size: 1, overlap: 0 });
      expect(normalizeSettings(10, 10)).toEqual({ size: 10, overlap: 9 });
      expect(normalizeSettings('12.7', '-3')).toEqual({ size: 12, overlap: 0 });
      expect(normalizeSettings(undefined, undefined)).toEqual({ size: 1, overlap: 0 });
    });
  });

  describe('unit starts', () => {
    it('counts a surrogate pair as one character', () => {
      expect(charStarts('a😀b')).toEqual([0, 1, 3]);
    });

    it('starts the first word at 0 and gives spaces to the word before them', () => {
      expect(wordStarts('  hello big world')).toEqual([0, 8, 12]);
      expect(wordStarts('   ')).toEqual([]);
    });

    it('finds token starts and merges bytes that make one character', () => {
      expect(tokenStarts('aé', byteEncoder)).toEqual([0, 1, 2]);
      expect(tokenStarts('', byteEncoder)).toEqual([]);
    });

    it('slices real o200k tokens back into the original text', async () => {
      const encoder = await loadEncoder();
      const text = 'Hello world, naïve café 😀 — done.';
      const starts = tokenStarts(text, encoder);
      expect(starts.length).toBe(encoder.encode(text).length);
      expect(starts.every((start, index) => index === 0 || start >= starts[index - 1])).toBeTrue();
      const chunks = chunkText(text, starts, { size: 3, overlap: 0 });
      expect(chunks.map(chunk => chunk.text).join('')).toBe(text);
    });
  });

  describe('chunkText', () => {
    it('slides a window of size characters by size minus overlap', () => {
      const text = 'abcdefghij';
      const chunks = chunkText(text, charStarts(text), { size: 4, overlap: 1 });
      expect(chunks.map(chunk => chunk.text)).toEqual(['abcd', 'defg', 'ghij']);
      expect(chunks.map(chunk => chunk.overlapChars)).toEqual([0, 1, 1]);
      expect(chunks.map(chunk => chunk.size)).toEqual([4, 4, 4]);
    });

    it('ends with a shorter chunk when the text does not divide evenly', () => {
      const text = 'abcdefg';
      const chunks = chunkText(text, charStarts(text), { size: 3, overlap: 0 });
      expect(chunks.map(chunk => chunk.text)).toEqual(['abc', 'def', 'g']);
      expect(chunks[2].size).toBe(1);
    });

    it('splits by words and keeps the spaces after each word', () => {
      const text = 'one two three four five';
      const chunks = chunkText(text, wordStarts(text), { size: 2, overlap: 1 });
      expect(chunks.map(chunk => chunk.text)).toEqual(['one two ', 'two three ', 'three four ', 'four five']);
    });

    it('returns no chunks for empty text', () => {
      expect(chunkText('', charStarts(''), { size: 4, overlap: 0 })).toEqual([]);
    });

    it('flags chunks that start inside a word or a sentence', () => {
      const text = 'First sentence. Second one here.';
      const chunks = chunkText(text, charStarts(text), { size: 20, overlap: 0 });
      expect(chunks[0].startsMidWord).toBeFalse();
      expect(chunks[0].startsMidSentence).toBeFalse();
      expect(chunks[0].endsMidWord).toBeTrue();
      expect(chunks[1].startsMidWord).toBeTrue();
      expect(chunks[1].startsMidSentence).toBeTrue();
    });

    it('does not flag a chunk that starts at a sentence or line start', () => {
      const text = 'One. Two.\nThree';
      const chunks = chunkText(text, wordStarts(text), { size: 1, overlap: 0 });
      expect(chunks.map(chunk => chunk.startsMidSentence)).toEqual([false, false, false]);
    });

    it('never leaves a chunk empty when characters are spread over several tokens', () => {
      const text = 'aéb';
      const chunks = chunkText(text, tokenStarts(text, byteEncoder), { size: 1, overlap: 0 });
      expect(chunks.every(chunk => chunk.text.length > 0)).toBeTrue();
      expect(chunks.map(chunk => chunk.text).join('')).toBe(text);
    });
  });

  describe('chunkCount', () => {
    it('matches the number of chunks chunkText makes', () => {
      for (const [length, size, overlap] of [[10, 4, 1], [7, 3, 0], [3, 10, 2], [1000, 100, 99], [5, 4, 3], [0, 4, 0]]) {
        const text = 'x'.repeat(length);
        const settings = { size, overlap };
        expect(chunkCount(length, settings)).withContext(`${length}/${size}/${overlap}`).toBe(chunkText(text, charStarts(text), settings).length);
      }
    });
  });

  describe('segmentsOf', () => {
    it('cuts the text at every chunk edge and marks the overlap', () => {
      const text = 'abcdefghij';
      const chunks = chunkText(text, charStarts(text), { size: 4, overlap: 1 });
      const segments = segmentsOf(text, chunks);
      expect(segments.map(segment => segment.text)).toEqual(['abc', 'd', 'ef', 'g', 'hij']);
      expect(segments.map(segment => segment.count)).toEqual([1, 2, 1, 2, 1]);
      expect(segments.map(segment => segment.first)).toEqual([0, 0, 1, 1, 2]);
      expect(segments.map(segment => segment.text).join('')).toBe(text);
    });

    it('is one segment for a single chunk', () => {
      const text = 'short';
      const segments = segmentsOf(text, chunkText(text, charStarts(text), { size: 100, overlap: 0 }));
      expect(segments.length).toBe(1);
      expect(segments[0].count).toBe(1);
    });

    it('reports every chunk that covers a heavy overlap', () => {
      const text = 'abcdefgh';
      const segments = segmentsOf(text, chunkText(text, charStarts(text), { size: 4, overlap: 3 }));
      expect(segments.some(segment => segment.count === 4)).toBeTrue();
      expect(segments.map(segment => segment.text).join('')).toBe(text);
    });
  });

  describe('summarize', () => {
    it('counts chunks, the average size and the cuts', () => {
      const text = 'First sentence. Second one here.';
      const summary = summarize(chunkText(text, charStarts(text), { size: 20, overlap: 0 }));
      expect(summary).toEqual({ chunks: 2, averageSize: 16, wordCuts: 1, sentenceCuts: 1 });
      expect(summarize([]).averageSize).toBe(0);
    });
  });
});
