// Checks the catalogs in locales/ (English, en-US, the only language Argus
// ships) and the code that uses them; run by `pnpm check` and CI.
//
//   node scripts/i18n.mjs           check, exit 1 on errors
//   node scripts/i18n.mjs --unused  also list keys nothing seems to use
//
// - en-US is the only locale, and every list of languages in the code and the
//   installer names it alone;
// - a message with {count} may be split into the English plural forms
//   ({"one": …, "other": …});
// - the catalogs contain no Han text;
// - native.json and the desktop catalogs share no key;
// - every key the Rust code looks up (tr!("…")) exists, with the same placeholders;
// - user-facing text is not written into the code: Chinese outside comments,
//   tests and tools/window-probe/fixtures is an error. Mark a deliberate exception with
//   `i18n-ignore` in a comment on the line.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { macroCalls } from "./lib/rust-calls.mjs";
import { sharedKeys, textErrors } from "./lib/locale-validation.mjs";
import { installerLanguages } from "./lib/installer-locales.mjs";
import { terminology } from "./lib/terminology.mjs";

const root = join(import.meta.dirname, "..");
const SOURCE = "en-US";
const PLURAL = new Set(["zero", "one", "two", "few", "many", "other"]);
const HAN = /[㐀-鿿豈-﫿]/;

const errors = [];
const error = (where, message) => errors.push(`${where}: ${message}`);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const rel = (path) => relative(root, path).replaceAll("\\", "/");

// ---- Catalogs ----------------------------------------------------------------------

const localesDir = join(root, "locales");
const locales = readdirSync(localesDir).filter((name) => statSync(join(localesDir, name)).isDirectory());

/** Flattens a catalog to dotted keys; plural objects stay whole. */
function flatten(node, prefix, out, file) {
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else if (value && typeof value === "object" && isPlural(value)) out.set(path, value);
    else if (value && typeof value === "object") flatten(value, path, out, file);
    else error(file, `${path} is neither text nor a group`);
  }
  return out;
}
const isPlural = (value) =>
  Object.keys(value).length > 0 &&
  Object.keys(value).every((k) => PLURAL.has(k)) &&
  Object.values(value).every((v) => typeof v === "string");

function load(locale) {
  const dir = join(localesDir, locale);
  const namespaces = new Map();
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const file = `locales/${locale}/${name}`;
    try {
      namespaces.set(name.slice(0, -5), flatten(JSON.parse(readFileSync(join(dir, name), "utf8")), "", new Map(), file));
    } catch (e) {
      error(file, `invalid JSON: ${e.message}`);
    }
  }
  return namespaces;
}

const texts = (value) => (typeof value === "string" ? [value] : Object.values(value));
const placeholders = (value) => new Set(texts(value).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1])));
const tags = (text) => [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort().join(",");
const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const list = (set) => [...set].map((x) => `{${x}}`).join(" ") || "none";

const catalogs = new Map(locales.map((l) => [l, load(l)]));
const source = catalogs.get(SOURCE);
if (!source) throw new Error(`locales/${SOURCE} is missing`);
if (locales.length !== 1) error("locales", `${SOURCE} must be the only locale, found ${locales.join(", ")}`);

const registered = [...readFileSync(join(root, "crates/argus-view-logic/src/catalog.rs"), "utf8").matchAll(/register!\(\w+,\s*"([^"]+)"\)/g)].map(m => m[1]);
const nativeLocales = [...readFileSync(join(root, "crates/argus-core/src/i18n.rs"), "utf8").matchAll(/#\[serde\(rename = "([^"]+)"\)\]/g)].map(m => m[1]);
for (const [where, tags] of [["desktop catalogs", registered], ["native locales", nativeLocales], ["installer languages", Object.keys(installerLanguages)]]) {
  if (tags.length !== locales.length || !same(new Set(locales), new Set(tags))) error(where, "registered languages differ from locales/");
}
const nsisLanguages = [...readFileSync(join(root, "packaging/windows/installer-template.nsi"), "utf8").matchAll(/^!insertmacro MUI_LANGUAGE "([^"]+)"/gm)].map(m => m[1].toUpperCase());
if (nsisLanguages.length !== locales.length || !same(new Set(nsisLanguages), new Set(Object.values(installerLanguages)))) error("installer template", "MUI languages differ from installer catalogs");
for (const [locale, namespaces] of catalogs) {
  const months = namespaces.get("format")?.get("monthNames");
  if (typeof months !== "string" || months.trim().split(/\s+/u).length !== 12) error(`locales/${locale}/format.json`, "monthNames must contain twelve entries");
}

const categories = new Intl.PluralRules(SOURCE).resolvedOptions().pluralCategories;
for (const [ns, keys] of source) {
  const file = `locales/${SOURCE}/${ns}.json`;
  for (const [key, value] of keys) {
    if (typeof value !== "string") {
      if (!placeholders(value).has("count")) error(file, `${key}: plural forms need {count}`);
      for (const category of categories) if (!(category in value)) error(file, `${key}: plural forms need "${category}"`);
      for (const category of Object.keys(value)) if (!categories.includes(category)) error(file, `${key}: unused plural form "${category}"`);
    }
    const forms = typeof value === "string" ? { text: value } : value;
    for (const [form, text] of Object.entries(forms)) {
      const label = form === "text" ? key : `${key}.${form}`;
      if (HAN.test(text)) error(file, `${label}: Chinese text in the English catalog`);
      if (/QZX\d|XZQ|\[ZX\d+XZ\]/.test(text)) error(file, `${label}: translation marker left in text`);
      for (const message of textErrors(text, text, { key: `${ns}.${key}` })) error(file, `${label}: ${message}`);
    }
  }
}

// Policy references must follow catalog renames rather than silently losing coverage.
for (const key of [...Object.keys(terminology.exactLabels), ...Object.keys(terminology.localizedPhrases)]) {
  const dot = key.indexOf(".");
  if (!source.get(key.slice(0, dot))?.has(key.slice(dot + 1))) error("resources/terminology.json", `unknown catalog key: ${key}`);
}

// ---- Code ----------------------------------------------------------------------------

const rustDirs = ["src-gpui/src", "crates/argus-view-logic/src", "crates/argus-core/src", "crates/argus-service/src", "crates/argus-app/src"];
const rustFiles = rustDirs.flatMap((d) => walk(join(root, d))).filter((f) => f.endsWith(".rs"));
// The interface and its logic outside GPUI read the desktop catalogs.
const desktop = (file) => rel(file).startsWith("src-gpui/") || rel(file).startsWith("crates/argus-view-logic/");
const views = (file) => rel(file).startsWith("src-gpui/src/frontend") || rel(file).startsWith("crates/argus-view-logic/");

// Rust lookups: tr!("key") and tr!("key", name = value, …).
const native = source.get("native") ?? new Map();
const application = new Map([...source].filter(([ns]) => ns !== "native" && ns !== "installer").flatMap(([ns, keys]) => [...keys].map(([key, value]) => [`${ns}.${key}`, value])));
for (const key of sharedKeys(native.keys(), application.keys())) error(`locales/${SOURCE}/native.json`, `${key} is also a desktop catalog key; the window would show this text instead`);
for (const file of rustFiles) {
  const text = readFileSync(file, "utf8");
  // Each call on its own, with only its own arguments: one nested in another's
  // arguments is checked too, and lends the outer call none of its names.
  for (const { key, names, index } of macroCalls(text, "tr")) {
    const line = text.slice(0, index).split("\n").length;
    const where = `${rel(file)}:${line}`;
    const template = native.get(key) ?? (desktop(file) ? application.get(key) : undefined);
    if (template === undefined) {
      error(where, `tr!("${key}") is not in locales/${SOURCE}/native.json`);
      continue;
    }
    const args = new Set(names);
    const want = placeholders(template);
    if (!same(args, want)) error(where, `tr!("${key}") passes ${list(args)}, the text has ${list(want)}`);
  }
}

// Native view adapters and shared view logic also look up labels without placeholders.
for (const file of rustFiles.filter(desktop)) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/\bi18n::text\(\s*"([\w.]+)"\s*\)/g)) {
    const key = match[1];
    if (!native.has(key) && !application.has(key)) error(rel(file), `unknown i18n::text key: ${key}`);
    else if (placeholders(native.get(key) ?? application.get(key)).size) error(rel(file), `i18n::text needs formatted arguments: ${key}`);
  }
  if (!views(file)) continue;
  for (const match of text.matchAll(/\b(?:counted|quantity)\(\s*"([\w.]+)"/g)) {
    const template = application.get(match[1]) ?? native.get(match[1]);
    if (template === undefined || !placeholders(template).has("count")) error(rel(file), `counted needs a catalog key with {count}: ${match[1]}`);
  }
  for (const match of text.matchAll(/\blabel\(\s*"([\w.]+)"\s*\)/g)) {
    const key = match[1];
    if (!native.has(key) && !application.has(key)) error(rel(file), `unknown native view label: ${key}`);
    else if (placeholders(native.get(key) ?? application.get(key)).size) error(rel(file), `label needs formatted arguments: ${key}`);
  }
}

// Text written into the code instead of a catalog.
for (const file of rustFiles) {
  const name = rel(file);
  let inTest = false;
  let inBlock = false;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (/#\[cfg\(test\)\]/.test(line)) inTest = true;
      if (inTest || line.includes("i18n-ignore")) return;
      let code = line;
      if (inBlock) {
        const end = code.indexOf("*/");
        if (end < 0) return;
        code = code.slice(end + 2);
        inBlock = false;
      }
      code = code.replace(/\/\*.*?\*\//g, "");
      if (code.includes("/*")) {
        code = code.slice(0, code.indexOf("/*"));
        inBlock = true;
      }
      // Line comments (but not "//" inside a string such as a URL).
      code = code.replace(/(^|[^:"'])\/\/.*$/, "$1");
      if (/^\s*\*/.test(code)) return;
      if (HAN.test(code)) error(`${name}:${i + 1}`, `text in code: ${code.trim().slice(0, 80)}`);
    });
}

// ---- Unused keys (informational) --------------------------------------------------------

if (process.argv.includes("--unused")) {
  const literals = new Set(
    rustFiles.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1])),
  );
  // Keys built with format!, e.g. "shell.page.{page}", as patterns.
  const dynamic = [...literals]
    .filter((l) => l.includes("{") && /^[a-zA-Z]+\.[\w.{}:?]*$/.test(l))
    .map((l) => new RegExp(`^${l.split(/\{[^}]*\}/).map((s) => s.replaceAll(".", "\\.")).join("[\\w.]+")}$`));
  // A parent below the namespace written on its own ("settings.privilege.install")
  // is extended at run time ("{prefix}.title").
  const extended = (key) => key.split(".").some((_, i, parts) => i >= 2 && literals.has(parts.slice(0, i).join(".")));
  for (const [ns, keys] of source) {
    if (ns === "installer") continue; // Referenced by generated NSIS LangStrings.
    for (const key of keys.keys()) {
      const full = ns === "native" ? key : `${ns}.${key}`;
      if (literals.has(full) || dynamic.some((re) => re.test(full)) || extended(full)) continue;
      console.log(`unused? ${ns}: ${key}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} problem${errors.length === 1 ? "" : "s"}`);
  process.exit(1);
}
console.log(`i18n: ${SOURCE}, ${[...source.values()].reduce((n, k) => n + k.size, 0)} keys, OK`);
