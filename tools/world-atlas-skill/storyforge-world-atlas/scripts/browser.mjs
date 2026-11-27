/* global process, Buffer, setTimeout, clearTimeout */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir, homedir, platform } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
export function findBrowser() {
  const explicit = process.env.STORYFORGE_ATLAS_BROWSER;
  const candidates = explicit
    ? [explicit]
    : platform() === "darwin"
      ? [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
          join(
            homedir(),
            "Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          ),
        ]
      : platform() === "win32"
        ? [
            join(
              process.env.PROGRAMFILES || "C:/Program Files",
              "Google/Chrome/Application/chrome.exe",
            ),
            join(
              process.env["PROGRAMFILES(X86)"] || "C:/Program Files (x86)",
              "Microsoft/Edge/Application/msedge.exe",
            ),
            join(
              process.env.LOCALAPPDATA || homedir(),
              "Google/Chrome/Application/chrome.exe",
            ),
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/opt/google/chrome/chrome",
          ];
  return candidates.find((file) => existsSync(file));
}
export async function runBrowser(html, job, timeoutMs = 90000) {
  const browser = findBrowser();
  if (!browser)
    throw Error(
      "未找到 Chrome/Edge/Chromium。请安装浏览器，或设置 STORYFORGE_ATLAS_BROWSER 为可执行文件路径；工具不会自动下载安装",
    );
  const token = randomBytes(24).toString("hex"),
    profile = await mkdtemp(join(tmpdir(), "storyforge-atlas-"));
  let child, resolveResult, rejectResult, timer;
  const result = new Promise((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });
  // Attach the rejection handler before starting a process/server.
  result.catch(() => {});
  const server = createServer(async (req, res) => {
    if (req.headers.host !== `127.0.0.1:${server.address().port}`) {
      res.writeHead(403);
      res.end();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "GET" && req.url === "/" + token) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        html
          .replaceAll("__ATLAS_JOB_PATH__", "/job/" + token)
          .replaceAll("__ATLAS_RESULT_PATH__", "/result/" + token),
      );
      return;
    }
    if (req.method === "GET" && req.url === "/job/" + token) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(job));
      return;
    }
    if (req.method === "POST" && req.url === "/result/" + token) {
      try {
        let size = 0;
        const chunks = [];
        for await (const b of req) {
          if ((size += b.length) > 128 * 1024 * 1024)
            throw Error("渲染结果过大");
          chunks.push(b);
        }
        const response = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        res.end("ok");
        if (response.error) rejectResult(Error(response.error));
        else resolveResult(response);
      } catch {
        res.writeHead(400);
        res.end();
        rejectResult(Error("无法读取渲染结果"));
      }
      return;
    }
    res.writeHead(404);
    res.end();
  });
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    child = spawn(
      browser,
      [
        "--headless=new",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-sync",
        "--mute-audio",
        `--user-data-dir=${profile}`,
        `http://127.0.0.1:${server.address().port}/${token}`,
      ],
      { stdio: "ignore", windowsHide: true },
    );
    child.once("error", () =>
      rejectResult(Error("后台浏览器启动失败，请运行 doctor 核对环境")),
    );
    child.once("exit", () => rejectResult(Error("后台浏览器在渲染完成前退出")));
    timer = setTimeout(
      () => rejectResult(Error("后台渲染超时，未改动原工程")),
      timeoutMs,
    );
    return await result;
  } finally {
    clearTimeout(timer);
    if (child && child.exitCode === null) {
      const stopped = new Promise((resolve) => child.once("exit", resolve));
      child.kill("SIGTERM");
      await Promise.race([
        stopped,
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
      if (child.exitCode === null) child.kill("SIGKILL");
    }
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await rm(profile, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 200,
    });
  }
}
