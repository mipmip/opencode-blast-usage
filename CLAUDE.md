# CLAUDE.md

## Mission

Build the `opencode-blast-usage` PoC in this repository so it can serve as the alpha base for later development. The authoritative product briefing is `docs/briefing.md`. Read it before starting any work.

## Beans: milestones and epics

- Use `beans` for all work tracking. Do not use TodoWrite or markdown todo lists.
- This project uses only `milestone` and `epic` bean types. Milestone titles start with an incremental two digit number: `01`, `02`, and so on. Never renumber an existing milestone.
- Find the next ready epic with `beans list --json --ready -t epic` and inspect it with `beans show --json <id>`.
- Claude Code administers milestones and epics:
  - set the active epic and its milestone to `in-progress` when starting;
  - keep milestones, epics and their blocking relationships current;
  - create a new epic bean when scope grows, with its own OpenSpec change;
  - create a new milestone bean with the next two digit prefix when new scope no longer fits an existing milestone.
- Epic beans link to their OpenSpec change. Tasks live in `openspec/changes/<change>/tasks.md`, not in the bean body.
- Mark an epic `completed` only after all OpenSpec tasks are checked, verification passes, and the OpenSpec change is archived. Add a `## Summary of Changes` section when completing it.
- Mark a milestone `completed` only after all its child epics are completed.
- Follow the `beans prime` guidance for updates, etags and status transitions. Include bean file changes in the related jj commit.

## OpenSpec: proposals and tasks

- OpenSpec is initialized for Claude Code. Each prepared epic has a change under `openspec/changes/`.
- Work one OpenSpec change at a time in roadmap order unless bean dependencies allow otherwise.
- Use the OpenSpec skills and CLI. Read the change proposal, design, specs and tasks, implement the tasks, and update task checkboxes as each task is completed.
- Keep tests and documentation in the task group that introduces the behavior.
- Before archiving a change, all of these must pass:
  - every task checkbox in the change is checked;
  - `npx tsc --noEmit`;
  - `npm test`;
  - `npm run test:e2e`;
  - `openspec validate --strict`;
  - `nix flake check`.
- Archive with the `openspec-archive-change` workflow. Archiving syncs the delta specs into `openspec/specs/` and moves the change under `openspec/changes/archive/`.
- Do not add ad hoc specs outside OpenSpec and do not reverse engineer the undocumented 7-day dashboard endpoint.

## jj: version control

- Use `jj` for all version control operations. Do not use `git commit` or raw git commands that mutate history.
- Commit as Pim Snel (`Pim Snel`, `post@pimsnel.com`). Never add `Co-authored-by`, `Generated with`, or any other AI or tool attribution or self-promotion.
- Commit after every OpenSpec change archive. The commit must include the implementation, tests, docs, bean updates, main spec updates and the archived change directory.
- Pim will provide the remote repository URL when it is time to push. Do not add or push to a remote unless Pim explicitly asks.
- Write short, factual descriptions. Do not use em dashes or en dashes in commit messages.

## Nix and flakes

- The repository is a Nix flake from the start. `flake.nix` uses plain Nix to map supported systems. Do not use `flake-utils`.
- Supported systems are `x86_64-linux`, `aarch64-linux`, `x86_64-darwin` and `aarch64-darwin`.
- Develop and verify inside the dev shell:
  - `nix develop -c npm install`
  - `nix develop -c npm test`
  - `nix develop -c npm run test:e2e`
  - `nix develop -c npx tsc --noEmit`
  - `nix develop -c openspec validate --strict`
  - `nix flake check`
- Keep `flake.lock` committed. The flake provides `nodejs_24`, npm, `opencode` and git. Do not add Nix distribution packaging; it is out of scope.

## Testing

- Thorough testing is mandatory at every layer. See `docs/testing-strategy.md`.
- `npm test` must run offline without network or real API keys. Mock `fetch` and use temporary files for auth.
- `npm run test:e2e` must run against a loopback mock Blast API and the real OpenCode v2 TUI in a PTY, proving the visible widget output and failure behavior.
- Every command must exit nonzero on failure. Do not skip, weaken or delete tests to get a green run.

## Code and prose style

- Use English for code, specs, docs and commits.
- Do not write code comments unless required by an OpenSpec document, a bean or this file.
- Keep prose direct. Avoid em dashes, en dashes and curly quotes in prose files; use commas, colons, parentheses or separate sentences, plain hyphens, and straight quotes.
- Keep `src/` publishable as TypeScript sources without a build step. Package exports point to `./src/index.ts` and `./src/tui.tsx`.
- Stay within the scope in `docs/briefing.md`. Out of scope: the 7-day dashboard totals, writing tokens, costs or sessions to the API, a public npm release and Nix distribution packaging.
