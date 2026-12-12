import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(srcDir, "..");
const fallbackOut = path.join(root, "docs", "preview.png");

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const size = Number(arg("size", 1600));
const out = path.resolve(arg("out", fallbackOut));
const yaw = arg("yaw", "15");
const pitch = arg("pitch", "4");
const exposure = arg("exposure", "1");
const src = arg("src", "/demo/sample.svg");

const candidates = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/opt/google/chrome/chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const executablePath =
  process.env.CHROME_PATH || arg("chrome", "") || candidates.find((p) => existsSync(p));
if (!executablePath)
  throw new Error("Chrome/Edge not found; pass --chrome <path> or set CHROME_PATH");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".apng": "image/apng",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    const file = path.join(root, url);
    if (!file.startsWith(root)) throw new Error("forbidden");
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": mime[path.extname(file)] || "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    "--no-sandbox",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
  ],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log("[page]", msg.text());
  });
  page.on("pageerror", (err) => console.log("[page error]", err.message));

  const query = new URLSearchParams({ src, yaw, pitch, exposure });
  await page.goto(`http://127.0.0.1:${port}/src/shot.html?${query}`, {
    waitUntil: "load",
    timeout: 60000,
  });
  await page.waitForFunction("window.__ready === true", {
    timeout: 240000,
    polling: 200,
  });
  await page.screenshot({ path: out, omitBackground: true, type: "png" });
  console.log(`rendered ${size}x${size} -> ${out}`);
} finally {
  await browser.close();
  server.close();
}
