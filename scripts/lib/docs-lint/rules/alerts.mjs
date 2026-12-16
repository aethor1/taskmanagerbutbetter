// argus-alerts: block quotes are GitHub alerts only. Each starts with a line of
// its own, [!NOTE], [!TIP], [!IMPORTANT], [!WARNING] or [!CAUTION], has a body
// of at most 3 sentences, holds no heading and no other quote, and two alerts
// are never adjacent blocks (docs/development/docs-style.md#alerts).
import { ALERT_MARK, ALERT_TYPES, applies, blockKind, blocks, hasAncestor, join, ofType, pieces, sentences, settings } from "../tokens.mjs";

export default {
  names: ["argus-alerts"],
  description: "Block quotes are alerts only, written as the style says",
  tags: ["argus", "alerts"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const most = settings(params).sentences ?? 3;
    const tokens = params.parsers.micromark.tokens;
    for (const quote of ofType(tokens, "blockQuote")) {
      if (hasAncestor(quote, ["blockQuote"])) {
        onError({ lineNumber: quote.startLine, detail: "alerts do not nest" });
        continue;
      }
      const lines = params.lines.slice(quote.startLine - 1, quote.endLine).map((line) => line.replace(/^ {0,3}> ?/, ""));
      const first = lines[0].trim();
      const mark = /^\[!([A-Za-z]+)\]/.exec(first);
      if (!mark) {
        onError({
          lineNumber: quote.startLine,
          detail: "no plain block quotes: an alert starts with a line of [!NOTE], [!TIP], [!IMPORTANT], [!WARNING] or [!CAUTION]",
        });
        continue;
      }
      if (!ALERT_TYPES.includes(mark[1])) {
        onError({ lineNumber: quote.startLine, detail: `there is no [!${mark[1]}] alert: use ${ALERT_TYPES.map((type) => `[!${type}]`).join(", ")}` });
        continue;
      }
      if (first !== mark[0]) onError({ lineNumber: quote.startLine, detail: `${mark[0]} takes a line of its own; the body starts on the next one` });
      else if (!lines.slice(1).some((line) => line.trim())) onError({ lineNumber: quote.startLine, detail: "the alert has no body" });
      for (const heading of ofType(quote.children, "atxHeading", "setextHeading")) onError({ lineNumber: heading.startLine, detail: "no headings in alerts" });
      // The quote's own paragraphs (content tokens are their parents), not those of a nested quote.
      const body = ofType(quote.children, "paragraph")
        .filter((paragraph) => paragraph.parent?.parent === quote)
        .map((paragraph) => join(pieces(paragraph)))
        .join(" ")
        .replace(ALERT_MARK, "");
      const said = sentences(body).length;
      if (said > most) onError({ lineNumber: quote.startLine, detail: `an alert of ${said} sentences, at most ${most}: the main content belongs in the text` });
    }
    let previous = null;
    for (const token of blocks(params)) {
      if (blockKind(token) === "quote" && previous && blockKind(previous) === "quote")
        onError({ lineNumber: token.startLine, detail: "two alerts are not adjacent: merge them, or move one into the text" });
      previous = token;
    }
  },
};
