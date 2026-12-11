import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(srcDir, "..");
const dist = path.join(root, "dist");

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const shared = {
  entryPoints: [path.join(srcDir, "badge-element.js")],
  bundle: true,
  format: "esm",
  target: "es2020",
  legalComments: "eof",
  logLevel: "warning",
};

await build({ ...shared, outfile: path.join(dist, "badge-3d.js") });
await build({ ...shared, minify: true, outfile: path.join(dist, "badge-3d.min.js") });
await cp(path.join(srcDir, "badge-3d.d.ts"), path.join(dist, "badge-3d.d.ts"));

console.log("built -> dist/");
