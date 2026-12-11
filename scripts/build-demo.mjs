import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "_site");

await rm(site, { recursive: true, force: true });
await mkdir(path.join(site, "dist"), { recursive: true });

await cp(path.join(root, "demo"), path.join(site, "demo"), { recursive: true });
await cp(path.join(root, "dist", "badge-3d.js"), path.join(site, "dist", "badge-3d.js"));
await cp(path.join(root, "dist", "badge-3d.min.js"), path.join(site, "dist", "badge-3d.min.js"));

await writeFile(
  path.join(site, "index.html"),
  `<!doctype html>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="0; url=./demo/" />
<title>badge-3d demo</title>
<a href="./demo/">Open the demo</a>
`,
);

console.log("demo -> _site/");
