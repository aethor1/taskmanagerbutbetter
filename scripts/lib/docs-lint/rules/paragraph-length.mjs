// argus-paragraph-length: a paragraph has at most 135 words and 6
// sentences (docs/development/docs-style.md#paragraphs-and-sentences). Paragraphs in list
// items are measured as items by argus-list-item-length.
import { ALERT_MARK, LISTS, applies, excerpt, hasAncestor, length, ofType, sentences, settings, textOf } from "../tokens.mjs";

export default {
  names: ["argus-paragraph-length"],
  description: "Paragraphs have at most 135 words and 6 sentences",
  tags: ["argus", "length"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const { maximum = 135, sentences: most = 6 } = settings(params);
    for (const paragraph of ofType(params.parsers.micromark.tokens, "paragraph")) {
      if (hasAncestor(paragraph, LISTS)) continue;
      const text = textOf(paragraph).replace(ALERT_MARK, "");
      const count = length(text);
      if (count > maximum) onError({ lineNumber: paragraph.startLine, detail: `paragraph of ${count} words, at most ${maximum}`, context: excerpt(text) });
      const said = sentences(text).length;
      if (said > most) onError({ lineNumber: paragraph.startLine, detail: `paragraph of ${said} sentences, at most ${most}`, context: excerpt(text) });
    }
  },
};
