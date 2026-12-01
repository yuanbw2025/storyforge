import {
  drawTerrain,
  drawLabels,
} from "../../../src/lib/world-map/atlas/paint";
import { drawEnhancedAtlas } from "../../../src/lib/world-map/atlas/enhance";
import { loadAtlasSymbols } from "../../../src/lib/world-map/atlas/symbols";
import {
  DEFAULT_ATLAS_LAYERS,
  ATLAS_LAYER_LABELS,
} from "../../../src/lib/world-map/atlas/layers";
import {
  atlasPaintFrame,
  frameAtlasPaintReference,
  cropAtlasPaintFrame,
} from "../../../src/lib/world-map/atlas/paint-frame";
import { decodeRasterImageV1 } from "../../../src/lib/media/raster-image";

declare const window: Window & { ATLAS_JOB?: any };
const png = (canvas: HTMLCanvasElement) => canvas.toDataURL("image/png");
async function image(data: string) {
  const i = new Image();
  i.src = data;
  await i.decode();
  return i;
}
function rawGeometry(world: any) {
  return {
    version: 1 as const,
    width: world.map.width,
    height: world.map.height,
    cellCoast: world.map.cellCoast,
    features: world.map.features.map(({ id: _id, ...f }: any) => f),
  };
}
async function main() {
  const job =
    window.ATLAS_JOB || (await (await fetch("__ATLAS_JOB_PATH__")).json());
  const face = new FontFace("Songti SC", `url(${job.font})`);
  await face.load();
  document.fonts.add(face);
  await document.fonts.ready;
  const geometry = rawGeometry(job.world),
    sheet = await loadAtlasSymbols(job.symbols || "watercolor");
  const enhanced = new Map<string, HTMLImageElement>();
  for (const art of job.paints || [])
    enhanced.set(art.style, await image(art.image));
  let useEnhancement = true;
  const styles = job.styles || ["painted"],
    names: any = { sketch: "简笔", illustrated: "绘本", painted: "连续绘画" };
  const layers = { ...DEFAULT_ATLAS_LAYERS, ...job.layers };
  const results: any = { images: {} };
  if (job.operation === "normalize") {
    const bytes = Uint8Array.from(atob(job.image.split(",")[1]), (c) =>
      c.charCodeAt(0),
    );
    const result = await cropAtlasPaintFrame(bytes.buffer, job.frame);
    const info = await decodeRasterImageV1(result);
    if (info.width < 512 || info.height < 256)
      throw Error("返回图片分辨率不足，原图保留");
    const data = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.readAsDataURL(new Blob([result], { type: info.mimeType }));
    });
    return { image: data, width: info.width, height: info.height };
  }
  if (job.operation === "reference") {
    const terrain = drawTerrain(
      geometry,
      job.world.map.seed,
      sheet,
      {
        ...DEFAULT_ATLAS_LAYERS,
        rivers: false,
        roads: false,
        regionAreas: false,
        borders: false,
        provinces: false,
        walls: false,
        rifts: false,
        passages: false,
      },
      undefined,
      styles[0],
      false,
    );
    const frame = atlasPaintFrame(geometry.width, geometry.height);
    const b = await new Promise<Blob>((resolve, reject) =>
      terrain.toBlob((x) => (x ? resolve(x) : reject(Error("参考图导出失败")))),
    );
    const framed = await frameAtlasPaintReference(b, frame);
    const data = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.readAsDataURL(framed);
    });
    return { reference: data, frame };
  }
  function render(style: any, chosenLayers = layers) {
    const active = useEnhancement && enhanced.has(style);
    if(active && job.paints?.find((art: any)=>art.style===style)?.rendering==='complete-v3') chosenLayers={...chosenLayers,terrain:true,mountains:true,forests:true};
    const terrain = active
      ? drawEnhancedAtlas(
          geometry,
          job.world.map.seed,
          enhanced.get(style)!,
          style,
          chosenLayers,
          sheet,
          job.paints?.find((art: any) => art.style === style)?.rendering,
        )
      : drawTerrain(
          geometry,
          job.world.map.seed,
          sheet,
          chosenLayers,
          undefined,
          style,
        );
    const out = document.createElement("canvas");
    out.width = terrain.width;
    out.height = terrain.height;
    const c = out.getContext("2d")!;
    c.drawImage(terrain, 0, 0);
    c.scale(out.width / geometry.width, out.height / geometry.height);
    drawLabels(c, geometry, 1, style !== "sketch", {
      layers: chosenLayers,
      sheet,
      kmPerPixel: job.world.map.kmPerPixel,
      fullDetail: true,
      screenScale: out.width / geometry.width,
      textScale: job.textScale || 1,
      style: style === "sketch" ? "sketch" : "illustrated",
    });
    return out;
  }
  for (const style of styles) {
    const canvas = render(style);
    results.images[style] = {
      data: png(canvas),
      width: canvas.width,
      height: canvas.height,
    };
  }
  if (!window.ATLAS_JOB) return results;
  const root = document.getElementById("app")!;
  root.replaceChildren();
  const header = document.createElement("header"),
    h = document.createElement("h1");
  h.textContent = job.world.name;
  header.append(h);
  const description = document.createElement("p");
  description.textContent =
    "世界设定与地图 · 数据修订 " +
    job.world.revision +
    " · 拖动平移，滚轮缩放，双击恢复全图";
  header.append(description);
  const controls = document.createElement("div");
  controls.className = "controls";
  const select = document.createElement("select");
  select.setAttribute("aria-label", "地图画风");
  for (const style of styles) {
    const o = document.createElement("option");
    o.value = style;
    o.textContent = names[style];
    select.append(o);
  }
  controls.append(select);
  if (enhanced.size) {
    const mode = document.createElement("select");
    mode.setAttribute("aria-label", "地图制作方式");
    for (const [value, label] of [
      ["ai", "优先使用此画风增强图"],
      ["native", "程序绘制"],
    ]) {
      const o = document.createElement("option");
      o.value = value;
      o.textContent = label;
      mode.append(o);
    }
    mode.onchange = () => {
      useEnhancement = mode.value === "ai";
      update();
    };
    controls.append(mode);
  }
  const status = document.createElement("strong");
  status.setAttribute("role", "status");
  controls.append(status);
  const save = document.createElement("button");
  save.textContent = "导出当前 PNG";
  controls.append(save);
  const data = document.createElement("button");
  data.textContent = "导出世界工程";
  controls.append(data);
  const size = document.createElement("input");
  size.type = "range";
  size.min = "0.7";
  size.max = "1.8";
  size.step = "0.1";
  size.value = String(job.textScale || 1);
  size.setAttribute("aria-label", "文字大小");
  controls.append(document.createTextNode("文字大小 "), size);
  const details = document.createElement("details"),
    summary = document.createElement("summary");
  summary.textContent = "图层筛选";
  details.append(summary);
  for (const [key, label] of Object.entries(ATLAS_LAYER_LABELS)) {
    const l = document.createElement("label"),
      box = document.createElement("input");
    box.type = "checkbox";
    box.checked = layers[key];
    box.dataset.layer = key;
    box.onchange = () => {
      layers[key] = box.checked;
      update();
    };
    l.append(box, document.createTextNode(label));
    details.append(l);
  }
  const stage = document.createElement("div");
  stage.className = "stage";
  const visible = document.createElement("canvas");
  stage.append(visible);
  let current: HTMLCanvasElement,
    zoom = 1,
    x = 0,
    y = 0,
    drag: any;
  const redraw = () => {
    if (!current) return;
    const c = visible.getContext("2d")!;
    visible.width = Math.round(stage.clientWidth * devicePixelRatio);
    visible.height = Math.round(stage.clientHeight * devicePixelRatio);
    c.fillStyle = "#183537";
    c.fillRect(0, 0, visible.width, visible.height);
    const k =
      Math.min(visible.width / current.width, visible.height / current.height) *
      zoom;
    c.drawImage(
      current,
      (visible.width - current.width * k) / 2 + x * devicePixelRatio,
      (visible.height - current.height * k) / 2 + y * devicePixelRatio,
      current.width * k,
      current.height * k,
    );
  };
  function update() {
    job.textScale = Number(size.value);
    current = render(select.value);
    const active = useEnhancement && enhanced.has(select.value);
    const complete = active && job.paints?.find((art: any) => art.style === select.value)?.rendering === 'complete-v3';
    status.textContent = active ? complete ? '当前显示：AI 完整绘画（山林合在图内）' : '当前显示：AI 分层地貌合成' : '当前显示：程序绘制';
    for (const box of details.querySelectorAll<HTMLInputElement>('input[data-layer]')) {
      const baked = complete && ['terrain','mountains','forests'].includes(box.dataset.layer!);
      box.disabled = baked; box.checked = baked || layers[box.dataset.layer!];
      box.title = baked ? '切换为程序绘制后可单独筛选此图层' : '';
    }
    redraw();
  }
  select.onchange = update;
  size.oninput = update;
  stage.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.5, Math.min(10, zoom * Math.exp(-e.deltaY * 0.001)));
    redraw();
  };
  stage.onpointerdown = (e) => {
    drag = [e.clientX - x, e.clientY - y];
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (drag) {
      x = e.clientX - drag[0];
      y = e.clientY - drag[1];
      redraw();
    }
  };
  stage.onpointerup = () => {
    drag = undefined;
  };
  stage.ondblclick = () => {
    zoom = 1;
    x = y = 0;
    redraw();
  };
  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  save.onclick = () =>
    current.toBlob((blob) => {
      if (blob)
        download(blob, job.world.name + "-" + names[select.value] + ".png");
    });
  data.onclick = () =>
    download(
      new Blob([JSON.stringify(job.world, null, 2)], {
        type: "application/json",
      }),
      "world.json",
    );
  const text = document.createElement("details"),
    s = document.createElement("summary");
  s.textContent = "世界设定与待确认事项";
  text.append(s);
  for (const section of job.world.sections) {
    const title = document.createElement("h3");
    title.textContent = section.title + " · " + section.status;
    const body = document.createElement("p");
    body.textContent = section.content;
    text.append(title, body);
  }
  for (const a of job.world.assumptions) {
    const p = document.createElement("p");
    p.textContent = "待确认：" + a;
    text.append(p);
  }
  root.append(header, controls, details, stage, text);
  new ResizeObserver(redraw).observe(stage);
  update();
  document.documentElement.dataset.ready = "true";
  return results;
}
main()
  .then(async (result) => {
    if (!window.ATLAS_JOB)
      await fetch("__ATLAS_RESULT_PATH__", {
        method: "POST",
        body: JSON.stringify(result),
      });
  })
  .catch(async (error) => {
    if (window.ATLAS_JOB) {
      document.getElementById("app")!.textContent =
        "地图加载失败：" + error.message;
      document.documentElement.dataset.error = "true";
    } else
      await fetch("__ATLAS_RESULT_PATH__", {
        method: "POST",
        body: JSON.stringify({ error: error.message }),
      });
  });
