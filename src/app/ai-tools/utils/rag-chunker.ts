import { Encoder } from '../../text-tools/utils/token-cost';

export type ChunkUnit = 'chars' | 'words' | 'tokens';

/** Longest document the page splits. Longer text is cut off, so the highlight view stays responsive. */
export const MAX_CHUNK_TEXT = 200_000;

export interface ChunkSettings {
  readonly size: number;
  readonly overlap: number;
}

export interface Chunk {
  readonly index: number;
  /** Where the chunk starts and ends in the document, in UTF-16 code units (as `String.slice` counts). */
  readonly start: number;
  readonly end: number;
  /** Length in the chosen unit. */
  readonly size: number;
  /** How many characters at the start repeat the end of the previous chunk. */
  readonly overlapChars: number;
  readonly text: string;
  readonly startsMidWord: boolean;
  readonly endsMidWord: boolean;
  readonly startsMidSentence: boolean;
}

/** A stretch of the document that lies between two chunk edges and so belongs to the same chunks throughout. */
export interface Segment {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  /** Index of the first chunk that covers it. */
  readonly first: number;
  /** How many chunks cover it. More than one means an overlap. */
  readonly count: number;
}

export interface ChunkSummary {
  readonly chunks: number;
  readonly averageSize: number;
  /** Chunks that start inside a word. */
  readonly wordCuts: number;
  /** Chunk starts that are not at the start of a sentence or line. */
  readonly sentenceCuts: number;
}

/** Whole numbers with `size` at least 1 and `overlap` from 0 to one less than `size`. */
export function normalizeSettings(size: unknown, overlap: unknown): ChunkSettings {
  const wholeSize = Math.max(1, Math.floor(Number(size) || 0));
  const wholeOverlap = Math.max(0, Math.floor(Number(overlap) || 0));
  return { size: wholeSize, overlap: Math.min(wholeOverlap, wholeSize - 1) };
}

/** Where every character (code point, so a surrogate pair stays whole) starts. */
export function charStarts(text: string): number[] {
  const starts: number[] = [];
  for (let index = 0; index < text.length; ) {
    starts.push(index);
    index += (text.codePointAt(index) ?? 0) > 0xffff ? 2 : 1;
  }
  return starts;
}

/** Where every word starts. A word owns the spaces after it, and the first word also owns any leading space. */
export function wordStarts(text: string): number[] {
  const starts = Array.from(text.matchAll(/\S+/g), match => match.index);
  if (starts.length > 0) {
    starts[0] = 0;
  }
  return starts;
}

/**
 * Where every o200k_base token starts. A character that is spread over several tokens (an emoji, for example)
 * belongs to the first of them, and the others are empty, so the count of tokens stays the real one.
 */
export function tokenStarts(text: string, encoder: Encoder): number[] {
  const starts: number[] = [];
  let offset = 0;
  let pending: number[] = [];
  const flush = (piece: string) => {
    const length = Math.min(piece.length, text.length - offset);
    pending.forEach((_, position) => starts.push(position === 0 ? offset : offset + length));
    offset += length;
    pending = [];
  };
  for (const token of encoder.encode(text)) {
    pending.push(token);
    const piece = encoder.decode(pending);
    // A trailing U+FFFD means the character is not complete yet. A UTF-8 character has at most four bytes.
    if (!piece.endsWith('\uFFFD') || pending.length >= 4) {
      flush(piece);
    }
  }
  if (pending.length > 0) {
    flush(encoder.decode(pending));
  }
  return starts;
}

/** How many chunks `chunkText` makes for `units` units, worked out without making them. */
export function chunkCount(units: number, settings: ChunkSettings): number {
  const step = Math.max(1, settings.size - settings.overlap);
  return units <= settings.size ? Math.min(units, 1) : Math.ceil((units - settings.overlap) / step);
}

/** Cuts the text into windows of `size` units that advance by `size - overlap`. `starts` are the unit start offsets. */
export function chunkText(text: string, starts: readonly number[], settings: ChunkSettings): Chunk[] {
  const units = starts.length;
  const step = Math.max(1, settings.size - settings.overlap);
  const chunks: Chunk[] = [];
  for (let first = 0; first < units; first += step) {
    const last = Math.min(first + settings.size, units);
    const start = starts[first];
    const end = last >= units ? text.length : starts[last];
    const previousEnd = chunks.length > 0 ? chunks[chunks.length - 1].end : start;
    // Units with no text (the later tokens of one emoji) can leave a window that holds nothing.
    if (end > start) {
      chunks.push({
        index: chunks.length,
        start,
        end,
        size: last - first,
        overlapChars: Math.max(0, Math.min(previousEnd, end) - start),
        text: text.slice(start, end),
        startsMidWord: start > 0 && insideWord(text, start),
        endsMidWord: end < text.length && insideWord(text, end),
        startsMidSentence: start > 0 && !atSentenceStart(text, start),
      });
    }
    if (last >= units) {
      break;
    }
  }
  return chunks;
}

/** The document in pieces that each belong to the same chunks, in order, for the highlight view. */
export function segmentsOf(text: string, chunks: readonly Chunk[]): Segment[] {
  const points = Array.from(new Set(chunks.flatMap(chunk => [chunk.start, chunk.end]))).sort((a, b) => a - b);
  const segments: Segment[] = [];
  let low = 0;
  let high = 0;
  for (let position = 0; position + 1 < points.length; position++) {
    const start = points[position];
    const end = points[position + 1];
    while (low < chunks.length && chunks[low].end <= start) {
      low++;
    }
    high = Math.max(high, low);
    while (high + 1 < chunks.length && chunks[high + 1].start <= start) {
      high++;
    }
    segments.push({ start, end, text: text.slice(start, end), first: low, count: Math.max(1, high - low + 1) });
  }
  return segments;
}

export function summarize(chunks: readonly Chunk[]): ChunkSummary {
  const total = chunks.reduce((sum, chunk) => sum + chunk.size, 0);
  return {
    chunks: chunks.length,
    averageSize: chunks.length > 0 ? Math.round(total / chunks.length) : 0,
    wordCuts: chunks.filter(chunk => chunk.startsMidWord).length,
    sentenceCuts: chunks.filter(chunk => chunk.startsMidSentence).length,
  };
}

/** True when the characters on both sides of `position` are not spaces, so the position is inside a word. */
function insideWord(text: string, position: number): boolean {
  return !/\s/.test(text[position - 1]) && !/\s/.test(text[position]);
}

/** A sentence starts after `.`, `!` or `?`, or after a line break. */
function atSentenceStart(text: string, position: number): boolean {
  let index = position - 1;
  let lineBreak = false;
  while (index >= 0 && /\s/.test(text[index])) {
    lineBreak ||= text[index] === '\n';
    index--;
  }
  return index < 0 || lineBreak || '.!?'.includes(text[index]);
}
