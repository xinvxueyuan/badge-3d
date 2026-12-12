<h1 align="center">badge-3d</h1>

<p align="center">
  <img src="docs/preview.png" alt="A 3D circular badge with a mint star and pink disc" width="300" height="300" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/badge-3d"><img src="https://img.shields.io/npm/v/badge-3d?label=npm&amp;color=f26d9c" alt="npm version" /></a>
  <a href="https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml"><img src="https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-16826e" alt="MIT license" /></a>
</p>

<p align="center">A framework-free 3D badge web component: a 360° orbit, a transparent canvas, and no runtime dependencies.</p>

<p align="center">
  <a href=".github/docs/README-zh.md">简体中文</a> ·
  <a href="README.md">English</a>
</p>

## Why badge-3d

- **Actually 3D.** A lathed metal rim, a recessed printed face, a domed lens, a
  D-ring, and a real pin back on the reverse — not a CSS `rotateY` trick.
- **360° interaction.** Drag or swipe to orbit, scroll or pinch to zoom, arrow
  keys to nudge, with damped inertia and no gimbal snaps.
- **Drop-in.** One custom element, one attribute for the artwork. three.js is
  bundled; there is no framework, build step, or peer dependency for consumers.
- **Layout-safe.** The canvas is transparent and sized by its container; the
  camera refits on resize so the badge is never cropped.

## Quick start

```bash
npm install badge-3d
```

```js
import "badge-3d";
```

```html
<badge-3d
  src="./avatar.png"
  style="width: 420px; height: 420px"
  auto-rotate
  spin-speed="10"
  yaw="15"
  pitch="4">
</badge-3d>
```

The element fills its own box (default `340 × 340`). It has no background; the
page behind it shows through everywhere except the badge itself.

The prebuilt ESM bundle can also be loaded directly from a CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/badge-3d/dist/badge-3d.min.js"></script>
```

## Attributes

| Attribute | Default | Description |
| --- | --- | --- |
| `src` | — | Artwork URL. GIF, animated WebP, AVIF, and APNG play on the badge; square images work best. |
| `size` | — | Shortcut for width/height in px. CSS `width`/`height` also work. |
| `yaw` | `15` | Initial azimuth in degrees around the Y axis. |
| `pitch` | `4` | Initial elevation in degrees; positive looks from above. |
| `exposure` | `1` | Tone-mapping exposure. |
| `auto-rotate` | off | Present means the badge spins by itself. |
| `spin-speed` | `12` | Auto-rotation speed in degrees per second. |
| `interactive` | `true` | Set to `false` for a display-only model. |
| `zoom` | `true` | Set to `false` to disable wheel/pinch zoom. |
| `dpr` | `2` | Maximum device pixel ratio used for rendering. |
| `crossorigin` | browser default | Use `anonymous` for cross-origin images. |
| `label` | `3D circular badge` | Accessible name for the element. |

## Animated artwork

Animated GIF, WebP, AVIF, and APNG sources play on the printed face through the
browser's WebCodecs `ImageDecoder`. Playback loops, pauses while the element is
offscreen or the tab is hidden, and respects `prefers-reduced-motion` by showing
the first frame. Browsers without `ImageDecoder` also fall back to the first
frame; `badge-ready` reports `detail.animated` so applications can tell the
difference.

Animated sources are recognised from a `blob:`/`data:` URL or a `.gif`, `.webp`,
`.avif`, or `.apng` path. Other URLs use the static loader, so ordinary PNG and
JPEG images are not fetched twice. The demo's upload button and drop zone use
object URLs and preview animated files locally.

## API

```js
const badge = document.querySelector("badge-3d");

badge.setView(180, 0); // show the back
badge.resetView();     // back to the attribute-defined view
badge.view;            // { yaw, pitch, distance }

badge.addEventListener("badge-ready", (event) => {
  console.log("artwork ready", event.detail.element, event.detail.animated);
});

badge.addEventListener("badge-error", (event) => {
  console.error(event.detail.error);
});
```

| Member | Description |
| --- | --- |
| `setView(yawDeg, pitchDeg)` | Set the camera view in degrees. |
| `resetView()` | Return to the initial view and distance. |
| `ready` | `true` once the artwork has loaded. |
| `view` | Current `{ yaw, pitch, distance }`. |
| `badge-ready` | Fired after the texture is ready; `detail.animated` is `true` for animated artwork. |
| `badge-error` | Fired on image load or WebGL failure. |

## Interaction

| Input | Result |
| --- | --- |
| Drag horizontally | Orbit the badge through 360° |
| Drag vertically | Look at the front, edge, or back |
| Wheel / pinch | Zoom within the container-derived range |
| Arrow keys / `Home` | Nudge the view / reset it |

## Build prerequisites

- Node.js 26 LTS (`.nvmrc` pins it for CI)
- Chrome, Chromium, or Edge for the browser tests (`CHROME_PATH` overrides the
  lookup)
- WebGL 2 in the browser; the element stays empty and emits `badge-error` if a
  context cannot be created

```bash
npm ci
npm run demo     # build + serve http://127.0.0.1:5173/
npm run check    # Biome, markdownlint, build, browser tests
npm run render -- --size 600 --out docs/preview.png
```

## Package contents

| File | Purpose |
| --- | --- |
| `dist/badge-3d.js` | ESM bundle with three.js inlined |
| `dist/badge-3d.min.js` | Minified ESM bundle |
| `dist/badge-3d.d.ts` | Type declarations for the element |

The source lives in `src/`: `badge-element.js` owns the custom element and
controls, `badge.js` builds the geometry and materials, and `textures.js`
generates the print, brushed metal, and studio environment. Browser tests run
against the built bundle in `tests/`.

## Privacy & assets

The component fetches only the image in `src`; there is no telemetry, storage,
or server-side request. Demo uploads never leave the browser: they are read
through object URLs and are not sent anywhere. The demo artwork in
`demo/sample.svg` is original and MIT-licensed with this project. Do not commit
artwork you cannot redistribute.

## License

MIT. See [`LICENSE`](LICENSE) and
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the bundled three.js
notice.
