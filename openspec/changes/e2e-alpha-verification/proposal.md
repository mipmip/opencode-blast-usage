# Proposal

## Why

The PoC is only proven when the real OpenCode TUI shows correct Blast data and survives the failure modes in the acceptance criteria. Automated offline unit tests and real-process end-to-end tests are needed to protect the alpha base.

## What Changes

- Add a deterministic loopback mock Blast API server with fixtures, request recording and configurable error modes.
- Add a pseudo-terminal end-to-end harness that launches the real `opencode` v2 TUI with temporary configuration and the local plugin package.
- Add end-to-end tests proving the visible sidebar widget, hidden widget states and network-error data retention with a toast.
- Wire `npm run test:e2e`, keep `npm test` offline, verify Nix checks and dev-shell commands, and finish the README with installation, configuration, limitations and the acceptance matrix.

Out of scope: the undocumented 7-day dashboard totals, writing tokens, costs or sessions to the API, a public npm release, Nix distribution packaging and hosted CI configuration.

## Capabilities

### New Capabilities

- `alpha-verification`: offline unit verification, loopback mock API harness, real OpenCode TUI end-to-end scenarios, Nix verification and alpha documentation.

### Modified Capabilities

None.

## Impact

Affected files are the end-to-end test harness under `test/e2e/`, mock server fixtures, `package.json` scripts and dev dependencies, `README.md`, `docs/testing-strategy.md` and Nix flake checks. The dev shell already provides `opencode`; tests use temporary home and config directories and loopback ports only.
