// Changelog entries (changelog/<locale>.md, written by scripts/release.mjs)
// as release.mjs reads them back to publish a release's notes. Erasable
// TypeScript, so that Node runs it directly.

/** One changelog entry: its version, `YYYY-MM-DD` date and Markdown body. */
export interface Release {
  version: string;
  date: string;
  /** In the changelog's own language, Simplified Chinese. */
  notes: string;
  /** The body in other languages, by locale (`en-US`: changelog/en-US.md). */
  translations?: Record<string, string>;
}

// ---- Changelog ---------------------------------------------------------------

/** An entry heading as release.mjs writes it: `## [1.2.0](link) - 2026-10-12`, or without the link. */
const ENTRY = /^## \[?([^\]\s(]+)\]?(?:\([^)]*\))? - (\d{4}-\d{2}-\d{2})[ \t]*$/gm;
const HEADING = new RegExp(ENTRY.source);
/** Any second-level heading. */
const LEVEL_2 = /^ {0,3}##(?:[ \t]|$)/;

/** Every entry of a changelog, in file order (newest first). */
export function changelogEntries(markdown: string): Release[] {
  const text = markdown.replace(/\r\n/g, "\n");
  const headings = [...text.matchAll(ENTRY)];
  return headings.map((m, i) => ({
    version: m[1],
    date: m[2],
    notes: text.slice((m.index ?? 0) + m[0].length, headings[i + 1]?.index ?? text.length).trim(),
  }));
}

/**
 * `entries` with the body of the same version in `translated` (another
 * language's changelog, e.g. changelog/en-US.md) as their `locale` translation.
 */
export function withTranslation(entries: Release[], locale: string, translated: Release[]): Release[] {
  return entries.map((entry) => {
    const notes = translated.find((other) => other.version === entry.version)?.notes;
    return notes ? { ...entry, translations: { ...entry.translations, [locale]: notes } } : entry;
  });
}

/**
 * Second-level headings that are not entry headings, with their 1-based line
 * numbers. changelogEntries reads them as part of the entry above, so a
 * reworded entry heading silently merges two entries; release.mjs refuses them.
 */
export function strayHeadings(markdown: string): { line: number; text: string }[] {
  return markdown
    .replace(/\r\n/g, "\n")
    .split("\n")
    .flatMap((text, i) => (LEVEL_2.test(text) && !HEADING.test(text) ? [{ line: i + 1, text }] : []));
}

// ---- Translations ------------------------------------------------------------

/**
 * The shape of an entry's body, which a translation keeps: the number of list
 * items before the first `###` section and in each section after it.
 */
export function outline(notes: string): number[] {
  const counts = [0];
  for (const line of notes.replace(/\r\n/g, "\n").split("\n")) {
    if (/^###[ \t]/.test(line)) counts.push(0);
    else if (/^[-*][ \t]/.test(line)) counts[counts.length - 1]++;
  }
  return counts;
}

/** Han characters and the full-width punctuation around them. */
const HAN = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
/**
 * Simplified forms that neither Traditional Chinese nor Japanese writes: what
 * is left of the Simplified Chinese source in a translation into either.
 */
const SIMPLIFIED =
  /[\u8fd9\u4eec\u4e2a\u4e3a\u53d1\u8fdb\u65f6\u95f4\u8bf4\u5bf9\u52a8\u8fc7\u8fd8\u5173\u5f00\u95e8\u95ee\u9898\u5e94\u5904\u5b9e\u73b0\u8bbe\u5907\u52a1\u7f51\u9875\u663e\u89c6\u56fe\u8ba1\u5f55\u7edf\u8f6f\u50a8\u8fde\u94ae\u9519\u8bef\u7ea7\u6807\u7b7e\u9879\u5355\u51fb\u952e\u62a5\u6742\u53d8\u4ece\u9009\u62e9\u91ca\u76d8\u7edc\u7ebf\u542f\u95ed\u8f7d\u8bfb\u6d4b\u8bd5\u4ea7\u6362\u4e48\u6837\u79cd\u5386\u89c8\u4f18\u590d\u8282\u7c7b\u522b\u7b80\u8ba4\u8bc6\u8d44\u6001\u8bc1\u4e66\u957f\u4e1c\u5934\u8fb9\u8fd0\u8be5\u65e0\u7ef4\u62a4\u8865\u4e22\u538b\u5bbd\u5e27\u7ed8\u83b7]/;
/** The languages written with Han characters besides the source. */
const HAN_LOCALES = ["zh-TW", "ja-JP"];

/**
 * The lines of a translation into `locale` that still hold source text: any
 * Han character in a language written without them, Simplified forms in one
 * written with them. Link targets do not count: the anchor of a page in
 * Chinese is Chinese.
 */
export function untranslatedLines(locale: string, notes: string): string[] {
  const source = HAN_LOCALES.includes(locale) ? SIMPLIFIED : HAN;
  return notes
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => source.test(line.replace(/\]\([^)]*\)/g, "]")));
}
