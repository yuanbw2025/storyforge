/* global process, console, document */
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const skill = resolve(process.argv[2]),
  out = resolve(process.argv[3]),
  cli = join(skill, "scripts/atlas.mjs");
const digest = (b) => createHash("sha256").update(b).digest("hex");
await mkdir(out, { recursive: false });
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, [cli, ...args], {
      cwd: out,
      encoding: "utf8",
      timeout: 120000,
      maxBuffer: 1024 * 1024,
    }),
  );
const receipt = {
  version: "0.2.0",
  platform: process.platform,
  node: process.version,
  hostTextOrigin:
    "Current host assistant authored original structured worlds; no additional model API requests",
  imageEnhancement:
    "Reference round-trip uses a synthetic provider response, not a real image model",
  checks: {},
  worlds: [],
};
receipt.checks.doctor = run("doctor").filesVerified > 10;
for (const name of ["yunxi", "tidal", "copper", "zhechao"]) {
  const project = join(out, name + "-工程"),
    exports = join(out, name + "-导出");
  const created = run(
    "create",
    "--input",
    join(skill, "assets/examples", name + ".json"),
    "--project",
    project,
  );
  run("export", "--project", project, "--out", exports, "--style", "all");
  const world = JSON.parse(await readFile(join(project, "world.json"), "utf8"));
  const scale = Math.min(3, 4096 / Math.max(world.map.width, world.map.height));
  const pngSize = [
    Math.round(world.map.width * scale),
    Math.round(world.map.height * scale),
  ];
  const hashes = [];
  for (const file of ["简笔.png", "绘本.png", "连续绘画.png"]) {
    const b = await readFile(join(exports, file));
    assert.equal(b.readUInt32BE(16), pngSize[0]);
    assert.equal(b.readUInt32BE(20), pngSize[1]);
    hashes.push(digest(b));
  }
  assert.equal(new Set(hashes).size, 3);
  receipt.worlds.push({
    name,
    hash: created.hash,
    styles: 3,
    pngSize,
  });
}
receipt.checks.coldStandaloneExport = true;
receipt.checks.stylesDiffer = true;
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1000 },
    }),
    network = [],
    errors = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(pathToFileURL(join(out, "yunxi-导出/世界地图.html")).href);
  await page.waitForFunction(
    () => document.documentElement.dataset.ready === "true",
    undefined,
    { timeout: 60000 },
  );
  for (const style of ["sketch", "illustrated", "painted"]) {
    await page.getByLabel("地图画风").selectOption(style);
    await page.screenshot({ path: join(out, style + "-离线界面.png") });
  }
  assert.equal(await page.locator("[data-layer]").count(), 18);
  await page.getByText("图层筛选", { exact: true }).click();
  const before = await page.locator("canvas").evaluate((c) => c.toDataURL());
  await page.locator('[data-layer="forests"]').uncheck();
  assert.notEqual(
    await page.locator("canvas").evaluate((c) => c.toDataURL()),
    before,
  );
  await page.locator('[data-layer="forests"]').check();
  await page.getByLabel("文字大小").fill("1.5");
  await page.getByLabel("文字大小").dispatchEvent("input");
  assert.notEqual(
    await page.locator("canvas").evaluate((c) => c.toDataURL()),
    before,
  );
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "导出当前 PNG" }).click(),
  ]);
  assert.ok(png.suggestedFilename().endsWith(".png"));
  const [world] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "导出世界工程" }).click(),
  ]);
  assert.equal(world.suggestedFilename(), "world.json");
  assert.equal(
    await page.evaluate(() =>
      document.fonts.check('16px "Songti SC"', "青岚城"),
    ),
    true,
  );
  assert.deepEqual(network, []);
  assert.deepEqual(errors, []);
  receipt.checks.offlineNoNetwork = true;
  receipt.checks.layerFiltering = true;
  receipt.checks.textSize = true;
  receipt.checks.browserDownloads = true;
  receipt.checks.bundledChineseFont = true;
  await page.close();
} finally {
  await browser.close();
}
const project = join(out, "yunxi-工程"),
  ref = join(out, "参考图"),
  candidate = join(out, "增强候选");
run("reference", "--project", project, "--style", "painted", "--out", ref);
run(
  "enhance",
  "--project",
  project,
  "--reference",
  join(ref, "reference.json"),
  "--image",
  join(ref, "reference.png"),
  "--out",
  candidate,
  "--model",
  "synthetic-reference-roundtrip",
);
await assert.rejects(access(join(project, "art/painted-watercolor.json")));
run(
  "adopt-paint",
  "--project",
  project,
  "--input",
  join(candidate, "增强底图.json"),
  "--accept",
);
const accepted = await readFile(join(project, "art/painted-watercolor.json"));
assert.throws(
  () =>
    run(
      "enhance",
      "--project",
      project,
      "--reference",
      join(ref, "reference.json"),
      "--image",
      join(out, "yunxi-导出/连续绘画.png"),
      "--out",
      join(out, "错误画幅候选"),
    ),
  (error) => String(error.stderr).includes("图片服务返回了不同画幅"),
);
assert.deepEqual(
  await readFile(join(project, "art/painted-watercolor.json")),
  accepted,
);
receipt.checks.badImageRetainsAcceptedArt = true;
const get = async () =>
  JSON.parse(await readFile(join(project, "world.json"), "utf8"));
let data = await get(),
  base = run("validate", "--input", join(project, "world.json")).hash;
const unchanged = JSON.stringify(data.map.features);
data.revision++;
data.sections[0].content += " 作者确认这只是地方传说。";
const changed = join(out, "修改候选.json");
await writeFile(changed, JSON.stringify(data));
run(
  "revise",
  "--input",
  changed,
  "--project",
  project,
  "--base-hash",
  base,
  "--accept",
);
assert.equal(JSON.stringify((await get()).map.features), unchanged);
const applied = run(
  "export",
  "--project",
  project,
  "--out",
  join(out, "已采纳增强导出"),
  "--style",
  "painted",
);
assert.deepEqual(applied.stalePaintStyles, []);
assert.deepEqual(
  JSON.parse(await readFile(join(out, "已采纳增强导出/导出回执.json"), "utf8"))
    .paintedStyles,
  ["painted"],
);
base = run("validate", "--input", join(project, "world.json")).hash;
data = await get();
data.revision++;
data.map.seed = "changed-seed";
await writeFile(changed, JSON.stringify(data));
run(
  "revise",
  "--input",
  changed,
  "--project",
  project,
  "--base-hash",
  base,
  "--accept",
);
const stale = run(
  "export",
  "--project",
  project,
  "--out",
  join(out, "地形变更后导出"),
  "--style",
  "painted",
);
assert.deepEqual(stale.stalePaintStyles, ["painted"]);
assert.deepEqual(
  await readFile(join(project, "art/painted-watercolor.json")),
  accepted,
);
receipt.checks.referenceCandidateAdoption = true;
receipt.checks.nonTerrainEditKeepsArt = true;
receipt.checks.terrainEditSuspendsArt = true;
receipt.checks.partialEditPreservesOtherFeatures = true;
run(
  "create",
  "--input",
  join(out, "yunxi-导出/world.json"),
  "--project",
  join(out, "往返恢复工程"),
);
assert.equal(
  run("validate", "--input", join(out, "往返恢复工程/world.json")).hash,
  receipt.worlds[0].hash,
);
receipt.checks.exportRoundtrip = true;
await writeFile(join(out, "验收回执.json"), JSON.stringify(receipt, null, 2));
console.log(
  JSON.stringify(
    {
      passed: true,
      worlds: receipt.worlds.length,
      checks: receipt.checks,
      receipt: join(out, "验收回执.json"),
    },
    null,
    2,
  ),
);
