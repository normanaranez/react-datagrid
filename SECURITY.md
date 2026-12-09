# Security Policy

## Supported versions

Security fixes are released for the latest minor version of `@normanaranez/react-datagrid`.
While the package is on `0.x`, only the most recent `0.y` release line is supported.

| Version             | Supported |
| ------------------- | --------- |
| Latest `0.x` minor  | Yes       |
| Older `0.x` minors  | No        |

Please upgrade to the latest release before reporting, if you can.

## Reporting a vulnerability

**Please do not report security vulnerabilities in public issues, discussions or pull requests.**

Report them privately through GitHub Security Advisories:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**
   (direct link: <https://github.com/normanaranez/react-datagrid/security/advisories/new>).
3. Describe the issue, the affected versions, and a proof of concept or steps to reproduce.

We aim to acknowledge reports within 3 business days and to share a fix timeline
within 10 business days. We'll keep you updated in the advisory, credit you in the
release notes if you wish, and request a CVE where appropriate.

## Scope

In scope: code published in the `@normanaranez/react-datagrid` npm package — for example XSS via
cell rendering, value formatters or exports, CSV/Excel formula injection in exports,
prototype pollution through persisted or imported grid config (`importConfig`,
storage adapters), and vulnerable runtime dependencies.

Out of scope: the documentation site, `examples/`, and issues that require an already
compromised page (e.g. an attacker who can run arbitrary script or supply arbitrary
React components to the grid).
