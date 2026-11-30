/* global process, console */
import { build } from "esbuild";
import {
  cp,
  mkdir,
  readFile,
  writeFile,
  readdir,
  access,
} from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

export const toolRoot = dirname(fileURLToPath(import.meta.url));
export async function buildSkill(output) {
  await access(
    join(toolRoot, "storyforge-world-atlas/assets/atlas-serif.woff2"),
  );
  const target = resolve(output, "storyforge-world-atlas");
  await mkdir(dirname(target), { recursive: true });
  await cp(join(toolRoot, "storyforge-world-atlas"), target, {
    recursive: true,
    force: false,
    errorOnExist: true,
  });
  await mkdir(join(target, "assets"), { recursive: true });
  const urlAssets = {
    name: "asset-url",
    setup(builder) {
      builder.onResolve({ filter: /\?url$/ }, (args) => ({
        path: resolve(args.resolveDir, args.path.slice(0, -4)),
      }));
    },
  };
  const common = {
    bundle: true,
    target: "es2022",
    logLevel: "warning",
    plugins: [urlAssets],
    loader: { ".webp": "dataurl", ".png": "dataurl", ".woff2": "dataurl" },
    metafile: true,
  };
  const core = await build({
    ...common,
    entryPoints: [join(toolRoot, "src/core.ts")],
    format: "esm",
    platform: "browser",
    outfile: join(target, "scripts/core.mjs"),
  });
  const viewer = await build({
    ...common,
    entryPoints: [join(toolRoot, "src/viewer.ts")],
    format: "iife",
    platform: "browser",
    minify: true,
    outfile: join(target, "assets/viewer.js"),
  });
  for (const file of [
    ...Object.keys(core.metafile.inputs),
    ...Object.keys(viewer.metafile.inputs),
  ]) {
    if (
      /src\/(?:stores|lib\/(?:db|agent\/formal-ai-entry|registry\/assemble-context))(?:\/|\.)/.test(
        file,
      )
    )
      throw Error("Package imported application state: " + file);
  }
  const { FIELD_METHODS, ATLAS_STYLE_PAINT_PROMPTS } = await import(
    pathToFileURL(join(target, "scripts/core.mjs")).href
  );
  await writeFile(
    join(target, "references/worldview-methods.json"),
    JSON.stringify(FIELD_METHODS, null, 2),
  );
  await writeFile(
    join(target, "references/image-prompts.json"),
    JSON.stringify(ATLAS_STYLE_PAINT_PROMPTS, null, 2),
  );
  await cp(resolve(toolRoot, "../../LICENSE"), join(target, "LICENSE"));
  const rows = [];
  async function visit(dir, prefix = "") {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort(
      (a, b) => a.name.localeCompare(b.name),
    )) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) await visit(join(dir, entry.name), name + "/");
      else
        rows.push({
          path: name,
          sha256: createHash("sha256")
            .update(await readFile(join(dir, entry.name)))
            .digest("hex"),
        });
    }
  }
  await visit(target);
  await writeFile(
    join(target, "package-manifest.json"),
    JSON.stringify(
      { format: "storyforge.skill-package", version: "0.2.0", files: rows },
      null,
      2,
    ),
  );
  return target;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (!process.argv[2])
    throw Error(
      "Usage: node tools/world-atlas-skill/build.mjs <new-output-directory>",
    );
  console.log(await buildSkill(process.argv[2]));
}
