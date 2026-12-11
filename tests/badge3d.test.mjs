import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/opt/google/chrome/chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const executablePath = CANDIDATES.find((candidate) => existsSync(candidate));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

async function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = decodeURIComponent((req.url || "/").split("?")[0]);
      const file = path.join(root, url === "/" ? "/demo/index.html" : url);
      const body = await readFile(file);
      res.writeHead(200, {
        "content-type": MIME[path.extname(file)] || "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

test("badge-3d web component", async (t) => {
  if (!executablePath) {
    throw new Error("Chrome not found: set CHROME_PATH to run the browser tests.");
  }

  const { server, origin } = await startServer();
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

  t.after(async () => {
    await browser.close();
    server.close();
  });

  await t.test("renders a transparent canvas", async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewport({ width: 640, height: 640, deviceScaleFactor: 1 });
    await page.goto(`${origin}/src/shot.html?src=/demo/sample.svg`, { waitUntil: "load" });
    await page.waitForFunction("window.__ready === true", { timeout: 180_000 });

    const shot = Buffer.from(await page.screenshot({ omitBackground: true, type: "png" }));
    const png = PNG.sync.read(shot);
    assert.equal(png.width, 640);
    assert.equal(png.height, 640);

    const alphaAt = (x, y) => png.data[(png.width * y + x) * 4 + 3];
    assert.equal(alphaAt(0, 0), 0, "corner must be transparent");
    assert.equal(alphaAt(639, 639), 0, "corner must be transparent");
    assert.equal(alphaAt(320, 320), 255, "badge face must be opaque");

    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("rotates 360 degrees by dragging and resets", async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1000, deviceScaleFactor: 1 });
    await page.goto(`${origin}/demo/index.html`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("badge-3d")?.ready === true, {
      timeout: 180_000,
    });

    await page.click("#spin");
    await page.click("#reset");
    await sleep(600);

    const before = await page.$eval("badge-3d", (el) => el.view);
    const box = await page.$eval("badge-3d", (el) => {
      const rect = el.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: rect.width };
    });

    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    for (let step = 1; step <= 12; step += 1) {
      await page.mouse.move(box.x - (box.width * 0.4 * step) / 12, box.y);
      await sleep(16);
    }
    await page.mouse.up();
    await sleep(1200);

    const after = await page.$eval("badge-3d", (el) => el.view);
    assert.ok(
      Math.abs(after.yaw - before.yaw) > 30,
      `expected a large yaw change, got ${before.yaw.toFixed(1)} -> ${after.yaw.toFixed(1)}`,
    );
    assert.ok(after.pitch > -90 && after.pitch < 90);

    await page.$eval("badge-3d", (el) => el.setView(180, 0));
    const back = await page.$eval("badge-3d", (el) => el.view.yaw);
    const backDelta = Math.abs(((back - 180 + 540) % 360) - 180);
    assert.ok(backDelta < 1, `expected 180deg, got ${back}`);

    await page.$eval("badge-3d", (el) => el.resetView());
    const reset = await page.$eval("badge-3d", (el) => el.view.yaw);
    assert.ok(Math.abs(reset - 15) < 1, `expected 15deg after reset, got ${reset}`);

    await page.close();
  });

  await t.test("honours size attribute and CSS sizing", async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1000, height: 800, deviceScaleFactor: 1 });
    await page.goto(`${origin}/src/shot.html?src=/demo/sample.svg`, { waitUntil: "load" });
    await page.waitForFunction("window.__ready === true", { timeout: 180_000 });

    const sizes = await page.evaluate(() => {
      const fixed = document.createElement("badge-3d");
      fixed.setAttribute("src", "/demo/sample.svg");
      fixed.setAttribute("size", "260");
      document.body.append(fixed);
      const fixedRect = fixed.getBoundingClientRect();

      const fluid = document.createElement("badge-3d");
      fluid.style.width = "400px";
      fluid.style.height = "300px";
      document.body.append(fluid);
      const fluidRect = fluid.getBoundingClientRect();

      return {
        fixed: [fixedRect.width, fixedRect.height],
        fluid: [fluidRect.width, fluidRect.height],
      };
    });

    assert.deepEqual(sizes.fixed, [260, 260]);
    assert.deepEqual(sizes.fluid, [400, 300]);
    await page.close();
  });
});
