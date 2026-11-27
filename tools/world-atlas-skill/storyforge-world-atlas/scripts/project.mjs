import {
  mkdir,
  open,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import { randomUUID } from "node:crypto";
import { atlasTerrainHash, assertAtlasPaintPackageV2 } from "./core.mjs";
import { validateWorld, worldMarkdown } from "./model.mjs";
export async function readJson(file) {
  if ((await stat(file)).size > 18 * 1024 * 1024)
    throw Error("输入文件超过 18 MiB");
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    throw Error("输入不是有效 JSON：" + file);
  }
}
export async function readProject(directory) {
  return validateWorld(await readJson(join(directory, "world.json")));
}
async function atomicFile(file, contents) {
  const temp = file + ".tmp-" + randomUUID();
  try {
    await writeFile(temp, contents, { flag: "wx", mode: 0o600 });
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true });
  }
}
export async function createProject(world, directory) {
  const checked = validateWorld(world),
    target = resolve(directory);
  await mkdir(target, { recursive: false });
  // A newly created directory is ours; stage the authoritative document atomically.
  await atomicFile(
    join(target, "world.json"),
    JSON.stringify(checked.world, null, 2) + "\n",
  );
  await mkdir(join(target, "history"));
  await writeFile(join(target, "世界设定.md"), worldMarkdown(world), {
    flag: "wx",
  });
  return checked;
}
export async function reviseProject(input, directory, baseHash) {
  const target = resolve(directory),
    lock = await open(join(target, ".world-atlas.lock"), "wx").catch(() => {
      throw Error("工程正被另一操作修改；保留原文件，请先核对运行状态");
    });
  try {
    const current = await readProject(target);
    if (baseHash !== current.hash)
      throw Error("原版本已变化；拒绝覆盖，请重新读取 world.json 与 hash");
    const next = validateWorld(input);
    if (
      next.world.worldId !== current.world.worldId ||
      next.world.revision !== current.world.revision + 1
    )
      throw Error("修改必须保留 worldId，并只递增一个 revision");
    await mkdir(join(target, "history"), { recursive: true });
    // Same-hash history is immutable and safe to re-read after an interrupted attempt.
    const prior = join(target, "history", current.hash + ".json");
    try {
      await writeFile(prior, JSON.stringify(current.world, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      if (
        JSON.stringify(await readJson(prior)) !== JSON.stringify(current.world)
      )
        throw Error("历史文件内容冲突；原世界保留");
    }
    await atomicFile(
      join(target, "world.json"),
      JSON.stringify(next.world, null, 2) + "\n",
    );
    // Markdown is a derived export, not another source of world truth.
    return next;
  } finally {
    await lock.close();
    await rm(join(target, ".world-atlas.lock"), { force: true });
  }
}

export async function adoptPaintProject(paint, directory) {
  assertAtlasPaintPackageV2(paint);
  const lock = await open(join(directory, ".world-atlas.lock"), "wx").catch(
    () => {
      throw Error("工程正在修改，原图保留");
    },
  );
  try {
    const current = await readProject(directory);
    if (
      (await atlasTerrainHash(current.geometry, current.world.map.seed)) !==
      paint.geometryHash
    )
      throw Error("保存前地形已变化，原图保留");
    await mkdir(join(directory, "art"), { recursive: true });
    await atomicFile(
      join(directory, "art", paint.style + "-" + paint.symbols + ".json"),
      JSON.stringify(paint),
    );
  } finally {
    await lock.close();
    await rm(join(directory, ".world-atlas.lock"), { force: true });
  }
}
