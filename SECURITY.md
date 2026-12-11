# Security Policy

## Supported versions

badge-3d is pre-1.0. Only the latest published minor line receives fixes.

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |
| < 0.1   | ❌        |

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

Report it privately through GitHub's private security advisories:

<https://github.com/xinvxueyuan/badge-3d/security/advisories/new>

Include:

- what the issue is and who it affects,
- a minimal reproduction (HTML snippet, URL, or steps),
- the version, browser, and OS you tested,
- any suggested fix or mitigation.

You can expect an acknowledgement within 48 hours and a triage decision within
seven days. Please give us a reasonable window before publishing details.

## Scope

The component runs entirely in the browser:

- It fetches the image in `src` with the browser's image loader; there is no
  server-side fetch and no proxy.
- Shaders and geometry are fixed; no user string is compiled or evaluated.
- The only DOM it creates lives in its own shadow root.

Issues in three.js itself should be reported to the
[three.js project](https://github.com/mrdoob/three.js/security).
