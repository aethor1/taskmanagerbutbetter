// argus-list-item-length: the text of a list item itself (not of the lists
// nested in it) has at most 80 words, and lists nest at most two levels
// (docs/development/docs-style.md#lists). micromark has no token for an item:
// an item runs from its listItemPrefix to the next one of the same list.
import { LISTS, applies, excerpt, join, length, ofType, pieces, settings } from "../tokens.mjs";

function depth(list) {
  let levels = 1;
  for (let parent = list.parent; parent; parent = parent.parent) if (LISTS.includes(parent.type)) levels++;
  return levels;
}

export default {
  names: ["argus-list-item-length"],
  description: "List items have at most 80 words; lists nest at most two levels",
  tags: ["argus", "length"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const { maximum = 80, depth: deepest = 2 } = settings(params);
    for (const list of ofType(params.parsers.micromark.tokens, ...LISTS)) {
      const level = depth(list);
      if (level === deepest + 1) {
        onError({ lineNumber: list.startLine, detail: `a list at level ${level}: lists nest at most ${deepest} levels; turn long content into a subsection` });
      }
      const items = [];
      for (const child of list.children) {
        if (child.type === "listItemPrefix") items.push({ line: child.startLine, parts: [] });
        else if (child.type === "content") items.at(-1)?.parts.push(child);
      }
      for (const item of items) {
        const text = item.parts.map((part) => join(pieces(part))).join(" ");
        const count = length(text);
        if (count > maximum) onError({ lineNumber: item.line, detail: `list item of ${count} words, at most ${maximum}`, context: excerpt(text) });
      }
    }
  },
};
