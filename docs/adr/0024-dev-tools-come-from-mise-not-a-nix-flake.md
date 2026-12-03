# Dev tools come from mise, not a Nix flake

Decided 2026-12-04.

## Context

The dev toolchain (bun, oxfmt, oxlint, typescript-go, gitleaks, zizmor,
pinact) came from a Nix flake devShell loaded by direnv, and the pre-commit
hooks (treefmt with nixfmt + oxfmt, oxlint, gitleaks, zizmor) were generated
by git-hooks.nix. The flake pinned `nixpkgs-26.05-darwin` for
`x86_64-darwin` only, and Nix is dropping Intel-Mac support, so the flake has
no supported future on the machine it was written for. CI never used the
flake: it installed bun with `oven-sh/setup-bun` at `latest`.

## Decision

Remove the flake (`flake.nix`, `flake.lock`, `.envrc`). Tools that are not
npm packages come from `mise.toml`: bun and node pinned, the hook and
maintenance tools (betterleaks, zizmor, pinact) at `latest`, with
`minimum_release_age = "7d"` keeping any release younger than a week out;
formatter, linter, and test runner come from the `vite-plus` devDependency
instead (ADR 0025). CI installs bun and node from the same `mise.toml` with
`jdx/mise-action`, so the local and CI bun versions now match.

## Consequences

- One tool manifest serves local and CI; bumping bun is a one-line
  `mise.toml` change rather than a nixpkgs bump.
- The pre-commit hooks lose their Nix generator; they move to Vite+'s hook
  dispatcher (ADR 0025).
- The secret scan switches from gitleaks to betterleaks, which takes the
  same `git --pre-commit --staged --redact` invocation.
- nixfmt and nil go with the flake: no Nix file is left to format or edit.
- `typescript-go` is not carried over; `astro check` was already the only
  type check.
- Node becomes a pinned tool: `vp` runs Vitest on node, not bun.
