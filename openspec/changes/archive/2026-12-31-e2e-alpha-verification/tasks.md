# Tasks

## 1. Mock API and e2e script

- [x] 1.1 Add a loopback mock Blast API server and fixture builders under `test/e2e/` with request recording and configurable 401, 500, invalid JSON, delayed and dropped responses; add a small unit test for the fixture server and verify `npm test` passes offline.
- [x] 1.2 Wire `npm run test:e2e` to the Node.js 24 test runner with `tsx` for `test/e2e/*.test.js`, replacing any foundation smoke placeholder, and verify it exits nonzero when an e2e assertion fails and cleans up after itself.

## 2. Real OpenCode TUI end-to-end scenarios

- [x] 2.1 Implement a pseudo-terminal TUI harness that creates temporary `HOME` and XDG config with `opencode.json` loading the local package path and `options.authFile` and `options.baseUrl`, creates or selects a session with the sidebar visible, captures rendered output, waits with bounded timeouts and kills processes on cleanup; add a probe test and verify `npm run test:e2e` passes.
- [x] 2.2 Add the valid-key e2e scenario asserting `Blast`, `Blast Pro · kimi-k3`, `unlimited · active`, `last requests` and three request rows with time, model and status; verify `npm run test:e2e` passes with a real `opencode` binary.
- [x] 2.3 Add e2e scenarios for missing key, HTTP 401 and no seats asserting the widget is hidden and the TUI stays alive; verify all three pass and fail if widget output is deliberately forced visible.
- [x] 2.4 Add the network-failure e2e scenario that first loads valid data and then makes the next refresh fail, asserting the old plan and requests remain visible and the error toast appears; verify `npm run test:e2e` passes.
- [x] 2.5 Verify cleanup and timeout behavior by running the e2e suite twice in a row and checking no mock server port or `opencode` child process remains; verify both runs pass.

## 3. Final alpha verification and documentation

- [x] 3.1 Run the complete gate: `npx tsc --noEmit`, `env -u HYAI_API_KEY npm test`, `npm run test:e2e`, `nix flake check`, `nix develop -c npm run test:e2e` and `openspec validate --strict --all`; verify every command passes.
- [x] 3.2 Finish `README.md` with project summary, local `opencode.json` configuration, plugin options, behavior and refresh details, known limitations, unit and e2e commands, supported Nix systems and an acceptance matrix mapping each briefing criterion to its test; verify every documented command exists and succeeds.
- [x] 3.3 Update `docs/testing-strategy.md` if the implemented harness details differ and verify the documented commands match `package.json` and `flake.nix`.

## Workflow follow-up

- Archive this change after all tasks and checks pass.
- Commit the archived change, bean updates and code with jj as Pim Snel.
- Mark the e2e verification epic and final milestone beans completed.
