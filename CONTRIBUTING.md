# Contributing to badge-3d

Thanks for taking the time to improve the component. This guide covers the local
setup, the checks CI runs, and how a change becomes a release.

## Prerequisites

- Node.js 26 LTS (`.nvmrc` pins 26 for CI)
- npm 10 or newer
- Chrome, Chromium, or Edge for the headless browser tests. Set `CHROME_PATH` if
  the binary is not in a standard location.

## Setup

```bash
npm ci
npm run demo   # http://127.0.0.1:5173/
```

The demo serves the repository root, imports the freshly built `dist/`, and
loads `demo/sample.svg` as its artwork.

## Repository layout

```text
badge-3d/
├── src/
│   ├── badge-element.js   # custom element, camera fit, interaction, lifecycle
│   ├── badge.js           # rim, print, dome, D-ring, pin back
│   ├── textures.js        # print texture, brushed metal, studio environment
│   ├── build.mjs          # esbuild -> dist/
│   ├── serve.mjs          # local static server for the demo
│   └── render.mjs         # headless PNG export
├── demo/                  # demo page + original sample artwork
├── tests/                 # node:test + puppeteer-core browser tests
├── scripts/build-demo.mjs # static site for GitHub Pages
├── docs/preview.png       # README hero
└── dist/                  # build output, never committed
```

## Checks

```bash
npm run lint      # Biome
npm run lint:md   # markdownlint
npm test          # build + headless Chrome tests
npm run check     # all of the above
```

`npm test` builds first, so it always tests the artifact that would be
published. The suite asserts:

- the rendered canvas is transparent at the corners and opaque on the badge,
- dragging changes the azimuth by more than 30° and `resetView()` restores it,
- `setView(180, 0)` reaches the back,
- the `size` attribute and plain CSS sizing both take effect.

## Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and
are checked by commitlint:

```text
feat(element): add `spin-speed` attribute
fix(texture): keep the print opaque under the dome
docs(readme): document the `view` getter
```

Use a scope when it helps (`element`, `badge`, `texture`, `build`, `demo`,
`ci`). Keep the subject imperative and under 72 characters.

Trailers:

- `Assisted-by: <tool>` when an agent helped produce the change.
- `Co-authored-by:` only for humans who actually co-wrote the change.
- Never add an AI tool or model as a co-author.

## Changesets

Every user-facing change needs a changeset:

```bash
npm run changeset
```

Choose `patch` for fixes, `minor` for new attributes or APIs, and `major` for
breaking changes. Docs-only and test-only changes do not need one.

## Pull requests

- Use the PR template and keep the change focused on one topic.
- Fill `Test plan` with commands you actually ran and their real results.
- Add before/after screenshots or a short recording for visual changes.
- Do not commit `dist/`, `_site/`, or generated screenshots.
- Link the issue with `Closes #123` when applicable.

## Release

Maintainers publish through Changesets:

1. Merge feature PRs with changesets into `main`.
2. The Release workflow opens a **Version Packages** PR.
3. Merging that PR publishes to npm with provenance.

`0.1.0` is the initial release and is published once by hand
(`npm publish --access public`). After that, Changesets owns the version line.
Publishing uses npm trusted publishing (OIDC); no `NPM_TOKEN` secret is stored.
The one-time bootstrap and the trusted-publisher command are documented in
[RELEASING.md](RELEASING.md).
