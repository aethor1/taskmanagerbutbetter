// argus-wording: words the documents do not use (docs/development/docs-style.md#tone-and-wording),
// from the list in .markdownlint-cli2.jsonc: `words` as
// [{ match: [...], message, except?: [...] }] and `patterns` as
// [{ regex, message }]. Only the prose is read, not code, link addresses or
// HTML; words match whole words, ignoring case. A word quoted on its own
// ("you") is a mention and passes, and `except` names longer phrases that
// contain a match and are fine.
import { applies, join, locate, ofType, pieces, rangeOf, settings } from "../tokens.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const OPENING = new Set(["\"", "“"]);
const CLOSING = new Set(["\"", "”"]);

/** The matchers of a configuration, longest words first so that "we're" wins over "we". */
export function matchers({ words = [], patterns = [] }) {
  const entries = words.flatMap((entry) => entry.match.map((word) => ({ word, message: entry.message, except: entry.except ?? [] })));
  entries.sort((a, b) => b.word.length - a.word.length);
  const list = [];
  if (entries.length) {
    const source = entries.map((entry) => `(?<![\\p{L}\\p{N}])${escape(entry.word)}(?![\\p{L}\\p{N}])`).join("|");
    list.push({ regex: new RegExp(source, "giu"), entry: (found) => entries.find((entry) => entry.word.toLowerCase() === found.toLowerCase()) });
  }
  for (const pattern of patterns) list.push({ regex: new RegExp(pattern.regex, "gu"), entry: () => ({ message: pattern.message, except: pattern.except ?? [] }) });
  return list;
}

/** The findings in a stretch of prose: { index, text, message }. */
export function findWords(text, list) {
  const found = [];
  for (const { regex, entry } of list)
    for (const match of text.matchAll(regex)) {
      const { message, except } = entry(match[0]);
      if (OPENING.has(text[match.index - 1]) && CLOSING.has(text[match.index + match[0].length])) continue; // a mention
      const lower = text.toLowerCase();
      const excused = except.some((longer) => {
        for (let at = lower.indexOf(longer.toLowerCase()); at !== -1; at = lower.indexOf(longer.toLowerCase(), at + 1)) if (at <= match.index && match.index + match[0].length <= at + longer.length) return true;
        return false;
      });
      if (!excused) found.push({ index: match.index, text: match[0], message });
    }
  return found.sort((a, b) => a.index - b.index);
}

export default {
  names: ["argus-wording"],
  description: "None of the words and spellings the style rules out",
  tags: ["argus", "wording"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const list = matchers(settings(params));
    if (!list.length) return;
    for (const part of ofType(params.parsers.micromark.tokens, "paragraph", "tableContent", "atxHeadingText", "setextHeadingText")) {
      const prose = pieces(part, { code: false });
      for (const finding of findWords(join(prose), list)) {
        const { line, column } = locate(prose, finding.index);
        const error = { lineNumber: line, detail: `“${finding.text}”: ${finding.message}` };
        const range = rangeOf(params, line, column, finding.text.length);
        if (range) error.range = range;
        onError(error);
      }
    }
  },
};
