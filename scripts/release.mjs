// Release helper: Conventional Commits lint, SemVer bump, changelog and the
// notes the release workflow publishes. Run `node scripts/release.mjs help`.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// The app's own changelog parser (plain TypeScript, run by Node's type
// stripping): the workflow publishes exactly the entries the app finds.
import { changelogEntries, outline, strayHeadings, untranslatedLines, withTranslation } from "./lib/release-notes.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const TYPES = ["feat", "fix", "perf", "refactor", "docs", "style", "test", "build", "ci", "chore", "revert"];
const MAX_HEADER = 100;
const HEADER =
  /^(?<type>[a-z]+)(?:\((?<scope>[a-z0-9][a-z0-9-]*(?:,[a-z0-9][a-z0-9-]*)*)\))?(?<bang>!)?: (?<subject>\S.*)$/;
const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;

/**
 * The changelog's languages (the source first), with their names and titles,
 * and the headings of each kind of section in every language. The app and the
 * website read the same file to tell the kinds apart.
 */
const CHANGELOG_CONF = JSON.parse(read("resources/changelog.json"));
const LANGUAGES = CHANGELOG_CONF.languages;
const SOURCE = LANGUAGES[0].locale;
const ENGLISH = "en-US";
/** The languages translated from the source, entry for entry. */
const TRANSLATIONS = LANGUAGES.slice(1).map((language) => language.locale);
/** One file per language, named after its locale as in `locales/`. */
const changelogFile = (locale) => `changelog/${locale}.md`;
const CHANGELOG = changelogFile(SOURCE);
const CHANGELOGS = LANGUAGES.map((language) => changelogFile(language.locale));

// Changelog sections in order, by commit type, with the kind of their heading
// in resources/changelog.json. Other types (refactor, docs, ci, ...) are
// internal and stay out of the release notes.
const SECTIONS = [
  ["breaking", "breaking"],
  ["feat", "feature"],
  ["fix", "fix"],
  ["perf", "performance"],
  ["revert", "revert"],
  ["known", "known"], // written by hand
  ["other", "other"], // commits that predate the convention
];
/** The heading `pnpm release` writes for sections of `kind` in `locale`. */
const kindHeading = (kind, locale) => CHANGELOG_CONF.sections[kind][locale][0];

/**
 * The line that links the editions, as at the top of the READMEs: `shown`
 * languages in bold, the others linked by `href`, in the order of
 * resources/changelog.json.
 */
function languageLine(locales, shown, href) {
  return LANGUAGES.filter((language) => locales.includes(language.locale))
    .map(({ locale, name }) => (shown.includes(locale) ? `**${name}**` : `[${name}](${href(locale)})`))
    .join(" · ");
}

/** The head of a changelog written from scratch: its title and the line linking the other languages. */
function changelogHead(locale) {
  const { title } = LANGUAGES.find((language) => language.locale === locale);
  const line = languageLine(
    LANGUAGES.map((language) => language.locale),
    [locale],
    (other) => `${other}.md`,
  );
  return `# ${title}\n\n${line}\n`;
}

const CARGO_TOML = "Cargo.toml";
const VERSION_FILES = ["package.json", "resources/app.json"];
const CARGO_VERSION = /(\[workspace\.package\][^[]*?\nversion = ")([^"]+)(")/;
// Top-level key only: these files are indented with two spaces.
const JSON_VERSION = /^( {2}"version": ")([^"]+)(")/m;

const HELP = `Usage: node scripts/release.mjs <command>

  bump [major|minor|patch|<version>] [--dry-run]
      Computes the next version, updates the version files and ${CHANGELOG}, writes entries to
      translate into the other languages' files under changelog/, then commits and tags (no push).
      Without a level, infers it from the commits since the last tag; with no tag at all, releases
      the current version.
      --dry-run only prints the version and the release notes in every language; no file changes.
  lint <revision range>    Checks the commit messages in the range, e.g. origin/main..HEAD
  lint --message <text>    Checks one commit message (e.g. a pull request title)
  verify <tag>             Checks the tag against the version files, the ${CHANGELOG} entry, finished
                           entries matching it item for item in the other languages; when the tag exists locally, also that it points at the current
                           commit and the version files and changelogs are committed (first step of the
                           release workflow; run it locally before pushing the tag)
  notes <version>          Prints the GitHub Release body: links to the other languages' changelogs,
                           the release notes in the source language and in English, and the download guide
                           (used by the release workflow)`;



function fail(message) {
  console.error(`${"[error]"} ${message}`);
  process.exit(1);
}

function git(...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}

function tryGit(...args) {
  try {
    return git(...args);
  } catch {
    return null;
  }
}

function read(file) {
  return readFileSync(join(root, file), "utf8");
}

function write(file, text) {
  writeFileSync(join(root, file), text);
}

// --- Conventional Commits ---

function lines(message) {
  return message.replace(/\r\n/g, "\n").trim().split("\n");
}

/** Returns the parsed header, or null when the message is not a Conventional Commit. */
function parse(message) {
  const [header, ...rest] = lines(message);
  const m = HEADER.exec(header);
  if (!m || !TYPES.includes(m.groups.type)) return null;
  const note = /^BREAKING[ -]CHANGE: *(.+)$/m.exec(rest.join("\n"))?.[1];
  return { ...m.groups, breaking: Boolean(m.groups.bang || note), note };
}

function lintMessage(message) {
  const [header = "", second] = lines(message);
  const errors = [];
  const m = HEADER.exec(header);
  if (!m)
    errors.push(
      "The first line must be `<type>(<scope>)!: <description>`; scope and ! are optional, and one space follows the colon",
    );
  else if (!TYPES.includes(m.groups.type))
    errors.push(
      `Unknown type "${m.groups.type}"; use one of: ${TYPES.join(", ")}`,
    );
  if ([...header].length > MAX_HEADER)
    errors.push(`The first line is longer than ${MAX_HEADER} characters`);
  if (second !== undefined && second.trim() !== "")
    errors.push("Leave a blank line between the first line and the body");
  return errors;
}

/** Commits in `range`, oldest first, without merges. */
function readCommits(range) {
  const log = git("log", "--no-merges", "--reverse", "--format=%H%x1f%B%x1e", range);
  return log
    .split("\x1e")
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [hash, message] = record.split("\x1f");
      return { hash, message, header: lines(message)[0], parsed: parse(message) };
    });
}

function cmdLint(args) {
  if (args[0] === "--message") {
    if (args.length < 2) fail("Missing the text to check");
    const text = args.slice(1).join(" ");
    const errors = lintMessage(text);
    if (errors.length)
      fail(
        `"${text}" does not follow Conventional Commits:\n  - ${errors.join("\n  - ")}`,
      );
    console.log("[pass] Follows Conventional Commits");
    return;
  }
  if (args.length !== 1)
    fail("Usage: lint <revision range> or lint --message <text>");
  const commits = readCommits(args[0]);
  let bad = 0;
  for (const commit of commits) {
    const errors = lintMessage(commit.message);
    if (!errors.length) continue;
    bad++;
    console.error(`${commit.hash.slice(0, 7)} ${commit.header}\n  - ${errors.join("\n  - ")}`);
  }
  if (bad)
    fail(
      `${bad} of ${commits.length} commits do not follow Conventional Commits`,
    );
  console.log(
    `[pass] ${commits.length} commits follow Conventional Commits`,
  );
}

// --- SemVer ---

function parseVersion(text) {
  const m = SEMVER.exec(text);
  return m && { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split(".") : [] };
}

function formatVersion(v) {
  return `${v.major}.${v.minor}.${v.patch}${v.pre.length ? `-${v.pre.join(".")}` : ""}`;
}

/** SemVer precedence (§11). */
function compare(a, b) {
  for (const key of ["major", "minor", "patch"]) if (a[key] !== b[key]) return a[key] - b[key];
  // A version without a prerelease ranks above its prereleases.
  if (!a.pre.length || !b.pre.length) return b.pre.length - a.pre.length;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const [x, y] = [a.pre[i], b.pre[i]];
    if (x === y) continue;
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const [nx, ny] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

/** Same rules as `npm version`: a prerelease is first promoted to its release. */
function increment(v, level) {
  const pre = v.pre.length > 0;
  if (level === "major") {
    return pre && v.minor === 0 && v.patch === 0
      ? { ...v, pre: [] }
      : { major: v.major + 1, minor: 0, patch: 0, pre: [] };
  }
  if (level === "minor") {
    return pre && v.patch === 0 ? { ...v, pre: [] } : { ...v, minor: v.minor + 1, patch: 0, pre: [] };
  }
  return pre ? { ...v, pre: [] } : { ...v, patch: v.patch + 1, pre: [] };
}

function inferLevel(commits, current) {
  let level = "patch";
  for (const { parsed } of commits) {
    if (parsed?.breaking) level = "major";
    else if (parsed?.type === "feat" && level === "patch") level = "minor";
  }
  // SemVer §4: 0.y.z is initial development, so breaking changes bump the
  // minor version until 1.0.0 is released explicitly.
  return level === "major" && current.major === 0 ? "minor" : level;
}

// --- Version files ---

function workspaceMembers() {
  const list = /^members = \[([^\]]*)\]/m.exec(read(CARGO_TOML))?.[1];
  if (!list) fail(`No workspace members in ${CARGO_TOML}`);
  return [...list.matchAll(/"([^"]+)"/g)].map(([, dir]) => {
    const manifest = read(`${dir}/Cargo.toml`);
    if (!/^version\.workspace = true$/m.test(manifest))
      fail(`${dir}/Cargo.toml does not inherit the workspace version`);
    return /^name = "([^"]+)"/m.exec(manifest)[1];
  });
}

function lockPattern(name) {
  return new RegExp(`(\\[\\[package\\]\\]\\nname = "${name}"\\nversion = ")([^"]+)(")`);
}

/** The version shared by every version file; fails if they disagree. */
function readVersion() {
  const found = [[CARGO_TOML, CARGO_VERSION.exec(read(CARGO_TOML))?.[2]]];
  for (const file of VERSION_FILES) found.push([file, JSON_VERSION.exec(read(file))?.[2]]);
  const lock = read("Cargo.lock");
  for (const name of workspaceMembers())
    found.push([`Cargo.lock (${name})`, lockPattern(name).exec(lock)?.[2]]);
  const version = found[0][1];
  if (found.some(([, v]) => !v || v !== version)) {
    const list = found.map(([file, v]) => `  ${file}: ${v ?? "not found"}`).join("\n");
    fail(`The version files disagree:\n${list}`);
  }
  return version;
}

function writeVersion(version) {
  const replace = (file, pattern) => write(file, read(file).replace(pattern, `$1${version}$3`));
  replace(CARGO_TOML, CARGO_VERSION);
  for (const file of VERSION_FILES) replace(file, JSON_VERSION);
  for (const name of workspaceMembers()) replace("Cargo.lock", lockPattern(name));
}

// --- Changelog ---

function repoUrl() {
  const url = tryGit("remote", "get-url", "origin");
  const m = url && /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url);
  return m ? `https://github.com/${m[1]}` : null;
}

function renderSection(version, prevTag, commits) {
  const repo = repoUrl();
  const link = (hash) => (repo ? `[${hash.slice(0, 7)}](${repo}/commit/${hash})` : hash.slice(0, 7));
  const entry = ({ hash, header, parsed }, text) => {
    if (!parsed) return `- ${header} (${link(hash)})`;
    const scope = parsed.scope ? `**${parsed.scope}:** ` : "";
    return `- ${scope}${text ?? parsed.subject} (${link(hash)})`;
  };
  const groups = new Map(SECTIONS.map(([key]) => [key, []]));
  for (const commit of commits) {
    const { parsed } = commit;
    if (parsed?.breaking) groups.get("breaking").push(entry(commit, parsed.note));
    const key = parsed ? parsed.type : "other";
    if (groups.has(key)) groups.get(key).push(entry(commit));
  }
  const body = SECTIONS.filter(([key]) => groups.get(key).length)
    .map(([key, kind]) => `### ${kindHeading(kind, SOURCE)}\n\n${groups.get(key).join("\n")}`)
    .join("\n\n");
  return `${sectionHeading(version, prevTag)}\n\n${body || "Internal changes only (refactoring, documentation, build); nothing is visible to users."}\n`;
}

/** "## [1.2.0](compare link) - 2026-10-12"; the first release has no link. */
function sectionHeading(version, prevTag) {
  const repo = repoUrl();
  const date = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time
  const title = repo && prevTag ? `[${version}](${repo}/compare/${prevTag}...v${version})` : version;
  return `## ${title} - ${date}`;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The heading of an entry for `version` written ahead of time, with any text
 * after the dash: `pnpm release` replaces it with the dated one. Everything
 * else reads entries with changelogEntries, which needs that date.
 */
const headingPattern = (version) =>
  new RegExp(`^## \\[?${escapeRegExp(version)}\\]?(?:\\([^)]*\\))? - .*$`, "m");

/** The text of `locale`'s changelog, or null when it has none. */
function readChangelog(locale) {
  const file = changelogFile(locale);
  return existsSync(join(root, file)) ? read(file) : null;
}

/** Every entry of `locale`'s changelog, newest first: version, date and body. */
function readEntries(locale = SOURCE) {
  const text = readChangelog(locale);
  return text === null ? [] : changelogEntries(text);
}

/** Body of the changelog entry for `version`, without its heading; null when missing or empty. */
function readNotes(version) {
  return readEntries().find((e) => e.version === version)?.notes || null;
}

/**
 * The entry to translate into `locale`, drafted from the source one: the same
 * items, with the section headings already in that language. `verify` refuses
 * it while any of the source text is left.
 */
function draft(notes, locale) {
  return notes.replace(/^(#{3,6}[ \t]+)(.+?)[ \t]*$/gm, (line, hashes, title) => {
    for (const names of Object.values(CHANGELOG_CONF.sections)) {
      const at = names[SOURCE].indexOf(title);
      if (at >= 0) return `${hashes}${names[locale][at] ?? names[locale][0]}`;
    }
    return line;
  });
}

/**
 * What keeps `locale`'s entry for `version` (in `text`) from going out beside
 * the source entry `source`: missing, dated differently, with other sections
 * or items than the source, or, when it must be `translated`, source text
 * still in it.
 */
function translationProblems(text, locale, version, source, { translated = true } = {}) {
  const file = changelogFile(locale);
  const problems = strayHeadings(text).map(
    ({ line, text: heading }) =>
      `${file} line ${line} "${heading.trim()}" is not a version entry heading. Entry headings are the same as in ${CHANGELOG}; sections inside an entry use \`###\``,
  );
  const entry = changelogEntries(text).find((e) => e.version === version);
  if (!entry?.notes)
    return [...problems, `${file} has no entry for ${version}, or the entry is empty`];
  if (source && entry.date !== source.date) {
    problems.push(
      `In ${file}, the date of ${version} (${entry.date}) differs from ${source.date} in ${CHANGELOG}`,
    );
  }
  if (source) {
    const [mine, theirs] = [outline(entry.notes), outline(source.notes)];
    if (mine.join() !== theirs.join()) {
      problems.push(
        `In ${file}, the sections and item counts of ${version} (${mine.join("/")}) differ from ${CHANGELOG} (${theirs.join("/")}); the translation must match item for item`,
      );
    }
  }
  const left = untranslatedLines(locale, entry.notes);
  if (translated && left.length) {
    const sample = left.slice(0, 3).map((line) => (line.length > 60 ? `${line.slice(0, 60)}…` : line));
    problems.push(
      `In ${file}, the entry for ${version} still has ${left.length} untranslated lines, e.g.:\n      ${sample.join("\n      ")}`,
    );
  }
  return problems;
}

/**
 * What keeps the entry for `version` in `text` from reaching the release, the
 * update dialog and the app as written. Checked before the tag is pushed: the
 * release workflow fails on the same rules only after it has started.
 */
function changelogProblems(text, version) {
  const problems = strayHeadings(text).map(
    ({ line, text: heading }) =>
      `Line ${line} "${heading.trim()}" is not a version entry heading; the app and the release workflow do not start an entry there. ` +
          "Entry headings are `## [version](compare link) - YYYY-MM-DD` (nothing after the date); sections inside an entry use `###`",
  );
  if (!changelogEntries(text).find((e) => e.version === version)?.notes) {
    problems.push(`No entry for ${version}, or the entry is empty`);
  }
  return problems;
}

function prepend(text, section) {
  const first = /^## /m.exec(text);
  const at = first ? first.index : text.length;
  const head = text.slice(0, at).trimEnd();
  const tail = text.slice(at);
  return `${head}\n\n${section}${tail ? `\n${tail}` : ""}`;
}

// --- Commands ---

function cmdBump(args) {
  const dryRun = args.includes("--dry-run");
  const target = args.find((arg) => !arg.startsWith("--"));
  const current = parseVersion(readVersion());
  if (!dryRun) {
      if (git("status", "--porcelain"))
      fail("The working tree has uncommitted changes; commit or stash them first");
    const branch = git("rev-parse", "--abbrev-ref", "HEAD");
    if (branch !== "main") fail(`Releases are made from main only; this is ${branch}`);
  }

  const prevTag = tryGit("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*");
  const commits = readCommits(prevTag ? `${prevTag}..HEAD` : "HEAD");
  if (prevTag && !commits.length) fail(`No new commits since ${prevTag}`);

  let next;
  if (!target) next = prevTag ? increment(current, inferLevel(commits, current)) : current;
  else if (["major", "minor", "patch"].includes(target)) next = increment(current, target);
  else next = parseVersion(target.replace(/^v/, "")) ?? fail(notSemver(target));
  // Without a tag the current version has never been released, so it may be released as is.
  const order = compare(next, current);
  if (order < 0 || (order === 0 && prevTag)) {
    fail(
      `The new version ${formatVersion(next)} must be higher than the current ${formatVersion(current)}`,
    );
  }
  const version = formatVersion(next);
  const tag = `v${version}`;
  if (tryGit("rev-parse", "-q", "--verify", `refs/tags/${tag}`)) fail(`Tag ${tag} already exists`);

  // Notes written ahead of time (e.g. for the first release) are kept; only
  // their heading is brought up to date.
  const before = readChangelog(SOURCE);
  const written = before !== null && headingPattern(version).test(before);
  const changelog = written
    ? before.replace(headingPattern(version), () => sectionHeading(version, prevTag))
    : prepend(before ?? changelogHead(SOURCE), renderSection(version, prevTag, commits));
  const problems = changelogProblems(changelog, version);
  if (problems.length) fail(needsEditing(CHANGELOG, problems));
  const entry = changelogEntries(changelog).find((e) => e.version === version);

  // The entry in every other language: kept when written ahead of time, else
  // drafted from the source one, to be translated before the tag is pushed.
  const translations = TRANSLATIONS.map((locale) => {
    const file = changelogFile(locale);
    const text = readChangelog(locale);
    const kept = text !== null && headingPattern(version).test(text);
    const updated = kept
      ? text.replace(headingPattern(version), () => sectionHeading(version, prevTag))
      : prepend(text ?? changelogHead(locale), `${sectionHeading(version, prevTag)}\n\n${draft(entry.notes, locale)}\n`);
    const problems = translationProblems(updated, locale, version, entry, { translated: false });
    if (problems.length) fail(needsEditing(file, problems));
    const notes = changelogEntries(updated).find((e) => e.version === version).notes;
    const untranslated = translationProblems(updated, locale, version, entry).length > 0;
    return { file, text: updated, kept, notes, untranslated };
  });
  const pending = translations.filter((translation) => translation.untranslated).map((translation) => translation.file);

  console.log(
    `Version: ${formatVersion(current)} → ${version} (last tag: ${prevTag ?? "none"}, ${commits.length} commits)\n`,
  );
  const keeping = (file) => `Keeping the release notes already written in ${file}.\n`;
  if (written) console.log(keeping(CHANGELOG));
  for (const translation of translations) if (translation.kept) console.log(keeping(translation.file));
  if (dryRun) {
    const colon = ":";
    console.log(`${CHANGELOG}${colon}\n\n${sectionHeading(version, prevTag)}\n\n${entry.notes}\n`);
    for (const translation of translations) {
      const marker = translation.untranslated ? " (to translate)" : "";
      console.log(`${translation.file}${marker}${colon}\n\n${sectionHeading(version, prevTag)}\n\n${translation.notes}\n`);
    }
    return;
  }

  writeVersion(version);
  write(CHANGELOG, changelog);
  for (const translation of translations) write(translation.file, translation.text);
  try {
    // Cargo.lock was edited by hand above; make sure Cargo agrees with it.
    execFileSync("cargo", ["metadata", "--locked", "--offline", "--format-version", "1"], {
      cwd: root,
      stdio: ["ignore", "ignore", "inherit"],
    });
  } catch {
    fail(
      "Cargo.lock does not match the manifests. The version files are modified but not committed; undo with git restore .",
    );
  }
  git("add", CARGO_TOML, "Cargo.lock", ...VERSION_FILES, ...CHANGELOGS);
  // Empty when nothing changed: a first release of the current version with
  // its notes written ahead of time on the same day.
  git("commit", "--quiet", "--allow-empty", "-m", `chore(release): ${tag}`);
  git("tag", "-a", tag, "-m", `Argus ${tag}`);
  const list = pending.join("\n  ");
  const translate = pending.length
    ? `\nTranslate the ${version} entry in these files first, item for item with the source entry, or verify fails:\n  ${list}`
    : "";
  console.log(
    `Committed chore(release): ${tag} and created tag ${tag}. Check the changelogs under changelog/; after editing,
commit with git commit --amend and move the tag with git tag -fa ${tag} -m "Argus ${tag}".${translate}
Check before pushing; pushing the tag starts the release:

  node scripts/release.mjs verify ${tag}
  git push --atomic origin main ${tag}

To undo before pushing: git tag -d ${tag} && git reset --hard HEAD~1`,
  );
}

/** A changelog that `pnpm release` must not write as it is. */
function needsEditing(file, problems) {
  const list = problems.join("\n  - ");
  return `${file} needs editing first; no files were changed:\n  - ${list}`;
}

function cmdVerify([tag]) {
  if (!tag?.startsWith("v") || !parseVersion(tag.slice(1)))
    fail(`Tag "${tag ?? ""}" is not v<semantic version>`);
  const version = readVersion();
  if (version !== tag.slice(1)) fail(`Tag ${tag} does not match version ${version}`);
  const text = readChangelog(SOURCE);
  const problems = text === null ? [missing(CHANGELOG)] : changelogProblems(text, version);
  if (problems.length) {
    const list = problems.join("\n  - ");
    fail(
      `${CHANGELOG} cannot be released as ${tag} (release with pnpm release):\n  - ${list}`,
    );
  }
  const source = readEntries().find((e) => e.version === version);
  const translationsProblems = TRANSLATIONS.flatMap((locale) => {
    const translated = readChangelog(locale);
    return translated === null
      ? [missing(changelogFile(locale))]
      : translationProblems(translated, locale, version, source);
  });
  if (translationsProblems.length) {
    const list = translationsProblems.join("\n  - ");
    fail(
      `The other languages' changelogs cannot be released as ${tag}:\n  - ${list}`,
    );
  }
  // Before pushing, the files checked above must be the ones the tag carries.
  // In the workflow the checkout is the tagged commit itself, so this holds.
  const requiredGit = (args, missingTagMessage) => {
    try {
      return git(...args);
    } catch (error) {
      if (missingTagMessage && error.status === 1) fail(missingTagMessage);
      const command = `git ${args.join(" ")}`;
      fail(`${command} failed: ${error.message}`);
    }
  };
  const tagged = requiredGit(
    ["rev-parse", "-q", "--verify", `refs/tags/${tag}^{commit}`],
    `Tag ${tag} does not exist or does not point to a commit`,
  );
  if (tagged !== requiredGit(["rev-parse", "HEAD"])) {
    fail(
      `Tag ${tag} does not point at the current commit. After changing the release commit, move the tag with git tag -fa ${tag} -m "Argus ${tag}"`,
    );
  }
  const files = [CARGO_TOML, "Cargo.lock", ...VERSION_FILES, ...CHANGELOGS];
  const changed = requiredGit(["status", "--porcelain", "--", ...files]);
  if (changed !== "")
    fail(
      `These files have uncommitted changes the tag does not carry:\n${changed}\nCommit them with git commit --amend, then move the tag`,
    );
  console.log(
    `[pass] ${tag} matches the version, the changelogs in ${LANGUAGES.length} languages`,
  );
}

const missing = (file) => `${file} is missing`;
const noEntry = (version) =>
  `${CHANGELOG} has no entry for ${version ?? "(no version given)"}`;
const notSemver = (version) => `"${version}" is not a valid semantic version`;

/** The repository's web address, from the workflow's environment or the `origin` remote. */
function publicRepo() {
  return process.env.GITHUB_REPOSITORY
    ? `${process.env.GITHUB_SERVER_URL ?? "https://github.com"}/${process.env.GITHUB_REPOSITORY}`
    : repoUrl();
}

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces as hyphens. */
function anchor(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replaceAll(" ", "-");
}

/**
 * The GitHub release's changes followed by the download guide. The
 * release shows the source-language and English notes in full; a line at the top, as
 * in the READMEs, links the entry in each other language's changelog.
 */
function cmdNotes([version]) {
  const source = version && readEntries().find((e) => e.version === version);
  if (!source?.notes) fail(noEntry(version));
  const notes = source.notes;
  const english = readEntries(ENGLISH).find((e) => e.version === version)?.notes;
  const shown = english && ENGLISH !== SOURCE ? [SOURCE, ENGLISH] : [SOURCE];
  const linked = TRANSLATIONS.filter(
    (locale) => !shown.includes(locale) && readEntries(locale).some((e) => e.version === version && e.notes),
  );
  const repo = publicRepo();
  const href = (locale) =>
    `${repo ? `${repo}/blob/v${version}/` : ""}${changelogFile(locale)}#${anchor(`${version} - ${source.date}`)}`;
  const languages = linked.length ? `${languageLine([...shown, ...linked], shown, href)}\n\n` : "";
  const nameOf = (locale) => LANGUAGES.find((language) => language.locale === locale).name;
  const changes = english && ENGLISH !== SOURCE ? `## ${nameOf(SOURCE)}\n\n${notes}\n\n## ${nameOf(ENGLISH)}\n\n${english}` : notes;
  const downloads = read("scripts/lib/release-downloads.md").trim().replaceAll("{{version}}", version);
  console.log(`${languages}${changes}\n\n---\n\n${downloads}`);
}

const [command, ...args] = process.argv.slice(2);
const commands = {
  bump: cmdBump,
  lint: cmdLint,
  verify: cmdVerify,
  notes: cmdNotes,
};
if (commands[command]) commands[command](args);
else if (!command || command === "help" || command === "--help") console.log(HELP);
else fail(`${"Unknown command: "}${command}\n\n${HELP}`);
