# Changesets

Every user-facing change needs a changeset:

```bash
npm run changeset
```

Pick `patch` for fixes, `minor` for new attributes/APIs, and `major` for breaking
changes (the component is pre-1.0, so breaking changes may ship as `minor` until
the first stable release). CI publishes through `.github/workflows/release.yml`.
