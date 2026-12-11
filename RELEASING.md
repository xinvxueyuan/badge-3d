# Releasing

badge-3d publishes with **npm trusted publishing (OIDC)**. The release workflow
holds no long-lived npm token; GitHub mints a short-lived identity token and npm
exchanges it for publish rights. Every OIDC release gets provenance.

> **Status:** `0.1.0` is published (the one-time bootstrap, without provenance).
> The trusted publisher is configured, so `0.1.1` and later publish through OIDC.

## One-time bootstrap

npm only lets you configure a trusted publisher for a package that already
exists. The first version (`0.1.0`) therefore has to be published once by hand.

```bash
# 1. Authenticate locally (2FA required)
npm login
npm whoami

# 2. Publish the first version
git checkout main && git pull
npm ci
npm publish --access public

# 3. Trust this repository and workflow
npm trust github badge-3d \
  --repo xinvxueyuan/badge-3d \
  --file release.yml \
  --allow-publish

# 4. Verify
npm trust list badge-3d
```

The same settings are available on npmjs.com under **Package → Settings →
Trusted publishing**.

> The trusted-publisher configuration expires if it is not used within 48 hours.
> Create it when you are ready for the next release, or re-run step 3.

## Ongoing releases

1. Add a changeset to the feature PR (`npm run changeset`) and merge to `main`.
2. The Release workflow opens a **Version Packages** PR.
3. Merging that PR runs `changeset publish`; npm authenticates through OIDC and
   attaches provenance automatically.

The workflow only runs the publish step once `npm view badge-3d version`
succeeds. Before the bootstrap it emits a notice and skips, keeping `main`
green.

## Workflow contract

`.github/workflows/release.yml` must keep:

- `permissions: id-token: write` (OIDC)
- no `NPM_TOKEN` / `NODE_AUTH_TOKEN` secrets
- the filename `release.yml`, matching the trusted publisher entry
- no `environment:` unless the trusted publisher entry names the same environment

`NPM_CONFIG_PROVENANCE=true` is set for clarity; trusted publishing always emits
provenance.

## Recommended hardening

After the bootstrap, open the package settings on npmjs.com and choose
**Require two-factor authentication and disallow tokens** (or the equivalent
"trusted publishing only" option). The workflow never uses a token, so nothing
breaks.

## Troubleshooting

| Symptom                                 | Cause                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `ENEEDAUTH` or 404 on the first publish | The package does not exist yet; run the bootstrap.                                        |
| OIDC publish rejected with 404/403      | Repository, workflow filename, or environment does not match the trusted publisher entry. |
| Trust configuration missing             | It expired after 48 hours of no use, or it was never created.                             |
| Workflow says "OIDC bootstrap required" | `badge-3d` is not visible on npm yet, so publishing is skipped by design.                 |

The first `0.1.0` publish is the only release without provenance. Everything
after it is OIDC-attested.
