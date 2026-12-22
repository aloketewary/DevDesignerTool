import { parseColor } from '../../colors/utils/color-tools';
import { parseCidr } from '../../devops-tools/utils/cidr';
import { parseCron } from '../../text-tools/utils/cron';
import { toolRef } from './tool-nav';

export const DETECTED_KINDS = [
  'jwt', 'json', 'openapi', 'base64', 'urlencoded', 'url', 'curl', 'timestamp', 'isotime', 'cron', 'sql', 'color',
  'number', 'chmod', 'docker', 'env', 'cidr', 'ip', 'svg',
] as const;

export type DetectedKind = (typeof DETECTED_KINDS)[number];

export interface Detection {
  readonly kind: DetectedKind;
  /** The page of the tool that fits, such as `/text/jwt`. */
  readonly path: string;
  /** Translation key of the tool's name. */
  readonly labelKey: string;
  /** `high` is a strong match. `medium` is a likely one, shown where the user asked for suggestions. */
  readonly confidence: 'high' | 'medium';
  /** Page query parameters, for a tool that reads its input from the address (the color inspector). */
  readonly queryParams?: Readonly<Record<string, string>>;
  /** What to hand to the tool, when it differs from what was pasted (a token without its `Bearer ` prefix). */
  readonly text?: string;
  /** Open the tool in its decode mode. */
  readonly direction?: 'decode';
}

/** Longer text is not looked at: parsing it would stall the page, and it is not a snippet someone pasted to inspect. */
export const MAX_DETECT_LENGTH = 500_000;

const COLOR_INSPECTOR = { path: '/colors/inspector', labelKey: 'SEARCH.DEST.INSPECTOR' };

function toolDetection(kind: DetectedKind, path: string, confidence: Detection['confidence'], extra: Partial<Detection> = {}): Detection {
  const ref = toolRef(path);
  if (!ref) {
    throw new Error(`${path} is not a tool page`);
  }
  return { kind, path, labelKey: ref.labelKey, confidence, ...extra };
}

/** Decodes Base64 or Base64URL to UTF-8 text, or returns null when it is not valid text. */
function decodeBase64Text(value: string): string | null {
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** True when text has control characters other than tab and line breaks, or a replacement character: it is not text. */
function hasBinaryCharacters(text: string): boolean {
  return Array.from(text).some(char => {
    const code = char.codePointAt(0) ?? 0;
    return (code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 0xfffd;
  });
}

function parseJsonValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isObjectOrArray(value: unknown): value is Record<string, unknown> | unknown[] {
  return typeof value === 'object' && value !== null;
}

function detectJwt(text: string): Detection[] {
  const token = text.replace(/^(authorization:\s*)?bearer\s+/i, '');
  if (!/^[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*$/.test(token)) {
    return [];
  }
  const header = decodeBase64Text(token.split('.')[0]);
  const parsed = header === null ? undefined : parseJsonValue(header);
  if (!isObjectOrArray(parsed) || Array.isArray(parsed) || !('alg' in parsed || 'typ' in parsed)) {
    return [];
  }
  return [toolDetection('jwt', '/text/jwt', 'high', token === text ? {} : { text: token })];
}

function detectJson(text: string): Detection[] {
  if (!/^[{[]/.test(text)) {
    return [];
  }
  const parsed = parseJsonValue(text);
  if (isObjectOrArray(parsed)) {
    const found = [toolDetection('json', '/json/format', 'high')];
    if (!Array.isArray(parsed) && (typeof parsed['openapi'] === 'string' || typeof parsed['swagger'] === 'string')) {
      found.push(toolDetection('openapi', '/json/openapi', 'high'));
    }
    return found;
  }
  // Something that is almost JSON still goes to the formatter, which says where it breaks.
  return /[}\]]$/.test(text) && text.includes('"') ? [toolDetection('json', '/json/format', 'medium')] : [];
}

function detectBase64(text: string): Detection[] {
  if (text.length < 16 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(text) || /^\d+$/.test(text) || text.includes('.')) {
    return [];
  }
  const decoded = decodeBase64Text(text);
  if (decoded === null || decoded.length < 4 || hasBinaryCharacters(decoded)) {
    return [];
  }
  if (isObjectOrArray(parseJsonValue(decoded))) {
    return [toolDetection('base64', '/text/base64', 'high', { direction: 'decode' })];
  }
  return /[\s{}[\]":=/.]/.test(decoded) ? [toolDetection('base64', '/text/base64', 'medium', { direction: 'decode' })] : [];
}

function detectUrl(text: string): Detection[] {
  if (/^(https?|ftp|wss?):\/\/\S+$/i.test(text)) {
    return [toolDetection('url', '/text/urlparts', 'high')];
  }
  if (!/\s/.test(text) && (text.match(/%[0-9A-Fa-f]{2}/g)?.length ?? 0) >= 2) {
    return [toolDetection('urlencoded', '/text/url', 'medium', { direction: 'decode' })];
  }
  return [];
}

function detectTime(text: string): Detection[] {
  if (/^\d{10}$/.test(text) || /^\d{13}$/.test(text)) {
    const seconds = text.length === 10 ? Number(text) : Number(text) / 1000;
    return seconds >= 946_684_800 && seconds <= 4_102_444_800 ? [toolDetection('timestamp', '/text/time', 'medium')] : [];
  }
  if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(text) && !Number.isNaN(Date.parse(text))) {
    return [toolDetection('isotime', '/text/time', 'medium')];
  }
  return [];
}

function detectCron(text: string): Detection[] {
  if (text.includes('\n') || !(/^@\w+$/.test(text) || (/\s/.test(text) && /[*/]/.test(text)))) {
    return [];
  }
  try {
    parseCron(text);
    return [toolDetection('cron', '/text/cron', 'medium')];
  } catch {
    return [];
  }
}

function detectSql(text: string): Detection[] {
  const sql = /^(select\b[\s\S]+\bfrom\b|insert\s+into\b|update\b[\s\S]+\bset\b|delete\s+from\b|create\s+(table|index|view)\b|with\b[\s\S]+\bselect\b)/i;
  return sql.test(text) ? [toolDetection('sql', '/text/sql', 'medium')] : [];
}

function detectColor(text: string): Detection[] {
  if (!/^(#|rgba?\(|hsla?\(|oklch\()/i.test(text) || text.includes('\n')) {
    return [];
  }
  const color = parseColor(text);
  return color ? [{ kind: 'color', ...COLOR_INSPECTOR, confidence: 'high', queryParams: { c: color.hex } }] : [];
}

function detectNumber(text: string): Detection[] {
  return /^[+-]?(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+)$/.test(text) ? [toolDetection('number', '/text/numbers', 'medium')] : [];
}

function detectChmod(text: string): Detection[] {
  return /^[-dlcbps]?[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(text) ? [toolDetection('chmod', '/text/chmod', 'medium')] : [];
}

function detectCommand(text: string): Detection[] {
  if (/^(\$\s+)?curl\s/i.test(text)) {
    return [toolDetection('curl', '/text/curl', 'high')];
  }
  if (/^(\$\s+)?(sudo\s+)?docker\s+(container\s+)?run\s/.test(text)) {
    return [toolDetection('docker', '/devops/docker', 'high')];
  }
  return [];
}

function detectEnv(text: string): Detection[] {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  const assignments = lines.filter(line => /^(export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=/.test(line)).length;
  return lines.length >= 2 && assignments >= 2 && assignments / lines.length >= 0.7 ? [toolDetection('env', '/devops/env', 'medium')] : [];
}

function detectNetwork(text: string): Detection[] {
  const spaced = /^\d{1,3}(\.\d{1,3}){3}[ \t]+\d{1,3}(\.\d{1,3}){3}$/.test(text);
  const looksIpv4 = spaced || /^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2}|\/\d{1,3}(\.\d{1,3}){3})?$/.test(text);
  const looksIpv6 = /^[0-9a-fA-F:.]+(\/\d{1,3})?$/.test(text) && (text.match(/:/g)?.length ?? 0) >= 2;
  if (!looksIpv4 && !looksIpv6) {
    return [];
  }
  try {
    parseCidr(text);
  } catch {
    return [];
  }
  const withMask = spaced || text.includes('/');
  return [toolDetection(withMask ? 'cidr' : 'ip', '/devops/cidr', withMask ? 'high' : 'medium')];
}

function detectSvg(text: string): Detection[] {
  return /^(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text) ? [toolDetection('svg', '/frontend/svg', 'high')] : [];
}

const DETECTORS: readonly ((text: string) => Detection[])[] = [
  detectJwt, detectCommand, detectSvg, detectJson, detectColor, detectUrl, detectNetwork, detectTime, detectNumber, detectChmod,
  detectCron, detectBase64, detectEnv, detectSql,
];

/**
 * What a pasted string looks like, and the tools that fit it. Strong matches come first, at most three are
 * returned, and nothing is guessed for empty or very long text. Pure: nothing is sent anywhere.
 */
export function detectInput(input: string): Detection[] {
  const text = input.trim();
  if (!text || text.length > MAX_DETECT_LENGTH) {
    return [];
  }
  const seen = new Set<string>();
  const found = DETECTORS.flatMap(detect => detect(text)).filter(item => !seen.has(item.path) && !!seen.add(item.path));
  return [...found.filter(item => item.confidence === 'high'), ...found.filter(item => item.confidence === 'medium')].slice(0, 3);
}
