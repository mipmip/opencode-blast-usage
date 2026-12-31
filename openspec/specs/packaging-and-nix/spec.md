# packaging-and-nix Specification

## Purpose

Defines the local npm package contract, strict TypeScript setup and Nix flake verification needed to develop and test the OpenCode Blast usage plugin consistently across supported systems.

## Requirements

### Requirement: Local npm package contract

The package SHALL be an ESM package named `opencode-blast-usage` with `"type": "module"`, exports `"."` to `./src/index.ts` and `"./tui"` to `./src/tui.tsx`, and a runtime dependency on `@opencode/plugin` `^2.0.14`. The package SHALL include the `src` directory in its published file list.

#### Scenario: Package metadata exposes plugin entries

- **WHEN** `package.json` is read
- **THEN** it has `"type": "module"`, the two required export paths and the `@opencode/plugin` dependency

#### Scenario: Local package contains source entries

- **WHEN** `npm pack --dry-run` runs
- **THEN** the file list includes `package.json` and the `src` entry files

### Requirement: Strict TypeScript verification

The project SHALL provide a TypeScript configuration with `strict` enabled and a `typecheck` script that runs `tsc --noEmit`. TSX files SHALL compile against the `@opentui/solid` JSX source.

#### Scenario: Type check passes on the scaffold

- **WHEN** `npx tsc --noEmit` runs
- **THEN** it exits successfully with no type errors

#### Scenario: Strictness is enabled

- **WHEN** `tsconfig.json` is inspected
- **THEN** `strict` is true and `noEmit` is true

### Requirement: Nix flake supported systems

`flake.nix` SHALL expose outputs for `x86_64-linux`, `aarch64-linux` and `aarch64-darwin` using plain Nix and `nixpkgs.lib.genAttrs`. It SHALL NOT use `flake-utils`. A `flake.lock` SHALL be committed.

#### Scenario: All supported systems expose a dev shell

- **WHEN** the flake outputs for each of the three supported systems are evaluated
- **THEN** each system has a `devShells.<system>.default` output

#### Scenario: No flake-utils dependency

- **WHEN** `flake.nix` is searched for `flake-utils`
- **THEN** there are no matches

#### Scenario: Flake is locked

- **WHEN** the repository is inspected
- **THEN** `flake.lock` exists and pins the `nixpkgs` input

### Requirement: Nix development shell

The default dev shell SHALL provide Node.js 24 with npm, the `opencode` CLI and git.

#### Scenario: Dev shell tools run

- **WHEN** `nix develop -c sh -c 'node --version && npm --version && opencode --version'` runs
- **THEN** all three commands exit successfully

### Requirement: Offline verification commands

The project SHALL provide `npm test` for offline unit tests, `npm run typecheck` for strict checking and `nix flake check` for type checking and the offline unit suite on the current system.

#### Scenario: Unit tests run offline

- **WHEN** `env -u HYAI_API_KEY npm test` runs with no network access
- **THEN** the smoke test exits successfully without reading a real API key

#### Scenario: Nix flake check passes

- **WHEN** `nix flake check` runs on a supported system
- **THEN** type checking and the offline unit suite pass and the command exits successfully
