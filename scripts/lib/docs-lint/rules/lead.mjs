// argus-lead: the block after the page's title is the lead, a paragraph of at
// most 50 words; the website shows it as the page's summary
// (docs/development/docs-style.md#page-structure).
import { applies, blockKind, blocks, excerpt, headingContent, headingLevel, length, settings, textOf } from "../tokens.mjs";

export default {
  names: ["argus-lead"],
  description: "The title is followed by a lead paragraph of at most 65 words",
  tags: ["argus", "structure"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const maximum = settings(params).maximum ?? 65;
    const list = blocks(params);
    const at = list.findIndex((token) => headingLevel(token) === 1);
    if (at === -1) return; // MD041 and MD025 report the title
    const title = list[at];
    const lead = list[at + 1];
    if (!lead || blockKind(lead) === "heading") {
      onError({ lineNumber: title.startLine, detail: "no lead after the title", context: textOf(headingContent(title) ?? title) });
      return;
    }
    if (blockKind(lead) !== "paragraph") {
      onError({
        lineNumber: lead.startLine,
        detail: "the lead must be a paragraph: tables, lists, code and alerts come after it",
      });
      return;
    }
    const text = textOf(lead);
    const count = length(text);
    if (count > maximum) onError({ lineNumber: lead.startLine, detail: `lead of ${count} words, at most ${maximum}`, context: excerpt(text) });
  },
};
