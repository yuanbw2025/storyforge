/* global document, Image, structuredClone */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

test("real canvas preserves paintings inside authored masks and removes hidden terrain", async () => {
  const temp = await mkdtemp(join(tmpdir(), "atlas-render-"));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const module = join(temp, "render.js");
    await build({
      stdin: {
        contents: `export {drawTerrain} from './src/lib/world-map/atlas/paint';export {drawEnhancedAtlas} from './src/lib/world-map/atlas/enhance';export {continuousTerrain} from './src/lib/world-map/atlas/continuous';export {DEFAULT_ATLAS_LAYERS} from './src/lib/world-map/atlas/layers'`,
        resolveDir: resolve("."),
      },
      bundle: true,
      format: "iife",
      globalName: "AtlasTest",
      outfile: module,
      loader: { ".webp": "dataurl", ".png": "dataurl" },
      plugins: [
        {
          name: "url",
          setup(b) {
            b.onResolve({ filter: /\?url$/ }, (a) => ({
              path: resolve(a.resolveDir, a.path.slice(0, -4)),
            }));
          },
        },
      ],
      logLevel: "silent",
    });
    const page = await browser.newPage();
    await page.addScriptTag({ path: module });
    const result = await page.evaluate(async () => {
      const api = globalThis.AtlasTest;
      const g = {
        version: 1,
        width: 800,
        height: 500,
        features: [
          {
            kind: "land",
            name: "",
            rank: 0,
            points: [
              [40, 40],
              [760, 40],
              [760, 460],
              [40, 460],
            ],
          },
          {
            kind: "ridge",
            name: "雪岭",
            rank: 1,
            points: [
              [200, 140],
              [570, 140],
            ],
          },
          {
            kind: "wood",
            name: "古林",
            rank: 1,
            points: [
              [200, 300],
              [360, 300],
              [360, 400],
              [200, 400],
            ],
          },
        ],
      };
      const source = document.createElement("canvas");
      source.width = 800;
      source.height = 500;
      const c = source.getContext("2d");
      c.fillStyle = "#d87443";
      c.fillRect(0, 0, 800, 500);
      const image = new Image();
      image.src = source.toDataURL();
      await image.decode();
      const pixel = (canvas, x, y) =>
        Array.from(
          canvas
            .getContext("2d")
            .getImageData(
              Math.round((x * canvas.width) / 800),
              Math.round((y * canvas.height) / 500),
              1,
              1,
            ).data,
        ).slice(0, 3);
      const rows = [];
      for (const style of ["sketch", "illustrated", "painted"]) {
        const native=api.drawTerrain(g,'stable',undefined,api.DEFAULT_ATLAS_LAYERS,undefined,style);
        const nativeHidden=api.drawTerrain(g,'stable',undefined,{...api.DEFAULT_ATLAS_LAYERS,forests:false},undefined,style);
        let nativeInteriorDifference=0;
        for(let y=330;y<370;y+=3)for(let x=260;x<300;x+=3){const a=pixel(native,x,y),b=pixel(nativeHidden,x,y);nativeInteriorDifference+=a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)}
        const shown = api.drawEnhancedAtlas(
          g,
          "stable",
          image,
          style,
          api.DEFAULT_ATLAS_LAYERS,
        );
        const hidden = api.drawEnhancedAtlas(g, "stable", image, style, {
          ...api.DEFAULT_ATLAS_LAYERS,
          mountains: false,
          forests: false,
        });
        rows.push({
          style,
          ridge: pixel(shown, 400, 140),
          wood: pixel(shown, 280, 350),
          hiddenRidge: pixel(hidden, 400, 140),
          hiddenWood: pixel(hidden, 280, 350),
          water: pixel(shown, 10, 200),
          hiddenWater: pixel(hidden, 10, 200),
          plain: pixel(shown, 650, 350),
          hiddenPlain: pixel(hidden, 650, 350),
          completePlain: pixel(api.drawEnhancedAtlas(g, 'stable', image, style, api.DEFAULT_ATLAS_LAYERS, undefined, 'complete-v3'),650,350),
          nativeInteriorDifference,
        });
      }
      const a = api.continuousTerrain(g, "stable", api.DEFAULT_ATLAS_LAYERS);
      const b = api.continuousTerrain(g, "stable", api.DEFAULT_ATLAS_LAYERS);
      const hidden = api.continuousTerrain(g, "stable", {
        ...api.DEFAULT_ATLAS_LAYERS,
        mountains: false,
      });
      const renamed = structuredClone(g);
      renamed.features[1].name = "霜冠";
      return {
        rows,
        repeat: a.toDataURL() === b.toDataURL(),
        rename:
          a.toDataURL() ===
          api
            .continuousTerrain(renamed, "stable", api.DEFAULT_ATLAS_LAYERS)
            .toDataURL(),
        changed: a.toDataURL() !== hidden.toDataURL(),
        quiet: pixel(a, 650, 350),
        hiddenQuiet: pixel(hidden, 650, 350),
      };
    });
    for (const r of result.rows) {
      assert.ok(
        Math.abs(r.ridge[0] - 216) < 22 &&
          Math.abs(r.ridge[1] - 116) < 22 &&
          Math.abs(r.ridge[2] - 67) < 22,
        r.style + " loses painted ridge color",
      );
      assert.ok(
        Math.abs(r.wood[0] - 216) < 22 &&
          Math.abs(r.wood[1] - 116) < 22 &&
          Math.abs(r.wood[2] - 67) < 22,
        r.style + " loses painted forest color",
      );
      assert.notDeepEqual(r.ridge, r.hiddenRidge);
      assert.notDeepEqual(r.wood, r.hiddenWood);
      assert.deepEqual(r.water, r.hiddenWater);
      assert.deepEqual(r.plain, r.hiddenPlain);
      assert.deepEqual(r.completePlain, [216,116,67],r.style+' discards complete painted lowland detail');
      assert.ok(r.nativeInteriorDifference>300,r.style+' loses the interior of a four-corner woodland');
    }
    assert.ok(result.repeat);
    assert.ok(result.rename);
    assert.ok(result.changed);
    assert.deepEqual(result.quiet, result.hiddenQuiet);
  } finally {
    await browser.close();
    await rm(temp, { recursive: true, force: true });
  }
});
