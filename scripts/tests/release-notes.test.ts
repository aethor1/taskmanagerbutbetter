// Changelog entries as scripts/release.mjs reads them (scripts/lib/release-notes.ts):
// entries in the format release.mjs writes and in hand-written ones.

import assert from "node:assert/strict";
import { test } from "node:test";
import { changelogEntries, outline, strayHeadings, untranslatedLines, withTranslation } from "../lib/release-notes.ts";

test("changelog entries split at their headings", () => {
  const changelog = [
    "# Changelog",
    "",
    "Intro with a [link](https://example.org).",
    "",
    "## [0.2.0](https://github.com/o/r/compare/v0.1.0...v0.2.0) - 2026-10-20",
    "",
    "### Fixes",
    "",
    "- Fixed",
    "",
    "## 0.1.0 - 2026-10-16",
    "",
    "First.",
    "",
  ].join("\r\n");
  const entries = changelogEntries(changelog);
  assert.deepEqual(
    entries.map((e) => [e.version, e.date]),
    [
      ["0.2.0", "2026-10-20"],
      ["0.1.0", "2026-10-16"],
    ],
  );
  assert.equal(entries[0].notes, "### Fixes\n\n- Fixed");
  assert.equal(entries[1].notes, "First.");
  assert.deepEqual(strayHeadings(changelog), []);
});

// scripts/release.mjs reads CHANGELOG.md with these functions and refuses stray
// headings before the tag is pushed.
test("a reworded entry heading is no entry and is reported", () => {
  const link = "## [0.2.0](https://github.com/o/r/compare/v0.1.0...v0.2.0)";
  const changelog = (heading: string) =>
    [
      "# Changelog",
      "",
      heading,
      "",
      "### Fixes",
      "",
      "- Fixed",
      "",
      "## 0.1.0 - 2026-10-16",
      "",
      "First.",
    ].join("\n");
  const versions = (heading: string) => changelogEntries(changelog(heading)).map((e) => e.version);
  // Spelled out: Biome writes escapes as the characters themselves.
  const nbsp = String.fromCodePoint(0xa0);
  const ideographicSpace = String.fromCodePoint(0x3000);

  for (const heading of [`${link} - 2026-10-20`, `${link} - 2026-10-20 \t`, "## 0.2.0 - 2026-10-20"]) {
    assert.deepEqual(versions(heading), ["0.2.0", "0.1.0"], heading);
    assert.deepEqual(strayHeadings(changelog(heading)), [], heading);
  }
  for (const heading of [
    `${link} - 2026-10-20 (preview)`,
    `${link} - 2026/10/20`,
    `${link} – 2026-10-20`,
    `${link} - 2026-10-20${nbsp}`,
    `${link} - 2026-10-20${ideographicSpace}`,
    ` ${link} - 2026-10-20`,
  ]) {
    assert.deepEqual(versions(heading), ["0.1.0"], heading);
    assert.deepEqual(strayHeadings(changelog(heading)), [{ line: 3, text: heading }], heading);
  }
  // A heading of another version: release.mjs finds no entry for 0.2.0.
  assert.deepEqual(versions("## [v0.2.0](link) - 2026-10-20"), ["v0.2.0", "0.1.0"]);
});

test("a second-level heading inside an entry is reported", () => {
  const changelog = "## 0.2.0 - 2026-10-20\r\n\r\n## Highlights\r\n\r\n- One\r\n\r\n### Fixes\r\n\r\n##\r\n";
  // Part of the entry, but no different from a reworded entry heading, so
  // release.mjs asks for `###`.
  assert.equal(changelogEntries(changelog)[0].notes, "## Highlights\n\n- One\n\n### Fixes\n\n##");
  assert.deepEqual(strayHeadings(changelog), [
    { line: 3, text: "## Highlights" },
    { line: 9, text: "##" },
  ]);
  assert.deepEqual(strayHeadings("# Changelog\n### Fixes\n##Highlights\n    ## code"), []);
});

test("an entry takes the translation of the same version", () => {
  const zh = changelogEntries(
    [
      "# Changelog",
      "",
      "## [1.1.0](x) - 2026-10-21",
      "",
      "### Fixes",
      "",
      "- One fix",
      "",
      "## 1.0.0 - 2026-10-01",
      "",
      "First release.",
    ].join("\n"),
  );
  const en = changelogEntries(
    ["# Changelog", "", "## [1.1.0](x) - 2026-10-21", "", "### Fixes", "", "- A fix"].join("\n"),
  );
  const english = "### Fixes\n\n- A fix";
  const [latest, first] = withTranslation(zh, "en-US", en);
  assert.deepEqual(latest.translations, { "en-US": english });
  assert.equal(first.translations, undefined);
});

test("a translation keeps the sections and items of its source", () => {
  const source = "Introduction.\n\n### Features\n\n- **A**: one\n- B\n  continued\n\n### Fixes\n\n* C";
  const merged = "Intro.\n\n### Features\n\n- **A**: one, and B\n\n### Fixes\n\n* C";
  assert.deepEqual(outline(source), [0, 2, 1]);
  assert.deepEqual(outline(merged), [0, 1, 1]);
  assert.deepEqual(outline("- An entry without sections"), [1]);
});

test("untranslated lines are what is left of the Simplified Chinese source", () => {
  const draft = "### Fixes\n\n- \u4fee\u590d\u8fdb\u7a0b\u5217\u8868\u7684\u663e\u793a\u95ee\u9898\u3002";
  assert.deepEqual(untranslatedLines("en-US", draft), ["- \u4fee\u590d\u8fdb\u7a0b\u5217\u8868\u7684\u663e\u793a\u95ee\u9898\u3002"]);
  assert.deepEqual(untranslatedLines("de-DE", "- Behoben\uff08\uff38\uff09"), ["- Behoben\uff08\uff38\uff09"]);
  // Chinese anchors of the documentation pages the entries link to.
  assert.deepEqual(untranslatedLines("fr-FR", "- [Guide](docs/guide/README.md#\u5386\u53f2)"), []);
  // Han characters are the language itself in Traditional Chinese and Japanese.
  assert.deepEqual(untranslatedLines("zh-TW", "- \u4fee\u6b63\u8655\u7406\u7a0b\u5e8f\u6e05\u55ae\u7684\u986f\u793a\u554f\u984c\u3002"), []);
  assert.deepEqual(untranslatedLines("ja-JP", "- \u30d7\u30ed\u30bb\u30b9\u4e00\u89a7\u306e\u8868\u793a\u3092\u4fee\u6b63\u3057\u307e\u3057\u305f\u3002"), []);
  assert.deepEqual(untranslatedLines("zh-TW", draft), ["- \u4fee\u590d\u8fdb\u7a0b\u5217\u8868\u7684\u663e\u793a\u95ee\u9898\u3002"]);
  assert.deepEqual(untranslatedLines("ja-JP", "- \u7248\u672c\u53d8\u66f4\u793a\u4f8b\u3002"), ["- \u7248\u672c\u53d8\u66f4\u793a\u4f8b\u3002"]);
});
