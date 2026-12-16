// Collects the license texts of the third-party code shipped in argus.exe:
// the Rust crates linked into it and the vendored components.
// Writes THIRD-PARTY-NOTICES.txt; `--check` only reports whether it is current.
// Needs the crate sources locally (any build or `cargo fetch` downloads them).
// Usage: node scripts/notices.mjs [--check]

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = "THIRD-PARTY-NOTICES.txt";
const TARGETS = ["x86_64-pc-windows-msvc", "aarch64-pc-windows-msvc"];
const LICENSE_FILE = /^(licen[cs]e|copying|copyright|notice|unlicense)([-_.].*)?$/i;
const NOT_TEXT = /\.(rs|toml|json|js|ts|html|py|sh)$/i;

function fail(message) {
  console.error(`${"[error]"} ${message}`);
  process.exit(1);
}

/** License texts shipped in a package directory, normalized. */
function licenseTexts(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && LICENSE_FILE.test(e.name) && !NOT_TEXT.test(e.name))
    .map((e) => e.name)
    .sort()
    .map((name) =>
      readFileSync(join(dir, name), "utf8")
        .replace(/^﻿/, "")
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+$/gm, "")
        .trim(),
    )
    .filter(Boolean);
}

/** Crates linked into argus.exe: normal dependencies across supported Windows targets, without proc macros. */
function crates() {
  const byId = new Map();
  for (const target of TARGETS) {
    let metadata;
    try {
      metadata = JSON.parse(
        execFileSync(
          "cargo",
          ["metadata", "--format-version", "1", "--locked", "--offline", "--filter-platform", target],
          { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] },
        ),
      );
    } catch (e) {
      fail(
        `cargo metadata failed (it needs the dependency sources locally; run cargo fetch first): ${e.stderr ?? e.message}`,
      );
    }
    const packages = new Map(metadata.packages.map((p) => [p.id, p]));
    const nodes = new Map(metadata.resolve.nodes.map((n) => [n.id, n]));
    const procMacro = (p) => p.targets.some((t) => t.kind.includes("proc-macro"));
    const app = metadata.packages.find((p) => p.name === "argus" && p.source === null);
    const seen = new Set();
    const stack = [app.id];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      for (const dep of nodes.get(id).deps) {
        if (dep.dep_kinds.some((k) => k.kind === null) && !procMacro(packages.get(dep.pkg)))
          stack.push(dep.pkg);
      }
    }
    for (const id of seen) {
      const p = packages.get(id);
      if (p.source !== null || !metadata.workspace_members.includes(p.id)) {
        byId.set(`${p.name}@${p.version}`, p);
      }
    }
  }
  return [...byId.values()].map((p) => ({
    name: p.name,
    version: p.version,
    license: p.license ?? (p.license_file ? `see ${p.license_file}` : "not declared"),
    url: p.repository ?? `https://crates.io/crates/${p.name}`,
    texts: licenseTexts(dirname(p.manifest_path)),
  }));
}

function vendored() {
  return ["pawnio", "cpu-layouts"].map((component) => {
    const dir = join(root, "crates/argus-service/vendor", component);
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    for (const [name, hash] of Object.entries(manifest.sha256)) {
      const actual = createHash("sha256").update(readFileSync(join(dir, name))).digest("hex");
      if (actual !== hash) fail(`${component} module/source hash mismatch: ${name}`);
    }
    return { ...manifest, texts: [manifest.copyright, ...licenseTexts(dir)] };
  });
}

/** Pictures bundled into argus.exe, with the license that covers them. */
function bundled() {
  return [join(root, "resources/tray/runner")].map((dir) => {
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    for (const [name, hash] of Object.entries(manifest.sha256)) {
      const actual = createHash("sha256").update(readFileSync(join(dir, name))).digest("hex");
      if (actual !== hash) fail(`Bundled asset checksum mismatch: ${name}`);
    }
    return { ...manifest, texts: [manifest.copyright, ...licenseTexts(dir)] };
  });
}

function render(rust, native, assets) {
  const all = [...rust, ...native, ...assets];
  const byName = (a, b) => a.name.localeCompare(b.name, "en") || a.version.localeCompare(b.version, "en");
  const line = (p) => `  ${p.name} ${p.version} (${p.license}) ${p.url}`;
  const rule = "=".repeat(80);
  const out = [
    "Argus third-party component notices",
    "",
    "Argus releases contain the third-party components listed below. Each component is licensed",
    "under its own license; the license texts shipped with the components follow, and identical texts appear once.",
    "",
    "Argus statically links the Rust standard library, which is licensed under MIT OR Apache-2.0;",
    "see https://github.com/rust-lang/rust/blob/master/COPYRIGHT.",
    "",
    "This file is generated by scripts/notices.mjs; do not edit it by hand.",
    "",
    `Rust components (${rust.length})`,
    ...rust.sort(byName).map(line),
    "",
    `Kernel sensor module (${native.length} components)`,
    ...native.sort(byName).map(line),
    "",
    `Bundled assets (${assets.length} components)`,
    ...assets.sort(byName).map(line),
  ];

  // Most texts are the same license with a different copyright line. Each
  // license body appears once, preceded by every copyright line that came
  // with it, so no notice is lost.
  // A notice line ("Copyright (c) 2019 …", "Copyright 2015-2020 …"), not prose
  // such as Apache's wrapped "copyright notice that is included in …".
  const COPYRIGHT = /^\s*(copyright\s*(\(c\)|©|\d{4})|\(c\)\s*\d{4}|©\s*\d{4})/i;
  const groups = new Map();
  for (const p of all) {
    for (const text of p.texts) {
      const lines = text.split("\n");
      const body = lines
        .filter((l) => !COPYRIGHT.test(l))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      const key = body.replace(/\s+/g, " ");
      const group = groups.get(key) ?? { body, users: new Set(), copyrights: new Set() };
      group.users.add(`${p.name} ${p.version}`);
      for (const l of lines.filter((l) => COPYRIGHT.test(l))) group.copyrights.add(l.trim());
      groups.set(key, group);
    }
  }
  const sorted = [...groups.values()].sort(
    (a, b) => b.users.size - a.users.size || a.body.localeCompare(b.body, "en"),
  );
  for (const { body, users, copyrights } of sorted) {
    out.push("", rule, `Applies to: ${[...users].sort((a, b) => a.localeCompare(b, "en")).join(", ")}`, rule, "");
    if (copyrights.size) out.push(...[...copyrights].sort((a, b) => a.localeCompare(b, "en")), "");
    out.push(body);
  }

  const missing = all.filter((p) => p.texts.length === 0);
  if (missing.length) {
    out.push(
      "",
      rule,
      "The following components ship without a license text and are licensed as declared (full texts at https://spdx.org/licenses/):",
      rule,
      "",
      ...missing.sort(byName).map(line),
    );
  }
  return `${out.join("\n")}\n`;
}

const text = render(crates(), [...vendored(),{name:"Native installer templates (Tauri-derived)",version:"2.12.3",license:"MIT OR Apache-2.0",url:"https://github.com/tauri-apps/tauri",texts:[readFileSync(join(root,"packaging/windows/LICENSE-TAURI-MIT"),"utf8"),readFileSync(join(root,"packaging/windows/LICENSE-TAURI-APACHE"),"utf8")]}], bundled());
const path = join(root, OUT);
if (process.argv.includes("--check")) {
  if (!existsSync(path) || readFileSync(path, "utf8") !== text) {
    fail(
      `${OUT} does not match the dependencies; run node scripts/notices.mjs and commit the result`,
    );
  }
  console.log(`[pass] ${OUT} matches the dependencies`);
} else {
  writeFileSync(path, text);
  const kb = Math.round(Buffer.byteLength(text) / 1024);
  console.log(`Wrote ${OUT} (${kb} KB)`);
}
