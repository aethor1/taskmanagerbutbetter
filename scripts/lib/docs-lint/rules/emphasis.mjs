// argus-emphasis: bold marks interface elements only (docs/development/docs-style.md#formatting-semantics).
// Reported: ** or __ left as text because CommonMark did not pair them (bold
// that starts or ends with punctuation without a space or punctuation
// outside), italics, bold of more than 8 words (16 for a path with " → "),
// bold around inline code alone, and interface names that end with an
// ellipsis or a colon. Unpaired marks stay in micromark "data" tokens; code
// spans, code blocks and escaped \*\* do not, so they are never reported.
import { applies, excerpt, length, ofType, settings, textOf } from "../tokens.mjs";

const NOT_TEXT = new Set(["resource", "reference", "definition", "htmlText", "htmlFlow"]);

function* dataTokens(tokens) {
  for (const token of tokens) {
    if (NOT_TEXT.has(token.type)) continue;
    if (token.type === "data") yield token;
    yield* dataTokens(token.children);
  }
}

export default {
  names: ["argus-emphasis"],
  description: "Bold marks interface elements as the style says; no italics",
  tags: ["argus", "emphasis"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const { maximum = 8, path_maximum: pathMaximum = 16 } = settings(params);
    const tokens = params.parsers.micromark.tokens;
    for (const token of dataTokens(tokens))
      for (const match of token.text.matchAll(/\*\*|__/g))
        onError({
          lineNumber: token.startLine,
          range: [token.startColumn + match.index, 2],
          detail: `${match[0]} did not become bold: when bold text starts or ends with punctuation, the marks need a space, punctuation or the end of the sentence outside`,
        });
    for (const emphasis of ofType(tokens, "emphasis")) onError({ lineNumber: emphasis.startLine, detail: "no italics", context: textOf(emphasis) });
    for (const strong of ofType(tokens, "strong")) {
      const inner = strong.children.find((child) => child.type === "strongText");
      if (!inner) continue;
      const text = textOf(inner).trim();
      const count = length(text);
      // An interface path names every level: it may run to `path_maximum`.
      const limit = text.includes(" → ") ? pathMaximum : maximum;
      if (count > limit) onError({ lineNumber: strong.startLine, detail: `bold of ${count} words, at most ${limit}: bold marks interface elements, not emphasis`, context: excerpt(text) });
      const parts = inner.children.filter((child) => !(child.type === "data" && !child.text.trim()));
      if (parts.length && parts.every((child) => child.type === "codeText")) onError({ lineNumber: strong.startLine, detail: "bold around inline code alone: drop the bold", context: text });
      if (/(…|\.\.\.|:)$/u.test(text)) onError({ lineNumber: strong.startLine, detail: "drop the ellipsis or colon at the end of an interface name", context: text });
    }
  },
};
