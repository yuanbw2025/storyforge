/* global structuredClone */
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSkill } from "./build.mjs";
let temp, skill, model, project, example;
before(async () => {
  temp = await mkdtemp(join(tmpdir(), "atlas-skill-unit-"));
  skill = await buildSkill(temp);
  model = await import(pathToFileURL(join(skill, "scripts/model.mjs")).href);
  project = await import(
    pathToFileURL(join(skill, "scripts/project.mjs")).href
  );
  example = JSON.parse(
    await readFile(join(skill, "assets/examples/yunxi.json"), "utf8"),
  );
});
after(async () => {
  await rm(temp, { recursive: true, force: true });
});
test("four original worlds validate their declared relationships and portable identity", async () => {
  for (const name of ["yunxi", "tidal", "copper", "zhechao"]) {
    const w = JSON.parse(
      await readFile(join(skill, "assets/examples", name + ".json"), "utf8"),
    );
    const v = model.validateWorld(w);
    assert.equal(v.world.worldId, name === "zhechao" ? "zhechao-realms" : name);
    assert.deepEqual(v.warnings, []);
    assert.equal(v.geometry.features.length, w.map.features.length);
  }
});
test("confirmed spatial errors and missing connections cannot silently become maps", () => {
  const w = structuredClone(example);
  w.map.features.find((x) => x.id === "pass").points = [[430, 600]];
  assert.throws(() => model.validateWorld(w), /空间约束/);
  const off = structuredClone(example);
  off.map.features.find((x) => x.id === "city").points = [[1190, 30]];
  assert.throws(() => model.validateWorld(off), /陆地/);
  const disconnected = structuredClone(example);
  disconnected.map.features.find((x) => x.id === "road").points = [
    [200, 400],
    [300, 400],
  ];
  assert.throws(() => model.validateWorld(disconnected), /空间约束/);
});
test("proposal conflicts stay visible without falsifying confirmed data", () => {
  const w = structuredClone(example);
  w.constraints = [
    {
      id: "test",
      kind: "south-of",
      from: "pass",
      to: "city",
      status: "proposal",
      sourceIds: [],
    },
  ];
  assert.equal(model.validateWorld(w).warnings.length, 1);
});
test("rejects malformed ownership, duplicate IDs, external source references and enormous geometry", () => {
  for (const mutate of [
    (w) => (w.worldId = "../secret"),
    (w) => w.map.features.push(w.map.features[0]),
    (w) => (w.sections[0].sourceIds = ["missing"]),
    (w) => (w.map.features[0].points[0] = [Infinity, 0]),
    (w) => (w.map.features[0].points[0] = [-1, 20]),
    (w) => (w.map.width = 999999),
  ]) {
    const w = structuredClone(example);
    mutate(w);
    assert.throws(() => model.validateWorld(w));
  }
});
test("safe revision records history and keeps unrelated feature positions unchanged", async () => {
  const dir = join(temp, "revision");
  const v = await project.createProject(example, dir);
  const next = structuredClone(example);
  next.revision++;
  next.sections[0].content += " 作者确认保留传说。";
  const done = await project.reviseProject(next, dir, v.hash);
  assert.equal(done.world.revision, 2);
  assert.deepEqual(done.world.map, example.map);
  const previous = JSON.parse(
    await readFile(join(dir, "history", v.hash + ".json"), "utf8"),
  );
  assert.deepEqual(previous, example);
});
test("stale base, foreign world, invalid candidate and competing writer all retain original", async () => {
  const dir = join(temp, "guarded");
  const v = await project.createProject(example, dir);
  const next = structuredClone(example);
  next.revision++;
  for (const [value, hash] of [
    [next, "wrong"],
    [{ ...next, worldId: "other" }, v.hash],
    [{ ...next, revision: 20 }, v.hash],
  ]) {
    await assert.rejects(project.reviseProject(value, dir, hash));
    assert.deepEqual((await project.readProject(dir)).world, example);
  }
  await writeFile(join(dir, ".world-atlas.lock"), "another-writer");
  await assert.rejects(project.reviseProject(next, dir, v.hash), /另一操作/);
  assert.deepEqual((await project.readProject(dir)).world, example);
});
test("create never overwrites an existing project and JSON roundtrip remains portable", async () => {
  const dir = join(temp, "portable");
  const v = await project.createProject(example, dir);
  await assert.rejects(project.createProject(example, dir));
  const restored = await project.createProject(
    JSON.parse(await readFile(join(dir, "world.json"), "utf8")),
    join(temp, "restored"),
  );
  assert.equal(restored.hash, v.hash);
});
test("source installation contains no app, database, credentials or unsupported vector export claim", async () => {
  const core = await readFile(join(skill, "scripts/core.mjs"), "utf8"),
    viewer = await readFile(join(skill, "assets/viewer.js"), "utf8");
  for (const s of [
    "indexedDB.open",
    "storyforge-fsa",
    "STORYFORGE_LOCAL_API_HOME",
    "sk-proj-",
  ])
    assert.ok(!core.includes(s) && !viewer.includes(s));
  const manifest = JSON.parse(
    await readFile(join(skill, "package-manifest.json"), "utf8"),
  );
  assert.ok(manifest.files.some((x) => x.path === "assets/atlas-serif.woff2"));
  assert.ok(manifest.files.some((x) => x.path === "assets/FONT-LICENSE.txt"));
});
