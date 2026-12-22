import { generateFromPattern, Rng } from './mock-pattern';
import {
  AREA_CODES, CITIES, COMPANY_KINDS, COMPANY_STEMS, COUNTRIES, COUNTRY_CODES, CURRENCIES, EMAIL_DOMAINS, FILLER_WORDS,
  FIRST_NAMES, GENDERS, JOB_TITLES, LAST_NAMES, LOCALES, STATES, STREET_KINDS, STREETS, TIME_ZONES, WORDS
} from './mock-words';

type Schema = Record<string, unknown>;

interface Person {
  readonly first: string;
  readonly last: string;
}

/** What one object shares between its fields, so a record's name, username and email agree. */
interface Scope {
  person?: Person;
}

export interface MockOptions {
  readonly count: number;
  readonly seed: number;
}

export const MOCK_MAX_COUNT = 1000;
/** Nesting deeper than this means a `$ref` loop that never ends. */
const MAX_DEPTH = 24;
/** Below this depth optional properties and unrequested array items are left out, so recursive schemas end. */
const OPTIONAL_DEPTH = 5;
const MAX_REF_HOPS = 30;
const RETRIES = 40;
const DAY = 86_400_000;
/** Generated dates are measured from a fixed day, so a seed gives the same output on any date. */
const BASE_DATE = Date.UTC(2025, 5, 15);

const isObject = (value: unknown): value is Schema => typeof value === 'object' && value !== null && !Array.isArray(value);
const numberOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const clone = <T>(value: T): T => (value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T));
const textLength = (text: string): number => Array.from(text).length;
const cut = (text: string, size: number): string => Array.from(text).slice(0, size).join('');
const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const slugOf = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const decimalsOf = (value: number): number => Math.min(8, (String(value).split('.')[1] ?? '').length);
const round = (value: number, decimals: number): number => Number(value.toFixed(decimals));

/** Keywords where a second schema can only narrow the first, so the stricter bound wins. */
const RAISE_KEYWORDS = ['minimum', 'exclusiveMinimum', 'minLength', 'minItems', 'minProperties'] as const;
const LOWER_KEYWORDS = ['maximum', 'exclusiveMaximum', 'maxLength', 'maxItems', 'maxProperties'] as const;

function mergeSchemas(base: Schema, extra: Schema): Schema {
  const merged: Schema = { ...base, ...extra };
  if (isObject(base.properties) && isObject(extra.properties)) {
    const properties: Schema = { ...base.properties };
    for (const [name, sub] of Object.entries(extra.properties)) {
      const existing = properties[name];
      properties[name] = isObject(existing) && isObject(sub) ? mergeSchemas(existing, sub) : sub;
    }
    merged.properties = properties;
  }
  if (Array.isArray(base.required) && Array.isArray(extra.required)) {
    merged.required = Array.from(new Set([...base.required, ...extra.required]));
  }
  for (const keyword of RAISE_KEYWORDS) {
    const [a, b] = [numberOf(base[keyword]), numberOf(extra[keyword])];
    if (a !== undefined && b !== undefined) {
      merged[keyword] = Math.max(a, b);
    }
  }
  for (const keyword of LOWER_KEYWORDS) {
    const [a, b] = [numberOf(base[keyword]), numberOf(extra[keyword])];
    if (a !== undefined && b !== undefined) {
      merged[keyword] = Math.min(a, b);
    }
  }
  return merged;
}

/** Plain-range defaults for numbers that are not bounded by the schema, chosen by what the field is called. */
function numberDefaults(key: string): readonly [number, number] {
  if (/^(age)$/.test(key)) return [18, 80];
  if (/^(year|birthyear)$/.test(key)) return [1990, 2025];
  if (/(price|cost|amount|total|fee|balance|subtotal)$/.test(key)) return [1, 500];
  if (/(salary|income|revenue)$/.test(key)) return [30000, 150000];
  if (/(rating|score|stars)$/.test(key)) return [1, 5];
  if (/^(lat|latitude)$/.test(key)) return [-60, 70];
  if (/^(lng|lon|long|longitude)$/.test(key)) return [-180, 180];
  if (/(quantity|qty|stock|count|items)$/.test(key)) return [1, 50];
  if (/^(width|height)$/.test(key)) return [100, 1200];
  if (/(percent|percentage|progress)$/.test(key)) return [0, 100];
  return [0, 1000];
}

class Generator {
  private readonly rng: Rng;
  private index = 0;

  constructor(
    private readonly root: Schema,
    seed: number
  ) {
    this.rng = new Rng(seed);
  }

  record(schema: unknown, index: number): unknown {
    this.index = index;
    return this.value(schema, '', {}, 0, '$');
  }

  // Schema resolution

  private resolve(input: unknown, path: string, hops = 0): Schema {
    if (input === undefined || input === true) {
      return {};
    }
    if (input === false) {
      throw new Error(`${path}: the schema "false" allows no value.`);
    }
    if (!isObject(input)) {
      throw new Error(`${path}: a schema must be an object.`);
    }
    if (hops > MAX_REF_HOPS) {
      throw new Error(`${path}: $ref points at itself.`);
    }
    let schema = input;
    if (typeof schema.$ref === 'string') {
      const { $ref, ...siblings } = schema;
      schema = mergeSchemas(this.resolve(this.dereference($ref, path), path, hops + 1), siblings);
    }
    if (Array.isArray(schema.allOf)) {
      const { allOf, ...siblings } = schema;
      const parts = allOf.map(part => this.resolve(part, path, hops + 1));
      schema = mergeSchemas(parts.reduce<Schema>((all, part) => mergeSchemas(all, part), {}), siblings);
    }
    for (const keyword of ['oneOf', 'anyOf'] as const) {
      const options = schema[keyword];
      if (Array.isArray(options) && options.length) {
        const siblings = { ...schema };
        delete siblings[keyword];
        schema = mergeSchemas(siblings, this.resolve(this.rng.pick(options), path, hops + 1));
      }
    }
    return schema;
  }

  private dereference(ref: string, path: string): unknown {
    if (ref !== '#' && !ref.startsWith('#/')) {
      throw new Error(`${path}: only local references like "#/$defs/name" work, not "${ref}".`);
    }
    let node: unknown = this.root;
    for (const part of ref.slice(2).split('/').filter(Boolean)) {
      const name = decodeURIComponent(part).replace(/~1/g, '/').replace(/~0/g, '~');
      node = isObject(node) || Array.isArray(node) ? (node as Record<string, unknown>)[name] : undefined;
    }
    if (node === undefined) {
      throw new Error(`${path}: ${ref} was not found in the schema.`);
    }
    return node;
  }

  private typeOf(schema: Schema): string {
    const declared = schema.type;
    const list = typeof declared === 'string' ? [declared] : Array.isArray(declared) ? declared.filter((item): item is string => typeof item === 'string') : [];
    if (list.length) {
      const concrete = list.filter(type => type !== 'null');
      if (!concrete.length) {
        return 'null';
      }
      return concrete.length < list.length && this.rng.chance(0.1) ? 'null' : this.rng.pick(concrete);
    }
    if ('properties' in schema || 'required' in schema || 'patternProperties' in schema) {
      return 'object';
    }
    if ('items' in schema || 'prefixItems' in schema) {
      return 'array';
    }
    if (['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'].some(keyword => keyword in schema)) {
      return 'number';
    }
    return 'string';
  }

  // Values

  private value(raw: unknown, key: string, scope: Scope, depth: number, path: string): unknown {
    if (depth > MAX_DEPTH) {
      throw new Error(`${path}: the schema nests too deep. Does a $ref loop forever?`);
    }
    const schema = this.resolve(raw, path);
    if ('const' in schema) {
      return clone(schema.const);
    }
    if (Array.isArray(schema.enum) && schema.enum.length) {
      return clone(this.rng.pick(schema.enum));
    }
    switch (this.typeOf(schema)) {
      case 'object':
        return this.object(schema, depth, path);
      case 'array':
        return this.array(schema, key, depth, path);
      case 'integer':
        return this.number(schema, key, true, depth, path);
      case 'number':
        return this.number(schema, key, false, depth, path);
      case 'boolean':
        return this.rng.chance(0.5);
      case 'null':
        return null;
      default:
        return this.string(schema, key, scope, path);
    }
  }

  private object(schema: Schema, depth: number, path: string): Record<string, unknown> {
    const properties = isObject(schema.properties) ? schema.properties : {};
    const required = new Set(Array.isArray(schema.required) ? schema.required.filter((name): name is string => typeof name === 'string') : []);
    const scope: Scope = {};
    const result: Record<string, unknown> = {};
    for (const [name, sub] of Object.entries(properties)) {
      if (!required.has(name) && (depth >= OPTIONAL_DEPTH || !this.rng.chance(0.85))) {
        continue;
      }
      result[name] = this.value(sub, name, scope, depth + 1, `${path}.${name}`);
    }
    for (const name of required) {
      if (!(name in result)) {
        result[name] = this.value({}, name, scope, depth + 1, `${path}.${name}`);
      }
    }
    return result;
  }

  private array(schema: Schema, key: string, depth: number, path: string): unknown[] {
    const minItems = numberOf(schema.minItems);
    const min = minItems ?? (depth >= OPTIONAL_DEPTH ? 0 : 1);
    const max = Math.max(min, numberOf(schema.maxItems) ?? (depth >= OPTIONAL_DEPTH ? min : Math.max(min, 4)));
    const itemPath = `${path}[]`;
    const prefix = Array.isArray(schema.prefixItems) ? schema.prefixItems : Array.isArray(schema.items) ? schema.items : null;
    if (prefix) {
      const tail = Array.isArray(schema.items) ? schema.additionalItems : schema.items;
      const items = prefix.map(item => this.value(item, key, {}, depth + 1, itemPath));
      for (let extra = prefix.length; extra < min && isObject(tail); extra++) {
        items.push(this.value(tail, key, {}, depth + 1, itemPath));
      }
      return items;
    }
    const count = this.rng.int(min, max);
    const items: unknown[] = [];
    const seen = new Set<string>();
    const unique = schema.uniqueItems === true;
    for (let attempt = 0; items.length < count && attempt < count * RETRIES; attempt++) {
      const item = this.value(schema.items, key, {}, depth + 1, itemPath);
      if (unique) {
        const fingerprint = JSON.stringify(item);
        if (seen.has(fingerprint)) {
          continue;
        }
        seen.add(fingerprint);
      }
      items.push(item);
    }
    return items;
  }

  private number(schema: Schema, key: string, integer: boolean, depth: number, path: string): number {
    const name = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    let low = numberOf(schema.minimum);
    let high = numberOf(schema.maximum);
    let lowOpen = false;
    let highOpen = false;
    const exclusiveLow = numberOf(schema.exclusiveMinimum);
    const exclusiveHigh = numberOf(schema.exclusiveMaximum);
    if (exclusiveLow !== undefined && (low === undefined || exclusiveLow >= low)) {
      [low, lowOpen] = [exclusiveLow, true];
    } else if (schema.exclusiveMinimum === true) {
      lowOpen = true;
    }
    if (exclusiveHigh !== undefined && (high === undefined || exclusiveHigh <= high)) {
      [high, highOpen] = [exclusiveHigh, true];
    } else if (schema.exclusiveMaximum === true) {
      highOpen = true;
    }
    if (integer && name === 'id' && depth === 1 && low === undefined && high === undefined && schema.multipleOf === undefined) {
      return this.index + 1;
    }
    const [defaultLow, defaultHigh] = numberDefaults(name);
    const span = defaultHigh - defaultLow;
    const from = low ?? (high === undefined ? defaultLow : Math.min(defaultLow, high - span));
    const to = high ?? (low === undefined ? defaultHigh : Math.max(defaultHigh, low + span));
    let step = numberOf(schema.multipleOf);
    if (step !== undefined && step <= 0) {
      step = undefined;
    }
    if (integer && (step === undefined || !Number.isInteger(step))) {
      step = 1;
    }
    if (step !== undefined) {
      let first = Math.ceil(from / step - 1e-9);
      let last = Math.floor(to / step + 1e-9);
      if (lowOpen && first * step <= from) {
        first++;
      }
      if (highOpen && last * step >= to) {
        last--;
      }
      if (first > last) {
        throw new Error(`${path}: no ${integer ? 'whole ' : ''}multiple of ${step} fits between ${from} and ${to}.`);
      }
      return round(this.rng.int(first, last) * step, decimalsOf(step));
    }
    const decimals = to - from < 1 ? 4 : 2;
    const value = round(this.rng.float(from, to), decimals);
    const outside = value < from || value > to || (lowOpen && value <= from) || (highOpen && value >= to);
    return outside ? round((from + to) / 2, decimals + 2) : value;
  }

  private string(schema: Schema, key: string, scope: Scope, path: string): string {
    const min = numberOf(schema.minLength) ?? 0;
    const max = numberOf(schema.maxLength) ?? Infinity;
    if (min > max) {
      throw new Error(`${path}: minLength ${min} is above maxLength ${max}.`);
    }
    let candidate = '';
    for (let attempt = 0; attempt < RETRIES; attempt++) {
      candidate = this.rawString(schema, key, scope, min, max, path);
      const size = textLength(candidate);
      if (size >= min && size <= max) {
        return candidate;
      }
    }
    return this.fit(candidate, min, max);
  }

  private rawString(schema: Schema, key: string, scope: Scope, min: number, max: number, path: string): string {
    if (typeof schema.pattern === 'string') {
      const unbounded = Number.isFinite(max) ? max : Math.max(8, min + 4);
      try {
        return generateFromPattern(schema.pattern, this.rng, unbounded);
      } catch (error) {
        throw new Error(`${path}: ${error instanceof Error ? error.message : 'bad pattern.'}`, { cause: error });
      }
    }
    if (typeof schema.format === 'string') {
      const formatted = this.formatted(schema.format, key, scope);
      if (formatted !== undefined) {
        return formatted;
      }
    }
    return this.named(key, scope) ?? this.fillText(min, max);
  }

  /** Pads a too-short string with letters and cuts a too-long one, when retries could not hit the length. */
  private fit(text: string, min: number, max: number): string {
    let result = textLength(text) > max ? cut(text, max) : text;
    while (textLength(result) < min) {
      result += String.fromCharCode(97 + this.rng.int(0, 25));
    }
    return result;
  }

  // Strings

  private person(scope: Scope): Person {
    scope.person ??= { first: this.rng.pick(FIRST_NAMES), last: this.rng.pick(LAST_NAMES) };
    return scope.person;
  }

  private digits(count: number): string {
    return Array.from({ length: count }, () => this.rng.int(0, 9)).join('');
  }

  private hex(count: number): string {
    return Array.from({ length: count }, () => '0123456789abcdef'[this.rng.int(0, 15)]).join('');
  }

  private word(): string {
    return this.rng.pick(WORDS);
  }

  private email(scope: Scope): string {
    const { first, last } = this.person(scope);
    const [f, l] = [first.toLowerCase(), last.toLowerCase()];
    const local = this.rng.pick([`${f}.${l}`, `${f}${l}`, `${f[0]}${l}`, `${f}_${l}`]);
    return `${local}${this.rng.chance(0.3) ? this.rng.int(1, 99) : ''}@${this.rng.pick(EMAIL_DOMAINS)}`;
  }

  private username(scope: Scope): string {
    const { first, last } = this.person(scope);
    const [f, l] = [first.toLowerCase(), last.toLowerCase()];
    const base = this.rng.pick([`${f}${l}`, `${f}.${l}`, `${f}_${l}`, `${f[0]}${l}`]);
    return `${base}${this.rng.chance(0.5) ? this.rng.int(1, 999) : ''}`;
  }

  private phone(): string {
    return `+1 (${this.rng.pick(AREA_CODES)}) 555-01${this.digits(2)}`;
  }

  private streetLine(): string {
    return `${this.rng.int(1, 9999)} ${this.rng.pick(STREETS)} ${this.rng.pick(STREET_KINDS)}`;
  }

  private company(): string {
    return `${this.rng.pick(COMPANY_STEMS)} ${this.rng.pick(COMPANY_KINDS)}`;
  }

  private ipv4(): string {
    const [a, b, c] = [this.rng.int(0, 255), this.rng.int(0, 255), this.rng.int(1, 254)];
    switch (this.rng.int(0, 2)) {
      case 0:
        return `10.${a}.${b}.${c}`;
      case 1:
        return `192.168.${b}.${c}`;
      default:
        return `172.${this.rng.int(16, 31)}.${b}.${c}`;
    }
  }

  private uri(): string {
    return `https://${this.word()}.example.com/${this.word()}/${this.word()}`;
  }

  private uuid(): string {
    return `${this.hex(8)}-${this.hex(4)}-4${this.hex(3)}-${this.rng.pick(['8', '9', 'a', 'b'])}${this.hex(3)}-${this.hex(12)}`;
  }

  private sentence(): string {
    const words = Array.from({ length: this.rng.int(4, 10) }, (_, index) => (index > 0 && this.rng.chance(0.25) ? this.rng.pick(FILLER_WORDS) : this.word()));
    return `${capitalize(words.join(' '))}.`;
  }

  /** Words up to a length between min and max. With no limits it makes a short phrase. */
  private fillText(min: number, max: number): string {
    const highest = Number.isFinite(max) ? max : Math.max(min, 40);
    const target = this.rng.int(Math.min(Math.max(min, 6), highest), highest);
    let text = '';
    while (textLength(text) < target) {
      text += (text ? ' ' : '') + this.word();
    }
    return capitalize(textLength(text) > highest ? cut(text, highest).trimEnd() : text);
  }

  private date(kind: 'date' | 'date-time' | 'time', key: string): string {
    const name = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    let [from, to] = [BASE_DATE - 3 * 365 * DAY, BASE_DATE];
    if (/birth|dob/.test(name)) {
      [from, to] = [Date.UTC(1950, 0, 1), Date.UTC(2006, 11, 31)];
    } else if (/expir|deadline|^(end|next|scheduled|renew)|due(at|date)?$|until/.test(name)) {
      [from, to] = [BASE_DATE, BASE_DATE + 2 * 365 * DAY];
    }
    const iso = new Date(Math.floor(this.rng.float(from, to) / 1000) * 1000).toISOString();
    return kind === 'date' ? iso.slice(0, 10) : kind === 'time' ? `${iso.slice(11, 19)}Z` : `${iso.slice(0, 19)}Z`;
  }

  /** A value for a `format` keyword, or undefined for formats this tool does not know. */
  private formatted(format: string, key: string, scope: Scope): string | undefined {
    switch (format) {
      case 'email':
      case 'idn-email':
        return this.email(scope);
      case 'uuid':
        return this.uuid();
      case 'date':
      case 'date-time':
      case 'time':
        return this.date(format, key);
      case 'uri':
      case 'url':
      case 'iri':
        return this.uri();
      case 'uri-reference':
        return `/${this.word()}/${this.word()}`;
      case 'hostname':
      case 'idn-hostname':
        return `${this.word()}.example.com`;
      case 'ipv4':
        return this.ipv4();
      case 'ipv6':
        return `2001:0db8:${Array.from({ length: 6 }, () => this.hex(4)).join(':')}`;
      case 'json-pointer':
        return `/${this.word()}/${this.rng.int(0, 9)}`;
      case 'regex':
        return '^[a-z]+$';
      case 'duration':
        return this.rng.chance(0.5) ? `P${this.rng.int(1, 30)}D` : `PT${this.rng.int(1, 12)}H`;
      case 'byte':
        return Array.from({ length: 4 * this.rng.int(3, 6) }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[this.rng.int(0, 63)]).join('');
      case 'password':
        return this.hex(12) + this.rng.pick(['!', '#', '$', '%']);
      case 'phone':
        return this.phone();
      default:
        return undefined;
    }
  }

  /** A realistic string guessed from the property name, such as `city` or `firstName`. */
  private named(key: string, scope: Scope): string | undefined {
    if (/^id$|_id$|[a-z]Id$|^(uuid|guid)$/i.test(key)) {
      return this.uuid();
    }
    const name = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    const single = name.endsWith('s') ? name.slice(0, -1) : name;
    const is = (...names: string[]): boolean => names.includes(name) || names.includes(single);
    if (is('firstname', 'givenname', 'forename', 'fname')) return this.person(scope).first;
    if (is('lastname', 'surname', 'familyname', 'lname')) return this.person(scope).last;
    if (is('username', 'login', 'handle', 'nickname', 'screenname')) return this.username(scope);
    if (is('name', 'fullname', 'displayname') || /^(customer|author|owner|contact|employee|member|person)name$/.test(name)) {
      const { first, last } = this.person(scope);
      return `${first} ${last}`;
    }
    if (name === 'mail' || /email$/.test(name)) return this.email(scope);
    if (/phone|mobile|telephone|^tel$|^cell/.test(name)) return this.phone();
    if (is('city', 'town')) return this.rng.pick(CITIES);
    if (is('countrycode')) return this.rng.pick(COUNTRY_CODES);
    if (is('country')) return this.rng.pick(COUNTRIES);
    if (is('state', 'province', 'region')) return this.rng.pick(STATES);
    if (is('zip', 'zipcode', 'postcode', 'postalcode')) return this.digits(5);
    if (is('street', 'streetaddress', 'address', 'addressline1', 'address1')) return this.streetLine();
    if (is('company', 'companyname', 'organization', 'organisation', 'employer', 'org', 'business')) return this.company();
    if (is('jobtitle', 'occupation', 'profession', 'position', 'jobrole')) return this.rng.pick(JOB_TITLES);
    if (is('avatar', 'avatarurl', 'photo', 'photourl', 'picture', 'image', 'imageurl', 'thumbnail', 'profilepicture', 'logo')) {
      return `https://cdn.example.com/${this.word()}-${this.rng.int(1, 999)}.jpg`;
    }
    if (is('website', 'url', 'homepage', 'link', 'profileurl', 'permalink')) return this.uri();
    if (is('bio', 'about', 'description', 'summary', 'comment', 'note', 'message', 'body', 'content', 'text', 'detail')) {
      return Array.from({ length: this.rng.int(1, 3) }, () => this.sentence()).join(' ');
    }
    if (is('title', 'subject', 'headline')) {
      return Array.from({ length: this.rng.int(3, 6) }, () => capitalize(this.word())).join(' ');
    }
    if (is('password', 'passwd')) return this.hex(12) + this.rng.pick(['!', '#', '$', '%']);
    if (is('color', 'colour', 'hex')) return `#${this.hex(6)}`;
    if (is('gender', 'sex')) return this.rng.pick(GENDERS);
    if (is('timezone', 'tz')) return this.rng.pick(TIME_ZONES);
    if (is('locale', 'lang', 'language')) return this.rng.pick(LOCALES);
    if (is('currency', 'currencycode')) return this.rng.pick(CURRENCIES);
    if (is('ip', 'ipaddress')) return this.ipv4();
    if (is('slug')) return slugOf(`${this.word()} ${this.word()} ${this.word()}`);
    if (is('token', 'apikey', 'secret', 'hash', 'accesstoken')) return this.hex(32);
    if (is('tag', 'label', 'category', 'keyword', 'skill', 'hobby', 'interest')) return this.word();
    return undefined;
  }
}

/**
 * Makes `count` fake records that fit a JSON Schema. The schema describes one record. A schema whose
 * top level is an array of items describes its items instead. The same schema, count and seed always
 * give the same records.
 */
export function mockRecords(schema: unknown, options: MockOptions): unknown[] {
  if (schema !== true && !isObject(schema)) {
    throw new Error('A JSON Schema must be a JSON object.');
  }
  const root: Schema = schema === true ? {} : schema;
  const count = Math.min(MOCK_MAX_COUNT, Math.max(1, Math.floor(options.count) || 1));
  const generator = new Generator(root, options.seed);
  const record = root.type === 'array' && (isObject(root.items) || root.items === true) ? root.items : root;
  return Array.from({ length: count }, (_, index) => generator.record(record, index));
}

/** The records for a schema given as JSON text, as indented JSON text. */
export function mockData(schemaText: string, options: MockOptions): string {
  let schema: unknown;
  try {
    schema = JSON.parse(schemaText);
  } catch (error) {
    throw new Error(`The schema is not valid JSON: ${error instanceof Error ? error.message : 'parse error'}`, { cause: error });
  }
  return JSON.stringify(mockRecords(schema, options), null, 2);
}
