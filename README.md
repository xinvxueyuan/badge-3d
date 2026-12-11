# badge-3d

| English     | 简体中文                              |
| ----------- | ------------------------------------- |
| **English** | [简体中文](.github/docs/README-zh.md) |

[![CI](https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml/badge.svg)](https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/badge-3d)](https://www.npmjs.com/package/badge-3d)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![demo](https://img.shields.io/badge/demo-live-f26d9c)](https://xinvxueyuan.github.io/badge-3d/)

A framework-free `<badge-3d>` custom element that renders a physical-looking
circular pin badge you can spin through a full 360°. Transparent by design: only
the badge is drawn, with no backdrop, floor, or shadow to fight your layout.

![A 3D badge rotating with a metal rim and domed print](docs/preview.png)

## Why

- **Actually 3D.** A lathed metal rim, a recessed printed face, a domed lens, a
  D-ring, and a real pin back on the reverse — not a CSS `rotateY` trick.
- **360° interaction.** Drag or swipe to orbit, scroll or pinch to zoom, arrow
  keys to nudge, with damped inertia and no gimbal snaps.
- **Drop-in.** One custom element, one attribute for the artwork. three.js is
  bundled; there is no framework, build step, or peer dependency for consumers.
- **Layout-safe.** The canvas is transparent and sized by its container; the
  camera refits on resize so the badge is never cropped.

## Install

```bash
npm install badge-3d
```

```js
import "badge-3d";
```

Or use the prebuilt ESM bundle directly:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/badge-3d/dist/badge-3d.min.js"></script>
```

## Usage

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

## Attributes

| Attribute     | Default             | Description                                                                  |
| ------------- | ------------------- | ---------------------------------------------------------------------------- |
| `src`         | —                   | Artwork URL. Square images work best; the circle is cropped from the centre. |
| `size`        | —                   | Shortcut for width/height in px. CSS `width`/`height` also work.             |
| `yaw`         | `15`                | Initial azimuth in degrees around the Y axis.                                |
| `pitch`       | `4`                 | Initial elevation in degrees; positive looks from above.                     |
| `exposure`    | `1`                 | Tone-mapping exposure.                                                       |
| `auto-rotate` | off                 | Present means the badge spins by itself.                                     |
| `spin-speed`  | `12`                | Auto-rotation speed in degrees per second.                                   |
| `interactive` | `true`              | Set to `false` for a display-only model.                                     |
| `zoom`        | `true`              | Set to `false` to disable wheel/pinch zoom.                                  |
| `dpr`         | `2`                 | Maximum device pixel ratio used for rendering.                               |
| `crossorigin` | browser default     | Use `anonymous` for cross-origin images.                                     |
| `label`       | `3D circular badge` | Accessible name for the element.                                             |

## Interaction

- Drag horizontally to turn the badge through 360°.
- Drag vertically to look at the front, edge, or back.
- Wheel or pinch to zoom; the range is derived from the container size.
- Focus the canvas and use the arrow keys to nudge, `Home` to reset.

## JavaScript API

```js
const badge = document.querySelector("badge-3d");

badge.setView(180, 0); // show the back
badge.resetView(); // back to the attribute-defined view
badge.view; // { yaw, pitch, distance }

badge.addEventListener("badge-ready", (event) => {
  console.log("artwork ready", event.detail.element);
});

badge.addEventListener("badge-error", (event) => {
  console.error(event.detail.error);
});
```

| Member                      | Description                              |
| --------------------------- | ---------------------------------------- |
| `setView(yawDeg, pitchDeg)` | Set the camera view in degrees.          |
| `resetView()`               | Return to the initial view and distance. |
| `ready`                     | `true` once the artwork has loaded.      |
| `view`                      | Current `{ yaw, pitch, distance }`.      |
| `badge-ready`               | Fired after the texture is ready.        |
| `badge-error`               | Fired on image load or WebGL failure.    |

## Browser support

WebGL 2 is required. Any current Chrome, Edge, Firefox, or Safari release works.
If a context cannot be created, the element stays empty and emits `badge-error`.
The module is safe to import during SSR; it only registers the element when
`customElements` exists.

## Local development

Requires Node 26 LTS (see `.nvmrc`).

```bash
npm install
npm run demo     # build + serve http://127.0.0.1:5173/
npm test         # build + headless Chrome tests (needs Chrome or CHROME_PATH)
npm run check    # Biome, markdownlint, build, browser tests
npm run render -- --size 1600 --out docs/preview.png
```

The demo artwork in `demo/sample.svg` is original and MIT-licensed with the
project. Replace `src` with your own image; please do not commit artwork you do
not have the rights to redistribute.

## License

[MIT](LICENSE) © 2026 badge-3d contributors. The bundled three.js notice is in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
