// argus-sentence-length: a sentence of a paragraph, list item or table cell,
// ended by . ! or ?, has at most 65 words (docs/development/docs-style.md#paragraphs-and-sentences
// gives about 25 words for explanations and 20 for steps as the aim, 40 as the limit).
import { ALERT_MARK, applies, excerpt, join, length, locate, ofType, pieces, sentences, settings } from "../tokens.mjs";

export default {
  names: ["argus-sentence-length"],
  description: "Sentences have at most 65 words",
  tags: ["argus", "length"],
  parser: "micromark",
  function: (params, onError) => {
    if (!applies(params)) return;
    const maximum = settings(params).maximum ?? 65;
    for (const part of ofType(params.parsers.micromark.tokens, "paragraph", "tableContent")) {
      if (part.parent?.type === "tableDelimiter") continue;
      const list = pieces(part);
      const whole = join(list);
      const mark = ALERT_MARK.exec(whole)?.[0].length ?? 0;
      for (const sentence of sentences(whole.slice(mark))) {
        const count = length(sentence.text);
        if (count <= maximum) continue;
        const lead = sentence.text.length - sentence.text.trimStart().length;
        const { line } = locate(list, mark + sentence.start + lead);
        onError({ lineNumber: line, detail: `sentence of ${count} words, at most ${maximum}`, context: excerpt(sentence.text) });
      }
    }
  },
};
