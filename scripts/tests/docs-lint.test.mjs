import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { lint } from "markdownlint-cli2/markdownlint/promise";
import parseJsonc from "markdownlint-cli2/parsers/jsonc";
import { anchorsOf, decodeFragment, headingText, headings } from "../lib/docs-lint/anchors.mjs";
import { autocorrectSupported, maskFences, unmask } from "../lib/docs-lint/autocorrect.mjs";
import { clearListings, existence, globToRegExp } from "../lib/docs-lint/paths.mjs";
import { checkReferences, findReferences, maskCode } from "../lib/docs-lint/references.mjs";
import rules from "../lib/docs-lint/rules.mjs";
import { AUTOCORRECT, EXCLUDED, PAGES, PUBLIC, isAutocorrectTarget, isMarkdownlintTarget, targets } from "../lib/docs-lint/scope.mjs";
import { sentences } from "../lib/docs-lint/tokens.mjs";

const root = join(import.meta.dirname, "..", "..");
const config = parseJsonc(readFileSync(join(root, ".markdownlint-cli2.jsonc"), "utf8"));

/** The errors one rule reports for a page of docs/ (its parameters from the repository's configuration, then `options`). */
async function check(rule, markdown, options = {}, name = "docs/guide/sample.md") {
  const results = await lint({ strings: { [name]: markdown }, config: { default: false, [rule]: { ...config.config[rule], ...options } }, customRules: rules });
  return results[name].filter((error) => error.ruleNames.includes(rule));
}
const details = (errors) => errors.map((error) => `${error.lineNumber}: ${error.errorDetail}`);
/** A page with a title and a lead around `lines`. */
const page = (...lines) => ["# Sample", "", "This page describes the sample.", "", ...lines, ""].join("\n");
/** `count` words. */
const long = (count) => Array.from({ length: count }, () => "word").join(" ");

/** A throwaway repository for the link checks: { path: content }. */
function repository(files) {
  const dir = mkdtempSync(join(tmpdir(), "argus-docs-lint-test-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  clearListings();
  return dir;
}

test("the configuration lists the files scope.mjs checks and configures every rule", () => {
  assert.deepEqual(config.globs, [...PAGES, ...PUBLIC]);
  assert.deepEqual(config.ignores, EXCLUDED);
  assert.deepEqual(config.overrides[0].filter, PUBLIC);
  for (const rule of rules) {
    const own = config.config[rule.names[0]];
    assert(own, `${rule.names[0]} has no entry in .markdownlint-cli2.jsonc`);
    assert(Array.isArray(own.include) && Array.isArray(own.exempt), `${rule.names[0]} needs include and exempt`);
    assert(rule.names[0].startsWith("argus-"));
  }
});

test("each tool's files: docs pages for everything, public Markdown for structure, AGENTS.md and the changelog for neither", () => {
  assert(isMarkdownlintTarget("docs/guide/settings.md"));
  assert(isMarkdownlintTarget("README.md") && isMarkdownlintTarget("PRIVACY.md") && isMarkdownlintTarget(".github/CONTRIBUTING.md"));
  assert(!isMarkdownlintTarget("docs/AGENTS.md") && !isMarkdownlintTarget("changelog/en-US.md") && !isMarkdownlintTarget("crates/argus-core/README.md"));
  assert(isAutocorrectTarget("README.md") && isAutocorrectTarget("docs/guide/settings.md") && !isAutocorrectTarget(".github/AGENTS.md"));
  assert(AUTOCORRECT.every((glob) => !globToRegExp(glob).test("changelog/en-US.md")));
  assert(globToRegExp("docs/**/*.md").test("docs/x.md") && globToRegExp("docs/**/*.md").test("docs/a/b/x.md") && !globToRegExp("README*.md").test("docs/README.md"));
  const all = ["docs/a.md", "docs/AGENTS.md", "README.md", "changelog/en-US.md", "src/x.rs"];
  assert.deepEqual(targets(all), { markdownlint: ["docs/a.md", "README.md"], autocorrect: ["docs/a.md", "README.md"], outside: [] });
  assert.deepEqual(targets(all, ["src/x.rs", "README.md"]), { markdownlint: ["README.md"], autocorrect: ["README.md"], outside: ["src/x.rs"] });
  assert.deepEqual(targets(all, []).markdownlint, [], "named files that are all missing check nothing");
});

test("sentences end at . ! or ? followed by white space, with the quotes after them", () => {
  assert.deepEqual(
    sentences('Write the conclusion first. Then give the "reason." Last').map((sentence) => sentence.text),
    ["Write the conclusion first.", ' Then give the "reason."', " Last"],
  );
  assert.deepEqual(
    sentences("Version 1.28.0 of file.txt, e.g. this one, ships. Done!").map((sentence) => sentence.text),
    ["Version 1.28.0 of file.txt, e.g. this one, ships.", " Done!"],
  );
});

test("argus-lead: the title is followed by a short lead paragraph", async () => {
  assert.deepEqual(await check("argus-lead", page("## Section", "", "Body.")), []);
  assert.match(details(await check("argus-lead", "# Sample\n\n- Item\n- Item\n"))[0], /^3: /);
  assert.match(details(await check("argus-lead", `# Sample\n\n${long(66)}.\n`))[0], /66/);
  assert.equal((await check("argus-lead", "# Sample\n\n## Section\n\nBody.\n")).length, 1);
});

test("argus-headings: text between headings, two subsections or none, no links", async () => {
  const good = page("## A", "", "Body.", "", "### One", "", "Body.", "", "### Two", "", "Body.", "", "## B", "", "Body.");
  assert.deepEqual(await check("argus-headings", good), []);
  assert.match(details(await check("argus-headings", page("## A", "", "### One", "", "Body.", "", "### Two", "", "Body.", "", "## B", "", "Body.")))[0], /^5: .*text/);
  assert.match(details(await check("argus-headings", page("## A", "", "Body.", "", "### One", "", "Body.", "", "## B", "", "Body.")))[0], /^9: /);
  const linked = await check("argus-headings", page("## [A](other.md)", "", "Body.", "", "## B", "", "Body."));
  assert.equal(linked.length, 1);
  assert.match(linked[0].errorDetail, /link/);
  const outline = (heading) => page("## A", "", "Body.", "", "### One", "", "Body.", "", "### Two", "", "Body.", "", heading, "", "Body.");
  assert.deepEqual(await check("argus-headings", outline("## Changes in 0.6")), [], "a version is not a number in front");
  for (const [heading, pattern] of [
    ["## 1) Install", /numbers/],
    ["## Chapter 2 Install", /numbers/],
    ["## 2. Install", /numbered 1, 2, 3/],
    ["## **Bold**", /bold/],
    ["## `code`", /code/],
  ])
    assert.match(details(await check("argus-headings", outline(heading))).join("\n"), pattern, heading);
  // Steps: "1. ", "2. " in order at one level (a step list on the website).
  const steps = page("## 1. Download", "", "Body.", "", "## 2. Install", "", "Body.", "", "## Troubleshooting", "", "Body.");
  assert.deepEqual(await check("argus-headings", steps), [], "numbered steps in order");
  const deep = page("## A", "", "Body.", "", "### One", "", "Body.", "", "#### 1", "", "Body.", "", "##### Five", "", "Body.", "", "##### Five two", "", "Body.", "", "#### 2", "", "Body.", "", "### Two", "", "Body.", "", "## B", "", "Body.");
  assert.deepEqual(details(await check("argus-headings", deep)).map((detail) => detail.split(":")[0]), ["17", "21"], "levels 5 and below");
});

test("argus-paragraph-length: 135 words and 6 sentences", async () => {
  assert.deepEqual(await check("argus-paragraph-length", page(`${long(134)}.`, "", "One. Two. Three. Four. Five. Six.")), []);
  assert.match(details(await check("argus-paragraph-length", page(`${long(136)}.`)))[0], /136/);
  assert.match(details(await check("argus-paragraph-length", page("One. Two. Three. Four. Five. Six. Seven.")))[0], /7/);
  assert.deepEqual(await check("argus-paragraph-length", page(`- ${long(300)}`)), [], "list items are measured by argus-list-item-length");
});

test("argus-sentence-length: 65 words in paragraphs, list items and cells", async () => {
  assert.deepEqual(await check("argus-sentence-length", page(`${long(64)}. ${long(64)}.`)), []);
  assert.match(details(await check("argus-sentence-length", page(`Short one. ${long(66)}.`)))[0], /66/);
  assert.equal((await check("argus-sentence-length", page("| Name | Description |", "| --- | --- |", `| A | ${long(66)} |`, "| B | None |", "| C | None |"))).length, 1);
  assert.equal((await check("argus-sentence-length", page(`- ${long(66)}`))).length, 1);
});

test("argus-list-item-length: 80 words, two levels", async () => {
  assert.deepEqual(await check("argus-list-item-length", page(`- ${long(80)}`, `  - ${long(80)}`)), []);
  assert.match(details(await check("argus-list-item-length", page("- Short", `- ${long(81)}`)))[0], /^6: .*81/);
  assert.match(details(await check("argus-list-item-length", page("- One", "  - Two", "    - Three")))[0], /^7: /);
});

test("argus-table-cell-length: 40 words, no <br>, no empty cells", async () => {
  const table = (cell) => page("| Name | Description |", "| --- | --- |", `| A | ${cell} |`, "| B | None |", "| C | None |");
  assert.deepEqual(await check("argus-table-cell-length", table(long(40))), []);
  assert.match(details(await check("argus-table-cell-length", table(long(41))))[0], /41/);
  assert.match(details(await check("argus-table-cell-length", table("one<br>two")))[0], /<br>/);
  assert.match(details(await check("argus-table-cell-length", table("")))[0], /None/);
});

test("argus-section-blocks: at most 8 blocks under a heading", async () => {
  const blocks = (count) => Array.from({ length: count }, (_, i) => [`Paragraph ${i}.`, ""]).flat();
  assert.deepEqual(await check("argus-section-blocks", page("## Section", "", ...blocks(8))), []);
  assert.match(details(await check("argus-section-blocks", page("## Section", "", ...blocks(9))))[0], /^5: .*9/);
  // A disclosure counts once with the paragraphs it holds.
  const disclosure = (i) => ["<details>", `<summary>Question ${i}?</summary>`, "", `Answer ${i}.`, "", `Addition ${i}.`, "", "</details>", ""];
  const faq = page("## FAQ", "", ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap(disclosure));
  assert.deepEqual(await check("argus-section-blocks", faq), []);
});

test("argus-alerts: GitHub alerts only, with a body, not nested, not adjacent", async () => {
  assert.deepEqual(await check("argus-alerts", page("> [!WARNING]", "> Do not run the installer on a development machine.", "", "Body.", "", "> [!NOTE]", "> Note.")), []);
  for (const quote of [["> Plain quote."], ["> [!DANGER]", "> Body."], ["> [!NOTE]"], ["> [!NOTE] Body."], ["> [!NOTE]", "> ## Heading", "> Body."], ["> [!NOTE]", "> One. Two. Three. Four."], ["> [!NOTE]", "> > Nested."]])
    assert((await check("argus-alerts", page(...quote))).length >= 1, quote.join(" / "));
  assert.match(details(await check("argus-alerts", page("> [!NOTE]", "> Note.", "", "> [!TIP]", "> Tip.")))[0], /^8: .*adjacent/);
});

test("argus-emphasis: bold for interface names, written as the style says", async () => {
  assert.deepEqual(await check("argus-emphasis", page("On the **About** page, click **Copy diagnostics**. Open **Settings → Permissions → Privileged service**. Code `**` and \\*\\* do not count.")), []);
  const cases = [
    ["Click **(Settings)**x now.", /\*\*/],
    ["This is *italic*.", /italic/],
    [`Click **${long(9)}**.`, /9 words/],
    ["Run **`pnpm docs:lint`** to check.", /code/],
    ["Click **Run new task…**.", /ellipsis/],
    ["Click **Name:**.", /colon/],
  ];
  for (const [line, pattern] of cases) assert.match(details(await check("argus-emphasis", page(line))).join("\n"), pattern, line);
  assert.deepEqual(await check("argus-emphasis", page(`Open **${long(7)} → ${long(7)}**.`)), [], "paths may run to 16");
  assert.equal((await check("argus-emphasis", page(`Open **${long(9)} → ${long(9)}**.`))).length, 1);
});

test("argus-ui-path: paths in bold with “ → ”", async () => {
  assert.deepEqual(await check("argus-ui-path", page("Open **Settings → General**. Levels are joined with “ → ”.")), []);
  for (const line of ["Open “Settings → General”.", 'Open "Settings → General".', "Open **Settings > General**.", "Open **Settings -> General**.", "Open **Settings→General**."]) assert.equal((await check("argus-ui-path", page(line))).length, 1, line);
});

test("argus-wording: the configured words, not their mentions or code", async () => {
  assert.deepEqual(await check("argus-wording", page('The docs do not use "we" or “basically”. The US is a country. Run `we` and `basically`. Loading... Done!')), []);
  const found = details(await check("argus-wording", page("We can basically open the settings.")));
  assert.equal(found.length, 2, found.join("\n"));
  assert.match(details(await check("argus-wording", page("The page is kind of fast.")))[0], /kind of/);
  assert.match(details(await check("argus-wording", page("Really?? Done.")))[0], /punctuation/);
  assert.match(details(await check("argus-wording", page("See the Codex notes.")))[0], /AGENTS\.md/);
});

test("argus-links: files, their case and anchors; relative links in docs; descriptive text", async () => {
  const dir = repository({
    "docs/a.md": "# A\n",
    "docs/b.md": "# B\n\n## System compatibility\n\n## Settings (default)\n\n<a id=\"custom\"></a>\n",
    "src/main.rs": "",
  });
  try {
    const run = (markdown) => check("argus-links", markdown, { root: dir }, join(dir, "docs", "a.md"));
    assert.deepEqual(await run("See [compatibility](b.md#system-compatibility), [defaults](b.md#settings-default), [custom](b.md#custom), [source](../src/main.rs#L1), [this page](#a) and [GitHub](https://github.com/Ray-lea/Argus/issues/1).\n"), []);
    const cases = [
      ["[B](b.md#missing)", /anchor/],
      ["[C](c.md)", /no such file/],
      ["[B](B.md)", /case/],
      ["[B](https://github.com/Ray-lea/Argus/blob/main/docs/b.md)", /relative/],
      ["[here](b.md)", /link text/],
    ];
    for (const [link, pattern] of cases) assert.match(details(await run(`See ${link}.\n`)).join("\n"), pattern, link);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("anchors as GitHub makes them", () => {
  const anchors = anchorsOf(
    [
      "# Documentation style",
      "## System compatibility",
      "## Settings (default)",
      "## Repeated",
      "## Repeated",
      "## 🚀 Quick start",
      "## 🛠️ Build",
      "## Check with `pnpm docs:lint`",
      "## [Link](x.md) and **bold**",
      "## 1 < 2 > 0 and <em>emphasis</em>",
      "## a<b+1>c",
      '<a id="custom"></a> <a name="legacy"></a>',
      "```markdown",
      "## Heading in code",
      "```",
    ].join("\n\n"),
  );
  for (const anchor of ["documentation-style", "system-compatibility", "settings-default", "repeated", "repeated-1", "-quick-start", "️-build", "check-with-pnpm-docslint", "link-and-bold", "1--2--0-and-emphasis", "ab1c", "custom", "legacy"]) assert(anchors.has(anchor), anchor);
  assert(!anchors.has("heading-in-code"));
  // A comparison is text; only `<` that starts a tag, comment or declaration is markup.
  assert.equal(headingText("1 < 2 > 0 and <em>text</em>"), "1 < 2 > 0 and text");
  assert.equal(headingText("a </ b> c <!-- note --> d"), "a </ b> c  d");
  // A tag name ends at a space, `/` or `>`: `<b+1>` is text.
  assert.equal(headingText("a<b+1>c and <br/>d"), "a<b+1>c and d");
  assert.equal(headingText("C++ and `a  b` \\*"), "C++ and a  b *");
  assert.deepEqual(headings("Title\n===\n\nBody\n").map((heading) => heading.level), [1]);
  assert.equal(decodeFragment("system%20compatibility"), "system compatibility");
  assert.equal(decodeFragment("user-content-custom"), "custom");
});

test("named anchors inside a code fence with an info string on a fence-like line are ignored", () => {
  const markdown = ["```markdown", "```html", '<a id="example"></a>', "```", '<a name="real"></a>'].join("\n");
  assert.deepEqual([...anchorsOf(markdown)], ["real"]);
});

test("links after a fence-like line with an info string are ignored until the actual closing fence", () => {
  const markdown = ["~~~markdown", "~~~text", "[Example](missing.md)", "  ~~~~\t", "[Body](real.md#real)"].join("\r\n");
  const references = findReferences(markdown, { path: "docs/source.md", root: "/repo" });
  assert.deepEqual(references.map(({ target }) => target.fragment), ["real"]);
});

test("references to docs/ from other files: paths, GitHub addresses and relative links", () => {
  const found = (text, path) => findReferences(text, { path, root: "/repo" }).map((reference) => [reference.kind, reference.target.fragment]);
  assert.deepEqual(found("See [style](../docs/x.md#y) and docs/a.md#b.", ".github/CONTRIBUTING.md"), [["link", "y"], ["path", "b"]]);
  assert.deepEqual(found("// docs/guide/settings.md#updates and docs/x.md", "scripts/a.mjs"), [["path", "updates"], ["path", null]]);
  assert.deepEqual(found("see https://github.com/Ray-lea/Argus/blob/main/docs/x.md#system", "src/a.rs"), [["url", "system"]]);
  assert.deepEqual(found("website/content/docs/x.md and ../docs/x.md in code", "scripts/a.mjs"), []);
  assert.deepEqual(found("`[Updates](settings.md#updates)`\n\n```\n[x](../docs/y.md)\n```\n", "docs/z.md"), [], "links in code are examples");
  assert.equal(maskCode("a `b` c").length, 7);

  const dir = repository({
    "docs/x.md": "# Title\n\n## System compatibility\n",
    "AGENTS.md": "See `docs/x.md#system-compatibility`, docs/x.md#system-compatibility and docs/x.md#missing.\n",
    ".github/CONTRIBUTING.md": "See [style](../docs/x.md#system-compatibility) and [missing](../docs/missing.md).\n",
    "scripts/a.mjs": "// https://github.com/Ray-lea/Argus/blob/main/docs/x.md#title\n",
    "image.png": "\u0000binary docs/missing.md",
  });
  try {
    const files = ["docs/x.md", "AGENTS.md", ".github/CONTRIBUTING.md", "scripts/a.mjs", "image.png"];
    const { scanned, problems } = checkReferences({ files, root: dir });
    assert.equal(scanned, 4, "binary files are skipped");
    assert.deepEqual(
      problems.map((problem) => [problem.path, problem.line, problem.problem.problem]),
      [
        ["AGENTS.md", 1, "anchor"],
        [".github/CONTRIBUTING.md", 1, "missing"],
      ],
    );
    assert.equal(checkReferences({ files, root: dir, skipLinks: new Set([".github/CONTRIBUTING.md"]) }).problems.length, 1, "argus-links checks the links of linted files");
    assert.equal(existence(join(dir, "DOCS", "x.md"), dir), "case");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("AutoCorrect reads copies without fenced code, and --fix keeps the code as written", () => {
  const markdown = "1. Run:\r\n\r\n   ```powershell\r\n   node a.mjs <EXE path>\r\n   ```\r\n\r\ngithub text\r\n";
  const { text, masked } = maskFences(markdown);
  assert(!text.includes("EXE path") && text.includes("github text"));
  assert.equal(text.split("\n").length, markdown.split("\n").length);
  const fixed = text.replace("github text", "GitHub text");
  assert.equal(unmask(markdown, fixed, masked), markdown.replace("github text", "GitHub text"));
  assert.equal(unmask(markdown, "one line", masked), null);
  assert(autocorrectSupported("win32", "x64") && !autocorrectSupported("win32", "arm64"));
});
