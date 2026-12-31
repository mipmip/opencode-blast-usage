# Design

## Context

See `proposal.md` for why this change is needed and `docs/briefing.md` for the product brief. The repository already contains an initial Nix flake with a dev shell. No npm package or TypeScript configuration exists yet.

## Goals / Non-Goals

**Goals:**

- Establish a local package that OpenCode v2 can load directly from a path.
- Provide strict type checking for TypeScript and TSX sources.
- Provide an offline unit test runner usable on the host and inside the Nix dev shell.
- Provide a Nix flake that evaluates and checks on all four supported systems without `flake-utils`.

**Non-Goals:**

- Implementing Blast API calls, RPC methods or TUI rendering.
- Publishing to npm or producing a distribution Nix package.
- Running end-to-end TUI tests in this change; those arrive in the final epic.

## Decisions

### Package layout

Use `"type": "module"` with exports `"."` to `./src/index.ts` and `"./tui"` to `./src/tui.tsx`, matching the reference plugin and the briefing. Keep TypeScript sources in `src/` and list `src` in package `files`. There is no build step because OpenCode loads the TypeScript entries directly.

Alternative considered: compile to `dist/`. That adds a build step and complexity for no benefit in a local PoC.

### TypeScript and JSX

Enable `strict`, `noEmit`, `moduleResolution: "bundler"`, `allowImportingTsExtensions`, and JSX with `jsxImportSource: "@opentui/solid"` for TSX files. Include `@types/node`, `typescript`, `solid-js`, `@opentui/core`, `@opentui/solid` and `@opencode/theme` as development dependencies or peer dependencies as needed for strict checking, with `@opencode/plugin` `^2.0.14` as the runtime dependency.

### Offline test runner

Use Node.js 24's built-in test runner with `tsx` as the TypeScript loader. `npm test` runs `node --import tsx --test test/*.test.js`. Tests use mocked `fetch` and temporary files only. `npm run test:e2e` runs `node --import tsx --test test/e2e/*.test.js`; the foundation change adds a minimal smoke test there, and the final e2e change replaces it with the real TUI suite. Both scripts use only temporary files and no real credentials.

Alternative considered: Bun test as in the reference plugin. Node.js 24 is already the runtime required by the Nix dev shell and OpenCode, so a Node-based runner reduces toolchain variance.

### Nix flake

Define `systems` as a plain list of the four supported systems and use `nixpkgs.lib.genAttrs` to map outputs per system. Do not import `flake-utils`. The dev shell provides `nodejs_24`, `opencode` and `git`. Add a per-system `checks.default` derivation that runs strict type checking and the offline unit suite without network access, using a committed `package-lock.json` and a fixed-output npm dependency hash. Commit `flake.lock`.

Alternative considered: `flake-utils.lib.eachDefaultSystem`. Rejected because the project explicitly requires plain Nix.

## Risks / Trade-offs

- Nix check derivation needs a correct `npmDepsHash` after dependencies change -> regenerate the hash whenever `package-lock.json` changes and keep the check command documented.
- The flake's `opencode` version may differ from Pim's host binary -> end-to-end tests must tolerate both versions supported by `@opencode/plugin` `^2.0.14` and use the dev shell binary in Nix verification.
- Node's native TypeScript handling is evolving -> pin Node.js 24 in the flake and use the `tsx` loader for tests.
