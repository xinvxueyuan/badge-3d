import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ANIMATED_GIF = Buffer.from(
  "R0lGODlhgACAAPAAAP8AAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAMgAAACwAAAAAgACAAAACm4SPqcvtD6OctNqLs968+w+G4kiW5omm6sq27gvH8kzX9o3n+s73/g8MCofEovGITCqXzKbzCY1Kp9Sq9YrNarfcrvcLDovH5LL5jE6r1+y2+w2Py+f0uv2Oz+v3/L7/DxgoOEhYaHiImKi4yNjo+AgZKTlJWWl5iZmpucnZ6fkJGio6SlpqeoqaqrrK2ur6ChsrO0tba3uLK1YAACH5BAAyAAAALAAAAACAAIAAgAAA/wAAAAKbhI+py+0Po5y02ouz3rz7D4biSJbmiabqyrbuC8fyTNf2jef6zvf+DwwKh8Si8YhMKpfMpvMJjUqn1Kr1is1qt9yu9wsOi8fksvmMTqvX7Lb7DY/L5/S6/Y7P6/f8vv8PGCg4SFhoeIiYqLjI2Oj4CBkpOUlZaXmJmam5ydnp+QkaKjpKWmp6ipqqusra6voKGys7S1tre4srVgAAOw==",
  "base64",
);
const ANIMATED_GIF_URL = `data:image/gif;base64,${ANIMATED_GIF.toString("base64")}`;

async function centerPixel(page) {
  const shot = Buffer.from(await page.screenshot({ omitBackground: true, type: "png" }));
  const png = PNG.sync.read(shot);
  const x = Math.floor(png.width / 2);
  const y = Math.floor(png.height / 2);
  const offset = (png.width * y + x) * 4;
  return [...png.data.subarray(offset, offset + 4)];
}

function channelSpread(samples, channel) {
  const values = samples.map((pixel) => pixel[channel]);
  return Math.max(...values) - Math.min(...values);
}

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
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".apng": "image/apng",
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

    const detail = await page.evaluate(() => window.__detail);
    assert.equal(detail.animated, false);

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

  await t.test("plays animated artwork", async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 640, height: 640, deviceScaleFactor: 1 });
    await page.goto(`${origin}/src/shot.html?src=${encodeURIComponent(ANIMATED_GIF_URL)}`, {
      waitUntil: "load",
    });
    await page.waitForFunction("window.__ready === true", { timeout: 180_000 });
    assert.equal(await page.evaluate(() => window.__detail.animated), true);

    const samples = [];
    for (let i = 0; i < 6; i += 1) {
      samples.push(await centerPixel(page));
      await sleep(250);
    }
    assert.ok(
      channelSpread(samples, 0) > 40 || channelSpread(samples, 2) > 40,
      `expected the artwork to change colour, got ${JSON.stringify(samples)}`,
    );
    await page.close();
  });

  await t.test("falls back to the first frame without ImageDecoder", async () => {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(window, "ImageDecoder", { configurable: true, value: undefined });
      window.__badgeErrors = [];
      window.addEventListener("badge-error", () => window.__badgeErrors.push(1));
    });
    await page.setViewport({ width: 640, height: 640, deviceScaleFactor: 1 });
    await page.goto(`${origin}/src/shot.html?src=${encodeURIComponent(ANIMATED_GIF_URL)}`, {
      waitUntil: "load",
    });
    await page.waitForFunction("window.__ready === true", { timeout: 180_000 });

    assert.equal(await page.evaluate(() => window.__detail.animated), false);
    assert.deepEqual(await page.evaluate(() => window.__badgeErrors), []);
    const pixel = await centerPixel(page);
    assert.equal(pixel[3], 255, "the first frame must be visible");
    await page.close();
  });

  await t.test("honours prefers-reduced-motion", async () => {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width: 640, height: 640, deviceScaleFactor: 1 });
    await page.goto(`${origin}/src/shot.html?src=${encodeURIComponent(ANIMATED_GIF_URL)}`, {
      waitUntil: "load",
    });
    await page.waitForFunction("window.__ready === true", { timeout: 180_000 });

    await sleep(400);
    const still = [await centerPixel(page)];
    await sleep(900);
    still.push(await centerPixel(page));
    assert.ok(
      channelSpread(still, 0) < 12 && channelSpread(still, 2) < 12,
      `expected a still frame, got ${JSON.stringify(still)}`,
    );

    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    const moving = [];
    for (let i = 0; i < 6; i += 1) {
      moving.push(await centerPixel(page));
      await sleep(300);
    }
    assert.ok(
      channelSpread(moving, 0) > 40 || channelSpread(moving, 2) > 40,
      `expected playback to resume, got ${JSON.stringify(moving)}`,
    );
    await page.close();
  });

  await t.test("demo uploads, drops, and restores media", async (t) => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1000, deviceScaleFactor: 1 });
    await page.goto(`${origin}/demo/index.html`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("badge-3d")?.ready === true, {
      timeout: 180_000,
    });

    await page.evaluate(() => {
      window.__badgeEvents = [];
      document.querySelector("badge-3d").addEventListener("badge-ready", (event) => {
        window.__badgeEvents.push(event.detail.animated);
      });
    });

    const dir = await mkdtemp(path.join(tmpdir(), "badge-3d-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = path.join(dir, "anim.gif");
    await writeFile(file, ANIMATED_GIF);
    const input = await page.$("#media");
    await input.uploadFile(file);
    await input.dispose();
    await page.waitForFunction(() => window.__badgeEvents.includes(true), {
      timeout: 180_000,
    });
    assert.equal(
      await page.$eval("#badge", (el) => el.getAttribute("src").startsWith("blob:")),
      true,
    );
    assert.match(await page.$eval("#status", (el) => el.textContent), /anim\.gif/);
    assert.equal(await page.$eval("#restore", (el) => el.disabled), false);

    await page.click("#restore");
    await page.waitForFunction(
      () => document.querySelector("#badge").getAttribute("src") === "./sample.svg",
    );
    assert.equal(await page.$eval("#restore", (el) => el.disabled), true);
    assert.match(await page.$eval("#status", (el) => el.textContent), /sample\.svg/);

    await page.evaluate((base64) => {
      window.__badgeEvents.length = 0;
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const file = new File([bytes], "dropped.gif", { type: "image/gif" });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      document
        .querySelector("#stage")
        .dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
    }, ANIMATED_GIF.toString("base64"));
    await page.waitForFunction(() => window.__badgeEvents.includes(true), {
      timeout: 180_000,
    });
    assert.match(await page.$eval("#status", (el) => el.textContent), /dropped\.gif/);
    await page.close();
  });
});
