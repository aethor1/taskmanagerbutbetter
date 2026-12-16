// argus-ui-path: an interface path is bold with " → " between its levels,
// **Settings → Permissions → Privileged service** (docs/development/docs-style.md#formatting-semantics). Reported:
// a path in quotes, and inside bold >, ->, => or an arrow without one
// space on each side.
import { CODE, applies, join, locate, ofType, pieces } from "../tokens.mjs";

// Quotes around levels with a path separator between them; a quoted
// separator alone (“ → ”) names the separator and passes.
const QUOTED = /["“][^"“”]*?[^\s"“”>=→-][ \t]*(?:→|->|=>|>)[ \t]*[^\s"“”>=→-][^"“”]*?["”]/gu;
const BAD_ARROW = /(?:^|[^ ])→|→(?:[^ ]|$)| {2,}→|→ {2,}/u;

export default {
  names: ["argus-ui-path"],
  description: "Interface paths are bold, with “ → ” between the levels",
  tags: ["argus", "emphasis"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const tokens = params.parsers.micromark.tokens;
    for (const part of ofType(tokens, "paragraph", "tableContent", "atxHeadingText", "setextHeadingText")) {
      const list = pieces(part, { code: false });
      const text = join(list);
      for (const match of text.matchAll(QUOTED)) {
        const { line } = locate(list, match.index);
        onError({ lineNumber: line, detail: "interface paths are bold, not quoted, with “ → ” between the levels", context: match[0] });
      }
    }
    for (const strong of ofType(tokens, "strong")) {
      const text = join(pieces(strong, { code: false })).replaceAll(CODE, "");
      if (/>/.test(text)) onError({ lineNumber: strong.startLine, detail: "use “ → ” between the levels of a path, not >, -> or =>", context: text });
      else if (BAD_ARROW.test(text)) onError({ lineNumber: strong.startLine, detail: "one space on each side of “→”", context: text });
    }
  },
};
