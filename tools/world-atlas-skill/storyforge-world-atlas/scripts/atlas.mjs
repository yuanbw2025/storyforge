#!/usr/bin/env node
/* global process, console, Buffer */
import { readFile, writeFile, mkdir, access, copyFile } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import {
  STYLES,
  STYLE_NAMES,
  validateWorld,
  hash,
  worldMarkdown,
} from "./model.mjs";
import {
  readJson,
  readProject,
  createProject,
  reviseProject,
  adoptPaintProject,
} from "./project.mjs";
import { findBrowser, runBrowser } from "./browser.mjs";
import {
  atlasTerrainHash,
  atlasPaintFrame,
  assertAtlasPaintPackageV2,
  ATLAS_PAINT_REVISION,
  ATLAS_STYLE_PAINT_PROMPTS,
} from "./core.mjs";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
function args(values) {
  const [command = "help", ...rest] = values,
    flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (!/^--[a-z-]+$/.test(rest[i]) || rest[i].slice(2) in flags)
      throw Error("无效或重复参数");
    const name = rest[i].slice(2);
    if (name === "accept") flags[name] = true;
    else {
      if (rest[i + 1] === undefined || rest[i + 1].startsWith("--"))
        throw Error("参数缺少值：" + name);
      flags[name] = rest[++i];
    }
  }
  return { command, flags };
}
const required = (f, k) => {
  if (!f[k] || typeof f[k] !== "string") throw Error("需要 --" + k);
  return f[k];
};
const styled = (f) => {
  const s = f.style || "all";
  if (s !== "all" && !STYLES.includes(s))
    throw Error("style 应为 sketch / illustrated / painted / all");
  return s === "all" ? STYLES : [s];
};
async function page(job, offline = false) {
  const js = await readFile(join(root, "assets/viewer.js"), "utf8"),
    font = await readFile(join(root, "assets/atlas-serif.woff2"));
  job.font = "data:font/woff2;base64," + font.toString("base64");
  const escaped = JSON.stringify(job)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const html =
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    (offline
      ? "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'\">"
      : "") +
    '<title>StoryForge 世界设定与地图</title><style>*{box-sizing:border-box}body{margin:0;background:#10292c;color:#eee4cc;font:15px/1.7 system-ui,sans-serif}#app{max-width:1900px;margin:auto;padding:20px}h1{font-family:"Songti SC",serif;margin:0;font-size:28px}p{white-space:pre-wrap;color:#c6d2c5}.controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:12px 0}button,select{font:inherit;background:#294647;color:#f3e5c1;border:1px solid #718477;border-radius:5px;padding:6px 12px}details{border-top:1px solid #526d63;padding:10px 0}summary{cursor:pointer}label{display:inline-block;margin-right:15px}input{accent-color:#d8bf84}.stage{height:70vh;min-height:360px;position:relative;overflow:hidden;touch-action:none;border:1px solid #6e8072;background:#193638}.stage canvas{display:block;width:100%;height:100%}@media(max-width:600px){#app{padding:12px}.stage{height:60vh}h1{font-size:23px}}</style><div id="app">正在加载本地地图…</div>' +
    (offline ? "<script>window.ATLAS_JOB=" + escaped + "</script>" : "") +
    "<script>" +
    js.replace(/<\/script/gi, "<\\/script") +
    "</script></html>";
  return { html, job };
}
async function render(job) {
  const p = await page(job);
  return runBrowser(p.html, p.job);
}
async function freshOutput(directory) {
  const out = resolve(directory);
  await mkdir(dirname(out), { recursive: true });
  await mkdir(out, { recursive: false });
  return out;
}
function decode(data) {
  if (
    !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(data) ||
    data.length > 128 * 1024 * 1024
  )
    throw Error("渲染图片格式无效");
  return Buffer.from(data.slice(data.indexOf(",") + 1), "base64");
}
async function paintsFor(project, checked, symbols) {
  const paints = [];
  const stale = [];
  const terrainHash = await atlasTerrainHash(
    checked.geometry,
    checked.world.map.seed,
  );
  for (const style of STYLES) {
    const file = join(project, "art", style + "-" + symbols + ".json");
    try {
      await access(file);
    } catch {
      continue;
    }
    const p = await readJson(file);
    assertAtlasPaintPackageV2(p);
    if (p.geometryHash !== terrainHash) {
      stale.push(style);
      continue;
    }
    paints.push(p);
  }
  return { paints, stale };
}
async function exportFiles(checked, out, options = {}) {
  const styles = options.styles || STYLES,
    symbols = options.symbols || "watercolor",
    job = {
      operation: "export",
      world: checked.world,
      styles,
      symbols,
      paints: options.paints || [],
      textScale: options.textScale || 1,
      layers: options.layers || {},
    };
  const response = await render(job);
  for (const style of styles) {
    const image = response.images?.[style];
    if (!image) throw Error("缺少画风导出：" + style);
    await writeFile(
      join(out, STYLE_NAMES[style] + ".png"),
      decode(image.data),
      { flag: "wx" },
    );
  }
  await writeFile(
    join(out, "world.json"),
    JSON.stringify(checked.world, null, 2),
    { flag: "wx" },
  );
  await writeFile(
    join(out, "地图数据.json"),
    JSON.stringify(checked.geometry, null, 2),
    { flag: "wx" },
  );
  await writeFile(join(out, "世界设定.md"), worldMarkdown(checked.world), {
    flag: "wx",
  });
  await writeFile(join(out, "世界地图.html"), (await page(job, true)).html, {
    flag: "wx",
  });
  await copyFile(join(root, "LICENSE"), join(out, "LICENSE"));
  await copyFile(
    join(root, "assets/FONT-LICENSE.txt"),
    join(out, "FONT-LICENSE.txt"),
  );
  await writeFile(
    join(out, "导出回执.json"),
    JSON.stringify(
      {
        format: "storyforge.world-atlas-export",
        version: 1,
        worldHash: checked.hash,
        worldId: checked.world.worldId,
        revision: checked.world.revision,
        styles,
        symbols,
        warnings: checked.warnings,
        paintedStyles: job.paints.map((x) => x.style),
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    { flag: "wx" },
  );
}
async function main() {
  const { command, flags: f } = args(process.argv.slice(2));
  if (command === "help") {
    console.log(
      "StoryForge 世界设定与地图 Skill v0.2\n命令：doctor | validate --input world.json | create --input candidate.json --project 新目录 | revise --input candidate.json --project 目录 --base-hash HASH --accept | export --project 目录 --out 新目录 [--style all|sketch|illustrated|painted] [--symbols watercolor|ink] [--text-scale 1] [--layers layers.json] [--mode auto|native] | reference --project 目录 --style painted --out 新目录 | enhance --project 目录 --reference reference.json --image result.png --out 新目录 | adopt-paint --project 目录 --input 增强底图.json --accept",
    );
    return;
  }
  if (command === "doctor") {
    const manifest = await readJson(join(root, "package-manifest.json"));
    const errors = [];
    for (const row of manifest.files) {
      const bytes = await readFile(join(root, row.path));
      if (createHash("sha256").update(bytes).digest("hex") !== row.sha256)
        errors.push(row.path);
    }
    if (errors.length) throw Error("安装包文件校验失败：" + errors.join(", "));
    await access(join(root, "assets/atlas-serif.woff2"));
    if (Number(process.versions.node.split(".")[0]) < 22)
      throw Error("需要 Node 22 或更新版本");
    console.log(
      JSON.stringify(
        {
          version: "0.2.0",
          node: process.version,
          browser: findBrowser() || null,
          filesVerified: manifest.files.length,
          imageApiRequired: false,
        },
        null,
        2,
      ),
    );
    if (!findBrowser()) process.exitCode = 1;
    return;
  }
  if (command === "validate") {
    const v = validateWorld(await readJson(required(f, "input")));
    console.log(
      JSON.stringify(
        {
          valid: true,
          hash: v.hash,
          worldId: v.world.worldId,
          revision: v.world.revision,
          features: v.geometry.features.length,
          warnings: v.warnings,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (command === "create") {
    const v = await createProject(
      await readJson(required(f, "input")),
      required(f, "project"),
    );
    console.log(
      JSON.stringify({
        created: true,
        hash: v.hash,
        revision: v.world.revision,
      }),
    );
    return;
  }
  const project = resolve(required(f, "project")),
    checked = await readProject(project);
  if (command === "revise") {
    if (!f.accept) throw Error("修改先展示差异，由作者确认后使用 --accept");
    const v = await reviseProject(
      await readJson(required(f, "input")),
      project,
      required(f, "base-hash"),
    );
    console.log(
      JSON.stringify({
        revised: true,
        hash: v.hash,
        revision: v.world.revision,
      }),
    );
    return;
  }
  if (!["export", "reference", "enhance", "adopt-paint"].includes(command))
    throw Error("未知命令：" + command);
  const symbols = f.symbols || "watercolor";
  if (!["watercolor", "ink"].includes(symbols))
    throw Error("symbols 应为 watercolor 或 ink");
  const terrainHash = await atlasTerrainHash(
    checked.geometry,
    checked.world.map.seed,
  );
  if (command === "adopt-paint") {
    if (!f.accept) throw Error("先查看增强候选，作者确认后使用 --accept");
    const paint = await readJson(required(f, "input"));
    assertAtlasPaintPackageV2(paint);
    if (paint.geometryHash !== terrainHash)
      throw Error("地形已变化，拒绝使用旧增强图");
    await render({
      operation: "normalize",
      world: checked.world,
      styles: [paint.style],
      symbols: paint.symbols,
      image: paint.image,
      frame: {
        width: checked.geometry.width,
        height: checked.geometry.height,
        x: 0,
        y: 0,
        contentWidth: 1,
        contentHeight: 1,
      },
    });
    await adoptPaintProject(paint, project);
    console.log(JSON.stringify({ adopted: true, style: paint.style }));
    return;
  }
  const out = await freshOutput(required(f, "out"));
  if (command === "export") {
    const textScale = Number(f["text-scale"] || 1);
    if (!Number.isFinite(textScale) || textScale < 0.7 || textScale > 1.8)
      throw Error("文字大小应在 0.7～1.8 之间");
    const layers = f.layers ? await readJson(f.layers) : {};
    const allowed = [
      "terrain",
      "coastlines",
      "rivers",
      "roads",
      "borders",
      "provinces",
      "stateLabels",
      "burgIcons",
      "burgLabels",
      "scaleBar",
      "vignette",
      "mountains",
      "forests",
      "fortresses",
      "walls",
      "passages",
      "rifts",
      "waterBodies",
    ];
    if (
      !layers ||
      Object.entries(layers).some(
        ([k, v]) => !allowed.includes(k) || typeof v !== "boolean",
      )
    )
      throw Error("图层配置无效");
    if (f.mode && !["auto", "native"].includes(f.mode))
      throw Error("mode 应为 auto 或 native");
    const saved =
      f.mode === "native"
        ? { paints: [], stale: [] }
        : await paintsFor(project, checked, symbols);
    await exportFiles(checked, out, {
      styles: styled(f),
      symbols,
      textScale,
      layers,
      paints: saved.paints,
    });
    console.log(
      JSON.stringify({
        exported: true,
        out,
        worldHash: checked.hash,
        stalePaintStyles: saved.stale,
      }),
    );
    return;
  }
  if (command === "reference") {
    if (
      checked.geometry.width / checked.geometry.height < 1 / 3 ||
      checked.geometry.width / checked.geometry.height > 6
    )
      throw Error("地图过于狭长，请先分区增强；程序地图不受影响");
    if (!STYLES.includes(f.style)) throw Error("参考图需要明确一种 --style");
    const result = await render({
      operation: "reference",
      world: checked.world,
      styles: [f.style],
      symbols,
    });
    await writeFile(join(out, "reference.png"), decode(result.reference));
    await writeFile(
      join(out, "reference.json"),
      JSON.stringify(
        {
          format: "storyforge.atlas-reference",
          version: 1,
          worldId: checked.world.worldId,
          geometryHash: terrainHash,
          style: f.style,
          symbols,
          frame: result.frame,
        },
        null,
        2,
      ),
    );
    await writeFile(
      join(out, "image-prompt.txt"),
      ATLAS_STYLE_PAINT_PROMPTS[f.style] +
        " Preserve the entire padded reference frame. Do not crop or zoom.",
    );
    console.log(
      JSON.stringify({ reference: true, out, ratio: result.frame.ratio }),
    );
    return;
  }
  if (command === "enhance") {
    const composition = f.composition || 'layered';
    if (!['layered','complete'].includes(composition)) throw Error('composition 仅支持 layered 或 complete');
    const reference = await readJson(required(f, "reference"));
    if (
      reference.format !== "storyforge.atlas-reference" ||
      reference.version !== 1 ||
      reference.worldId !== checked.world.worldId ||
      reference.geometryHash !== terrainHash ||
      !STYLES.includes(reference.style) ||
      !["watercolor", "ink"].includes(reference.symbols)
    )
      throw Error("参考图不属于当前世界地形");
    if (
      hash(reference.frame) !==
      hash(atlasPaintFrame(checked.geometry.width, checked.geometry.height))
    )
      throw Error("参考画幅元数据已改变");
    const buffer = await readFile(required(f, "image"));
    if (buffer.length > 24 * 1024 * 1024) throw Error("图片超过 24 MiB");
    const data = "data:image/png;base64," + buffer.toString("base64");
    const result = await render({
      operation: "normalize",
      world: checked.world,
      styles: [reference.style],
      symbols: reference.symbols,
      frame: reference.frame,
      image: data,
    });
    const art = {
      kind: "storyforge.atlas-paint",
      version: 2,
      geometryHash: terrainHash,
      style: reference.style,
      symbols: reference.symbols,
      image: result.image,
      rendering: composition === 'complete' ? 'complete-v3' : 'masked-v2',
      source: {
        provider: "host-image-tool",
        model: f.model || "作者导入图片",
        createdAt: Date.now(),
        promptRevision: ATLAS_PAINT_REVISION,
      },
    };
    assertAtlasPaintPackageV2(art);
    await writeFile(join(out, "增强底图.json"), JSON.stringify(art));
    await exportFiles(checked, out, {
      styles: [reference.style],
      symbols: reference.symbols,
      paints: [art],
    });
    console.log(JSON.stringify({ candidate: true, out, adopted: false }));
    return;
  }
}
main().catch((error) => {
  console.error("world-atlas: " + error.message);
  process.exitCode = 1;
});
