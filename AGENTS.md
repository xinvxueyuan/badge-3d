# AGENTS.md

## Project

`badge-3d` is a framework-free web component that renders a 360° rotatable 3D
circular badge with three.js. The element is `<badge-3d>`; three.js is bundled
into `dist/`, so consumers have no runtime dependencies.

## Commands

Requires Node 26 LTS; `.nvmrc` pins it for CI.

```bash
npm ci
npm run demo        # build + local demo at http://127.0.0.1:5173/
npm run build       # dist/badge-3d.js, dist/badge-3d.min.js, dist/badge-3d.d.ts
npm test            # build + node:test browser suite
npm run lint        # Biome
npm run lint:md     # markdownlint
npm run check       # lint + markdownlint + build + tests
```

Browser tests need Chrome/Chromium; set `CHROME_PATH` if it is not in a standard
location. `dist/` is generated and must never be committed.

## Layout

- `src/badge-element.js` — custom element, camera fit, controls, lifecycle
- `src/badge.js` — rim, print, dome, D-ring, pin back
- `src/media.js` — animated artwork detection and WebCodecs decoding
- `src/textures.js` — print texture, brushed metal, studio environment
- `src/build.mjs` / `src/serve.mjs` / `src/render.mjs` — tooling
- `demo/` — demo page and original sample artwork
- `tests/` — browser tests against the built bundle

## Style

- Biome formats with 2-space indentation, double quotes, semicolons, 100-column
  lines. Run `npm run lint:fix` before committing.
- Keep the public surface small: attributes and methods documented in both
  READMEs, nothing speculative.
- Do not add third-party artwork to `demo/`; the sample must stay original and
  MIT-compatible.
- Keep the module SSR-safe: guard `HTMLElement` and `customElements` access at
  module scope (see `BaseElement`) so importing it in Node does not throw.

## Commits

- Conventional Commits, enforced by commitlint (`feat`, `fix`, `docs`,
  `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`).
- Never add an AI tool or model as `Co-authored-by`. Disclose tooling with
  `Assisted-by: <tool>` instead; use `Co-authored-by` only for humans who
  actually co-wrote the change.
- User-facing changes need a changeset (`npm run changeset`).
- Releases use npm trusted publishing (OIDC); never add an `NPM_TOKEN` secret
  or token-based publish step. See `RELEASING.md`.

## Pull requests

Use `.github/pull_request_template.md`. The `Test plan` section must list
commands that were actually run and their real results; never claim an
unexecuted check passed. Include before/after media for visual changes.
