# opencode-blast-usage

An OpenCode v2 plugin that shows the active HostYourAI Blast plan, seat state and recent requests in the TUI sidebar. This repository is set up for an autonomous Claude Code build of the PoC that will serve as the alpha base.

## Status

Project management, OpenSpec proposals, task breakdowns and the Nix flake are ready. Product code is not implemented yet. The work is split into ordered milestones and epics managed with beans; every epic maps to one OpenSpec change.

## Start here

- `docs/briefing.md`: product briefing and acceptance criteria.
- `CLAUDE.md`: working rules for Claude Code, beans, OpenSpec, jj, Nix and tests.
- `docs/testing-strategy.md`: unit, component and real-TUI end-to-end test plan.
- `openspec/`: proposals, designs, specs and tasks per epic.
- `.beans/`: milestone and epic beans.
- `flake.nix`: plain Nix flake for supported systems without `flake-utils`.

## Tooling

- Version control: `jj`. Commit as Pim Snel and commit after every OpenSpec archive.
- Work tracking: `beans`. Only milestones and epics are beans; epic tasks live in OpenSpec.
- Specifications and tasks: `openspec`.
- Nix: `nix develop` runs on `x86_64-linux`, `aarch64-linux`, `x86_64-darwin` and `aarch64-darwin`.

## Planned commands

The foundation epic adds these commands. They are the acceptance commands for the finished PoC.

```sh
nix develop
npm install
npx tsc --noEmit
npm test
npm run test:e2e
nix flake check
```

## Out of scope

The 7-day totals from the web app, writing tokens, costs or sessions to the API, a public npm release and Nix distribution packaging.
