# Tasks

## 1. Package and TypeScript scaffold

- [ ] 1.1 Create `package.json` with name `opencode-blast-usage`, `"type": "module"`, exports `"."` to `./src/index.ts` and `"./tui"` to `./src/tui.tsx`, `files` including `src`, dependency `@opencode/plugin` `^2.0.14`, and scripts `test`, `typecheck` and `test:e2e`; verify `npm install` succeeds and `node -e "console.log(require('./package.json').exports)"` prints both entries.
- [ ] 1.2 Add strict `tsconfig.json` for TypeScript and `@opentui/solid` TSX with `strict`, `noEmit`, and module resolution suitable for Node.js 24; verify `npx tsc --noEmit` exits successfully.
- [ ] 1.3 Add minimal compilable `src/index.ts` and `src/tui.tsx` entry modules that satisfy the package exports without implementing product behavior; verify `npx tsc --noEmit` and `npm pack --dry-run` succeed and the tarball lists both entries.

## 2. Nix flake and checks

- [ ] 2.1 Finalize `flake.nix` with plain Nix system mapping for `x86_64-linux`, `aarch64-linux`, `x86_64-darwin` and `aarch64-darwin`, a default dev shell providing `nodejs_24`, `opencode` and `git`, and a formatter; regenerate `flake.lock`; verify `nix flake show` evaluates and `grep -c flake-utils flake.nix` outputs zero.
- [ ] 2.2 Add a per-system `checks.default` derivation that runs strict type checking and the offline unit tests using the committed `package-lock.json` and fixed-output npm dependencies; verify `nix flake check` passes on this system without network access.
- [ ] 2.3 Verify the dev shell by running `nix develop -c sh -c 'node --version && npm --version && opencode --version'`, `nix develop -c npx tsc --noEmit` and `nix develop -c npm test`.

## 3. Offline test tooling and documentation

- [ ] 3.1 Configure `npm test` with the Node.js 24 test runner and `tsx`, add `test/foundation.test.js` covering package metadata, export paths and Nix flake system list, add a minimal `test/e2e/smoke.test.js` so the `test:e2e` script is wired from the start, and verify `env -u HYAI_API_KEY npm test` and `npm run test:e2e` pass offline.
- [ ] 3.2 Update the existing `README.md` with the project summary, local OpenCode plugin configuration snippet, prerequisites, development and test commands, supported Nix systems and known-limitations heading; verify every documented command exists in `package.json` or `flake.nix`.
- [ ] 3.3 Run the full foundation gate: `npx tsc --noEmit`, `env -u HYAI_API_KEY npm test`, `nix flake check` and `openspec validate --strict --change foundation-nix-flake`; verify all commands exit successfully.

## Workflow follow-up

- Archive this change after all tasks and checks pass.
- Commit the archived change, bean updates and code with jj as Pim Snel.
- Mark the foundation epic bean completed and update the milestone bean status.
