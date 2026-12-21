import { FontsData } from './models/fonts-data';

export interface FontLanguage {
  readonly id: string;
  /** Name shown in the language picker. */
  readonly label: string;
  /** Catalog subsets that carry this script. A font supports the language when it lists any of them. */
  readonly subsets: readonly string[];
  /** BCP 47 tag for the sample, so the browser picks the right glyph variants (Han characters differ by language). */
  readonly lang: string;
  /** Sample sentence. Missing for plain Latin, where the family name is the sample. */
  readonly sample?: string;
  readonly rtl?: boolean;
}

/** Languages offered for checking a font, in picker order. Each covers a script the catalog has families for. */
export const FONT_LANGUAGES: readonly FontLanguage[] = [
  { id: 'latin', label: 'English (Latin)', subsets: ['latin'], lang: 'en' },
  { id: 'latin-ext', label: 'Latin Extended (Polish, Turkish, Czech)', subsets: ['latin-ext'], lang: 'pl', sample: 'Zażółć gęślą jaźń. İstanbul’da şağ çıkış.' },
  { id: 'vietnamese', label: 'Vietnamese', subsets: ['vietnamese'], lang: 'vi', sample: 'Tiếng Việt: xin chào thế giới, đây là mẫu chữ.' },
  { id: 'cyrillic', label: 'Russian (Cyrillic)', subsets: ['cyrillic', 'cyrillic-ext'], lang: 'ru', sample: 'Съешь же ещё этих мягких французских булок, да выпей чаю.' },
  { id: 'greek', label: 'Greek', subsets: ['greek', 'greek-ext'], lang: 'el', sample: 'Ξεσκεπάζω την ψυχοφθόρα βδελυγμία. Γειά σου κόσμε!' },
  { id: 'devanagari', label: 'Hindi (Devanagari)', subsets: ['devanagari'], lang: 'hi', sample: 'नमस्ते दुनिया! यह फ़ॉन्ट का नमूना है।' },
  { id: 'bengali', label: 'Bengali', subsets: ['bengali'], lang: 'bn', sample: 'হ্যালো বিশ্ব! এটি একটি ফন্টের নমুনা।' },
  { id: 'tamil', label: 'Tamil', subsets: ['tamil'], lang: 'ta', sample: 'வணக்கம் உலகம்! இது எழுத்துரு மாதிரி.' },
  { id: 'telugu', label: 'Telugu', subsets: ['telugu'], lang: 'te', sample: 'హలో ప్రపంచం! ఇది ఫాంట్ నమూనా.' },
  { id: 'gujarati', label: 'Gujarati', subsets: ['gujarati'], lang: 'gu', sample: 'નમસ્તે દુનિયા! આ ફોન્ટનો નમૂનો છે.' },
  { id: 'gurmukhi', label: 'Punjabi (Gurmukhi)', subsets: ['gurmukhi'], lang: 'pa', sample: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਦੁਨੀਆ! ਇਹ ਫੌਂਟ ਦਾ ਨਮੂਨਾ ਹੈ।' },
  { id: 'kannada', label: 'Kannada', subsets: ['kannada'], lang: 'kn', sample: 'ಹಲೋ ವಿಶ್ವ! ಇದು ಫಾಂಟ್ ಮಾದರಿ.' },
  { id: 'malayalam', label: 'Malayalam', subsets: ['malayalam'], lang: 'ml', sample: 'ഹലോ ലോകം! ഇത് ഫോണ്ട് സാമ്പിൾ ആണ്.' },
  { id: 'arabic', label: 'Arabic', subsets: ['arabic'], lang: 'ar', rtl: true, sample: 'نص تجريبي لعرض الخط العربي. مرحبا بالعالم!' },
  { id: 'hebrew', label: 'Hebrew', subsets: ['hebrew'], lang: 'he', rtl: true, sample: 'שלום עולם! זוהי דוגמה לגופן עברי.' },
  { id: 'thai', label: 'Thai', subsets: ['thai'], lang: 'th', sample: 'สวัสดีชาวโลก! นี่คือตัวอย่างฟอนต์ภาษาไทย' },
  { id: 'khmer', label: 'Khmer', subsets: ['khmer'], lang: 'km', sample: 'សួស្តីពិភពលោក! នេះគឺជាគំរូពុម្ពអក្សរ។' },
  { id: 'chinese-simplified', label: 'Chinese, Simplified', subsets: ['chinese-simplified'], lang: 'zh-Hans', sample: '快速的棕色狐狸跳过了懒狗。你好，世界！' },
  { id: 'chinese-traditional', label: 'Chinese, Traditional', subsets: ['chinese-traditional', 'chinese-hongkong'], lang: 'zh-Hant', sample: '快速的棕色狐狸跳過了懶狗。你好，世界！' },
  { id: 'japanese', label: 'Japanese', subsets: ['japanese'], lang: 'ja', sample: '素早い茶色の狐が怠け者の犬を飛び越える。こんにちは世界！' },
  { id: 'korean', label: 'Korean', subsets: ['korean'], lang: 'ko', sample: '다람쥐 헌 쳇바퀴에 타고파. 안녕하세요 세계!' }
];

/** Subsets whose files are around a megabyte. Previews of these use a tiny per-sample file where one exists. */
export const LARGE_SUBSETS: ReadonlySet<string> = new Set(['japanese', 'korean', 'chinese-simplified', 'chinese-traditional', 'chinese-hongkong']);

export function languageById(id: string | null): FontLanguage | null {
  return id ? (FONT_LANGUAGES.find(language => language.id === id) ?? null) : null;
}

/** The catalog subset this font offers for the language, or null when the font does not cover it. */
export function subsetFor(font: Pick<FontsData, 'subsets'>, language: FontLanguage): string | null {
  return language.subsets.find(subset => font.subsets?.includes(subset)) ?? null;
}

export function supportsLanguage(font: Pick<FontsData, 'subsets'>, language: FontLanguage): boolean {
  return subsetFor(font, language) !== null;
}

/** Languages a font covers, in picker order. */
export function languagesOf(font: Pick<FontsData, 'subsets'>): FontLanguage[] {
  return FONT_LANGUAGES.filter(language => supportsLanguage(font, language));
}
