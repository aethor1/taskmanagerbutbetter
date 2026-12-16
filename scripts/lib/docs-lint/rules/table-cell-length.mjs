// argus-table-cell-length: a table cell holds a phrase or one sentence of at
// most 25 words, without <br> line breaks, and is never empty: a cell
// with nothing to say reads "None" (docs/development/docs-style.md#tables).
import { applies, excerpt, length, ofType, settings, textOf } from "../tokens.mjs";

export default {
  names: ["argus-table-cell-length"],
  description: "Table cells have at most 40 words, no <br> and are not empty",
  tags: ["argus", "length", "table"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const maximum = settings(params).maximum ?? 40;
    for (const cell of ofType(params.parsers.micromark.tokens, "tableHeader", "tableData")) {
      const content = cell.children.find((child) => child.type === "tableContent");
      if (!content) {
        onError({ lineNumber: cell.startLine, detail: "the cell is empty: write “None” when there is nothing to say" });
        continue;
      }
      for (const html of ofType(content.children, "htmlText"))
        if (/^<br\s*\/?>$/i.test(html.text))
          onError({ lineNumber: html.startLine, range: [html.startColumn, html.text.length], detail: "no <br> in cells: put a longer explanation after the table" });
      const text = textOf(content);
      const count = length(text);
      if (count > maximum) onError({ lineNumber: content.startLine, detail: `cell of ${count} words, at most ${maximum}`, context: excerpt(text) });
    }
  },
};
