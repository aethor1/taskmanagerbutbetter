import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inserted, plan, removed, splitKey, write } from "../lib/locale-keys.mjs";

test("a key names its catalog file and a path in it", () => {
  assert.deepEqual(splitKey("tasks.explorer.note"), { namespace: "tasks", path: ["explorer", "note"] });
  assert.throws(() => splitKey("tasks"), /expected <file>\.<key>/);
  assert.throws(() => splitKey("tasks..note"), /expected <file>\.<key>/);
  assert.throws(() => splitKey("levels.3"), /digits alone/);
});

test("a new key keeps the place it was given", () => {
  const catalog = { title: "T", explorer: { title: "E", confirm: "C", done: "D" }, last: "L" };
  assert.deepEqual(Object.keys(inserted(catalog, ["explorer", "note"], "N", { after: "confirm" }).explorer), ["title", "confirm", "note", "done"]);
  assert.deepEqual(Object.keys(inserted(catalog, ["explorer", "note"], "N", { before: "title" }).explorer), ["note", "title", "confirm", "done"]);
  assert.deepEqual(Object.keys(inserted(catalog, ["explorer", "note"], "N").explorer), ["title", "confirm", "done", "note"]);
  // The other keys, and the original, are untouched.
  assert.deepEqual(Object.keys(inserted(catalog, ["extra"], "X", { after: "title" })), ["title", "extra", "explorer", "last"]);
  assert.deepEqual(Object.keys(catalog.explorer), ["title", "confirm", "done"]);
  // A group that does not exist yet is created at the end.
  assert.deepEqual(inserted(catalog, ["fresh", "inner", "text"], { one: "a", other: "b" }).fresh, { inner: { text: { one: "a", other: "b" } } });

  assert.throws(() => inserted(catalog, ["title"], "again"), /already exists/);
  assert.throws(() => inserted(catalog, ["explorer", "note"], "N", { after: "missing" }), /no "missing" beside note/);
  assert.throws(() => inserted(catalog, ["title", "inner"], "N"), /title is a text, not a group/);
  assert.throws(() => inserted(catalog, ["empty"], ""), /non-empty string or plural forms/);
  assert.throws(() => inserted(catalog, ["bad"], { several: "x" }), /non-empty string or plural forms/);
  assert.throws(() => inserted(catalog, ["both"], "x", { after: "title", before: "last" }), /not both/);
});

test("a removed key takes an emptied group with it", () => {
  const catalog = { title: "T", explorer: { only: "O" }, panel: { a: "A", b: "B" } };
  assert.deepEqual(removed(catalog, ["explorer", "only"]), { title: "T", panel: { a: "A", b: "B" } });
  assert.deepEqual(removed(catalog, ["panel", "a"]), { title: "T", explorer: { only: "O" }, panel: { b: "B" } });
  assert.throws(() => removed(catalog, ["panel", "c"]), /panel\.c|c does not exist/);
  assert.throws(() => removed(catalog, ["title", "x"]), /not a group/);
});

test("keys are added to and removed from the English catalogs", () => {
  const root = mkdtempSync(join(tmpdir(), "argus-locales-"));
  try {
    const original = { title: "Title", confirm: "Confirm" };
    mkdirSync(join(root, "en-US"));
    writeFileSync(join(root, "en-US", "tasks.json"), `${JSON.stringify(original, null, 2)}\n`);
    const read = () => JSON.parse(readFileSync(join(root, "en-US", "tasks.json"), "utf8"));
    const texts = { "en-US": { one: "Ended {count} process", other: "Ended {count} processes" } };

    const changes = plan(root, [{ add: "tasks.ended", texts, after: "title" }]);
    assert.equal(Object.keys(changes.next).length, 1);
    assert.deepEqual(read(), original, "planning writes nothing");
    write(changes.next);
    assert.deepEqual(Object.keys(read()), ["title", "ended", "confirm"]);
    assert.deepEqual(read().ended, texts["en-US"]);
    assert(readFileSync(join(root, "en-US", "tasks.json"), "utf8").endsWith("}\n"));
    write(changes.previous);
    assert.deepEqual(read(), original);

    assert.throws(() => plan(root, [{ add: "tasks.partial", texts: {} }]), /no text for en-US/);
    assert.throws(() => plan(root, [{ add: "tasks.extra", texts: { ...texts, "ko-KR": "x" } }]), /ko-KR is not a language/);
    assert.throws(() => plan(root, [{ add: "missing.key", texts: { "en-US": "A" } }]), /missing\.json does not exist/);
    assert.throws(() => plan(root, [{ add: "tasks.title", texts: { "en-US": "A" } }]), /tasks\.json: title already exists/);

    // Two edits in one go see each other; a removal is planned the same way.
    const both = plan(root, [{ add: "tasks.group.first", texts: { "en-US": "One" } }, { add: "tasks.group.second", texts: { "en-US": "Two" }, before: "first" }, { remove: "tasks.confirm" }]);
    write(both.next);
    assert.deepEqual(read(), { title: "Title", group: { second: "Two", first: "One" } });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
