# Proposal

## Why

The OpenCode Blast usage PoC needs a dependable local package, strict TypeScript and a Nix flake development environment before product code is written. Starting with an offline test runner and a flake that maps supported systems with plain Nix prevents tooling debt later.

## What Changes

- Add the npm package scaffold for `opencode-blast-usage` as an ESM package that exports `./src/index.ts` and `./src/tui.tsx`.
- Add strict TypeScript configuration and a minimal compilable entry module for the server and TUI exports.
- Extend the Nix flake with a dev shell and checks for `x86_64-linux`, `aarch64-linux`, `x86_64-darwin` and `aarch64-darwin` using plain Nix, without `flake-utils`, plus a committed `flake.lock`.
- Add offline test tooling and a foundation smoke test, and document the local OpenCode configuration and development commands.

Out of scope: product behavior for the Blast API, RPC or sidebar widget (covered by later epics), a public npm release, Nix distribution packaging, and the undocumented 7-day dashboard totals.

## Capabilities

### New Capabilities

- `packaging-and-nix`: local npm package contract, strict TypeScript, Nix flake system support, dev shell tooling and offline verification commands.

### Modified Capabilities

None.

## Impact

Affected files are `package.json`, `tsconfig.json`, `src/index.ts`, `src/tui.tsx`, `test/foundation.test.js`, `flake.nix`, `flake.lock`, `README.md` and npm scripts. Development and verification run through Node.js 24, npm, TypeScript and the Nix dev shell.
