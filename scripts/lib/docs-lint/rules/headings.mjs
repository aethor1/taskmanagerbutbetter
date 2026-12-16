// argus-headings: how headings are used (docs/development/docs-style.md#page-structure).
// A heading is followed by text before the next heading; a heading with
// subsections has at least two of them; headings hold no links, have no
// numbers in front, are not wholly bold or code, and go down to level 4 at
// most. The title's lead is argus-lead's.
import { applies, blockKind, blocks, headingContent, headingLevel, ofType, settings, textOf } from "../tokens.mjs";

// 1. Install, 1) Install, Chapter 1 (a version such as 0.6 is not a number in front).
const NUMBERED = /^(?:\d+[.)](?!\d)|(?:chapter|part|section)\s+\d+)/iu;
// Steps (docs-style.md#steps): "1. Title", "2. Title" in order at one level, which
// the website shows as a step list. Any other heading at that level or above
// ends the steps.
const STEP = /^(\d+)\. \S/u;

export default {
  names: ["argus-headings"],
  description: "Text between headings, at least two subsections, no links or numbers in headings",
  tags: ["argus", "headings"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const levels = settings(params).levels ?? 4;
    const list = blocks(params);
    const headings = list.filter((token) => blockKind(token) === "heading");
    for (let i = 0; i < list.length; i++) {
      const token = list[i];
      if (blockKind(token) !== "heading" || headingLevel(token) === 1) continue;
      const next = list[i + 1];
      if (!next) onError({ lineNumber: token.startLine, detail: "nothing under the heading", context: textOf(headingContent(token) ?? token) });
      else if (blockKind(next) === "heading") onError({ lineNumber: token.startLine, detail: "write some text after a heading before the next one", context: textOf(headingContent(token) ?? token) });
    }
    for (const [index, heading] of headings.entries()) {
      const level = headingLevel(heading);
      const children = [];
      for (const next of headings.slice(index + 1)) {
        const nextLevel = headingLevel(next);
        if (nextLevel <= level) break;
        if (nextLevel === level + 1) children.push(next);
      }
      if (children.length === 1) onError({ lineNumber: children[0].startLine, detail: "a heading with subsections has at least two: do not divide for one", context: textOf(headingContent(children[0]) ?? children[0]) });
    }
    // The number of the last step at each level.
    const steps = new Map();
    for (const heading of headings) {
      const content = headingContent(heading);
      if (!content) continue;
      const text = textOf(content).trim();
      const level = headingLevel(heading);
      for (const deeper of [...steps.keys()]) if (deeper > level) steps.delete(deeper);
      if (ofType(content.children, "link", "autolink", "literalAutolink").length) onError({ lineNumber: heading.startLine, detail: "no links in headings: put them in the text", context: text });
      if (level > levels) onError({ lineNumber: heading.startLine, detail: `headings go down to level ${levels} at most`, context: text });
      const step = STEP.exec(text);
      if (step) {
        const number = Number(step[1]);
        if (number !== (steps.get(level) ?? 0) + 1) onError({ lineNumber: heading.startLine, detail: "step headings are numbered 1, 2, 3 at one level", context: text });
        steps.set(level, number);
      } else {
        steps.delete(level);
        if (NUMBERED.test(text)) onError({ lineNumber: heading.startLine, detail: "no numbers in front of headings; steps are written “1. Title”", context: text });
      }
      const parts = content.children.filter((child) => !(child.type === "data" && !child.text.trim()));
      if (parts.length === 1 && (parts[0].type === "strong" || parts[0].type === "codeText")) onError({ lineNumber: heading.startLine, detail: "no bold or code around a whole heading", context: text });
    }
  },
};
