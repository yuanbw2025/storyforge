/* global Buffer, structuredClone */
import { createHash } from "node:crypto";
import { parseAtlasReference, inspectCityPlacement } from "./core.mjs";
export const STYLES = ["sketch", "illustrated", "painted"];
export const STYLE_NAMES = {
  sketch: "简笔",
  illustrated: "绘本",
  painted: "连续绘画",
};
const record = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
function exact(x, allowed, label) {
  if (!record(x) || Object.keys(x).some((k) => !allowed.includes(k)))
    throw Error(label + "包含无效字段");
}
function text(x, max, label, required = true) {
  if (
    typeof x !== "string" ||
    x.length > max ||
    (required && !x.trim()) ||
    x.includes(String.fromCharCode(0))
  )
    throw Error(label + "格式或长度无效");
}
function id(x) {
  return typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(x);
}
function array(x, max, label) {
  if (!Array.isArray(x) || x.length > max) throw Error(label + "数量无效");
}
export function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (record(value))
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(value[k]))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
export const hash = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
export function geometryOf(world) {
  return parseAtlasReference({
    version: 1,
    width: world.map.width,
    height: world.map.height,
    ...(world.map.cellCoast ? { cellCoast: true } : {}),
    features: world.map.features.map((f) => ({
      kind: f.kind,
      name: f.name,
      points: f.points,
      rank: f.rank,
    })),
  });
}
function center(f) {
  return f.points.reduce(
    (p, n) => [p[0] + n[0] / f.points.length, p[1] + n[1] / f.points.length],
    [0, 0],
  );
}
function distance(p, line) {
  let best = Infinity;
  const pairs =
    line.length === 1
      ? [[line[0], line[0]]]
      : line.slice(1).map((p, i) => [line[i], p]);
  for (const [a, b] of pairs) {
    const d = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    const t = d
      ? Math.max(
          0,
          Math.min(
            1,
            ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / d,
          ),
        )
      : 0;
    best = Math.min(
      best,
      Math.hypot(
        p[0] - a[0] - t * (b[0] - a[0]),
        p[1] - a[1] - t * (b[1] - a[1]),
      ),
    );
  }
  return best;
}
export function validateWorld(input) {
  exact(
    input,
    [
      "format",
      "version",
      "worldId",
      "revision",
      "name",
      "brief",
      "sections",
      "sources",
      "map",
      "constraints",
      "assumptions",
    ],
    "世界工程",
  );
  if (
    input.format !== "storyforge.world-atlas" ||
    input.version !== 1 ||
    !id(input.worldId) ||
    !Number.isSafeInteger(input.revision) ||
    input.revision < 1
  )
    throw Error("世界工程版本或身份无效");
  text(input.name, 120, "世界名称");
  text(input.brief, 6000, "创作要求");
  array(input.sections, 64, "世界设定");
  array(input.sources, 100, "来源");
  array(input.constraints, 1000, "空间约束");
  array(input.assumptions, 100, "待确认事项");
  const sources = new Set();
  for (const s of input.sources) {
    exact(s, ["id", "label", "text"], "来源");
    if (!id(s.id) || sources.has(s.id)) throw Error("来源 ID 无效或重复");
    sources.add(s.id);
    text(s.label, 200, "来源名称");
    text(s.text, 100000, "来源正文");
  }
  const refs = (row) => {
    array(row.sourceIds, 100, "来源引用");
    for (const key of row.sourceIds)
      if (!sources.has(key)) throw Error("引用了不存在的来源：" + key);
  };
  const keys = new Set();
  for (const s of input.sections) {
    exact(s, ["key", "title", "content", "status", "sourceIds"], "设定");
    if (!id(s.key) || keys.has(s.key)) throw Error("设定 key 无效或重复");
    keys.add(s.key);
    text(s.title, 120, "设定标题");
    text(s.content, 20000, "设定正文", false);
    if (!["confirmed", "proposal", "unknown"].includes(s.status))
      throw Error("设定状态无效");
    refs(s);
  }
  for (const a of input.assumptions) text(a, 3000, "待确认事项");
  exact(
    input.map,
    ["width", "height", "seed", "features", "cellCoast", "kmPerPixel"],
    "地图",
  );
  text(input.map.seed, 200, "固定种子");
  array(input.map.features, 3000, "地图要素");
  if (input.map.cellCoast !== undefined && input.map.cellCoast !== true)
    throw Error("cellCoast 无效");
  if (
    input.map.kmPerPixel !== undefined &&
    (!Number.isFinite(input.map.kmPerPixel) ||
      input.map.kmPerPixel <= 0 ||
      input.map.kmPerPixel > 1000000)
  )
    throw Error("比例尺无效");
  const features = new Map();
  for (const f of input.map.features) {
    exact(f, ["id", "kind", "name", "points", "rank"], "地图要素");
    if (!id(f.id) || features.has(f.id)) throw Error("地图要素 ID 无效或重复");
    features.set(f.id, f);
  }
  const geometry = geometryOf(input);
  if (!geometry.features.some((f) => ["land", "realm"].includes(f.kind)))
    throw Error("地图需要至少一个陆地或空间分区");
  for (const f of geometry.features)
    for (const [x, y] of f.points)
      if (x < 0 || x > geometry.width || y < 0 || y > geometry.height)
        throw Error("地图要素超出画幅：" + f.name);
  const off = inspectCityPlacement(geometry);
  if (off.length) throw Error("城镇或关隘不在可用陆地内：" + off.join("、"));
  const warnings = [];
  const constraintIds = new Set();
  for (const c of input.constraints) {
    exact(
      c,
      ["id", "kind", "from", "to", "via", "maxDistance", "status", "sourceIds"],
      "空间约束",
    );
    if (!id(c.id) || constraintIds.has(c.id))
      throw Error("空间约束 ID 无效或重复");
    constraintIds.add(c.id);
    if (
      ![
        "north-of",
        "south-of",
        "east-of",
        "west-of",
        "connected",
        "near",
      ].includes(c.kind) ||
      !["confirmed", "proposal"].includes(c.status)
    )
      throw Error("空间约束类型或状态无效");
    const from = features.get(c.from),
      to = features.get(c.to);
    if (!from || !to || from === to) throw Error("空间约束端点不存在或相同");
    refs(c);
    const a = center(from),
      b = center(to);
    let valid = false;
    if (c.kind === "north-of") valid = a[1] < b[1];
    if (c.kind === "south-of") valid = a[1] > b[1];
    if (c.kind === "east-of") valid = a[0] > b[0];
    if (c.kind === "west-of") valid = a[0] < b[0];
    if (c.kind === "near") {
      if (
        !Number.isFinite(c.maxDistance) ||
        c.maxDistance <= 0 ||
        c.maxDistance > 8192
      )
        throw Error("邻近距离无效");
      valid = distance(a, to.points) <= c.maxDistance;
    }
    if (c.kind === "connected") {
      const via = features.get(c.via);
      if (!via || !["road", "seaRoute", "passage", "river"].includes(via.kind))
        throw Error("连接路径不存在");
      valid = distance(a, via.points) <= 12 && distance(b, via.points) <= 12;
    }
    if (!valid) {
      const message = "空间约束未满足：" + c.id;
      if (c.status === "confirmed") throw Error(message);
      warnings.push(message);
    }
  }
  if (Buffer.byteLength(JSON.stringify(input)) > 12 * 1024 * 1024)
    throw Error("世界工程超过 12 MiB，请分区或拆分来源");
  return {
    world: structuredClone(input),
    geometry,
    hash: hash(input),
    warnings,
  };
}
export function worldMarkdown(world) {
  return (
    "# " +
    world.name +
    "\n\n" +
    world.brief +
    "\n\n" +
    world.sections
      .map(
        (s) =>
          "## " +
          s.title +
          "\n\n状态：" +
          s.status +
          "；来源：" +
          (s.sourceIds.join("、") || "创作提议") +
          "\n\n" +
          s.content,
      )
      .join("\n\n") +
    "\n\n## 待确认事项\n\n" +
    world.assumptions.map((x) => "- " + x).join("\n") +
    "\n"
  );
}
