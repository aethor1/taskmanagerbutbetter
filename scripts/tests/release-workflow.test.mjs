import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workflow = readFileSync(new URL("../../.github/workflows/release.yml", import.meta.url), "utf8");
const wingetWorkflow = readFileSync(new URL("../../.github/workflows/winget.yml", import.meta.url), "utf8");

// The update signing secrets, as GitHub expressions name them: `secrets.NAME`
// or `secrets['NAME']`, in any case.
const SECRETS = ["TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD", "ARGUS_PQ_SIGNING_KEY"];
const keys = (text) =>
  [...text.matchAll(/\bsecrets\s*(?:\.\s*(\w+)|\[\s*['"]([^'"]+)['"]\s*\])/g)]
    .map((match) => (match[1] ?? match[2]).toUpperCase())
    .filter((name) => SECRETS.includes(name));

/**
 * A job's steps, read by how deep YAML nests each line rather than at fixed
 * columns: each step's name, its text without comments, whether it runs an
 * action, and the lines of its `run` script.
 */
function steps(job) {
  const lines = workflow.split(/\r?\n/);
  const depth = (i) => lines[i].length - lines[i].trimStart().length;
  const text = (i) => lines[i].trim();
  // The lines after `at` while `inside` holds, leaving out blank and comment lines.
  const block = (at, inside) => {
    const found = [];
    for (let i = at + 1; i < lines.length; i++) {
      if (!text(i) || text(i).startsWith("#")) continue;
      if (!inside(i)) break;
      found.push(i);
    }
    return found;
  };
  const child = (at, name) => {
    const nested = block(at, (i) => depth(i) > depth(at));
    const level = Math.min(...nested.map(depth));
    const found = nested.find((i) => depth(i) === level && new RegExp(`^${name}:(\\s|$)`).test(text(i)));
    assert(found !== undefined, `release.yml has no ${name}`);
    return found;
  };
  const list = child(child(lines.findIndex((line) => /^jobs:(\s|$)/.test(line)), job), "steps");
  // A sequence may also start at its key's own depth.
  const level = depth(block(list, () => true)[0]);
  const items = block(list, (i) => depth(i) > level || (depth(i) === level && text(i).startsWith("-")));
  const starts = items.filter((i) => depth(i) === level);
  return starts.map((start, n) => {
    const own = items.filter((i) => i >= start && (n + 1 === starts.length || i < starts[n + 1]));
    // The step's keys line up with the one after the dash.
    const dash = /^-\s*/.exec(text(start))[0];
    const keyed = level + dash.length;
    const entries = own.map((i) => (i === start ? [keyed, text(i).slice(dash.length)] : [depth(i), text(i)]));
    const field = (name) => entries.find(([at, line]) => at === keyed && line.startsWith(`${name}:`));
    const value = (entry) => entry[1].replace(/^[\w-]+:\s*/, "");
    let run = [];
    const script = field("run");
    if (script && /^[|>][-+\d]*(\s+#.*)?$/.test(value(script))) {
      const rest = entries.slice(entries.indexOf(script) + 1);
      const end = rest.findIndex(([at]) => at <= keyed);
      run = (end < 0 ? rest : rest.slice(0, end)).map(([, line]) => line);
    } else if (script) {
      run = [value(script).replace(/^(['"])(.*)\1$/, "$2")];
    }
    return {
      name: field("name") ? value(field("name")) : "",
      text: own.map((i) => lines[i]).join("\n"),
      action: Boolean(field("uses")),
      run,
    };
  });
}

test("the WinGet publishing workflow stays isolated from signing keys, pins actions, and publishes stable releases only", () => {
  assert.equal(keys(wingetWorkflow).length, 0, "winget.yml must never touch update signing secrets");
  for (const match of wingetWorkflow.matchAll(/\buses:\s*([^\s#]+)/g)) {
    const ref = match[1];
    assert.match(ref, /@[0-9a-f]{40}$/, `winget.yml action is not pinned to a commit SHA: ${ref}`);
  }
  assert.match(
    workflow,
    /\bwinget:\s*\r?\n\s+needs:\s*publish\r?\n\s+if:\s*\$\{\{\s*!contains\(github\.ref_name,\s*'-'\)\s*&&\s*vars\.ARGUS_WINGET_PUBLISH\s*==\s*'true'\s*\}\}/,
    "release.yml must gate winget submission on publish, stable tags, and ARGUS_WINGET_PUBLISH",
  );
  // WINGET_GITHUB_TOKEN appears only in workflow_call declaration, boolean check, and the submit step.
  const tokenRefs = [...wingetWorkflow.matchAll(/secrets\.WINGET_GITHUB_TOKEN/g)];
  assert.equal(tokenRefs.length, 2, "WINGET_GITHUB_TOKEN should only be referenced by the preflight check and submit step");
});
