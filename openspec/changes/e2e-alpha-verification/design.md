# Design

## Context

See `proposal.md` for motivation and `docs/briefing.md` for the acceptance criteria. Product code, the server RPC and the TUI widget exist after earlier changes. Unit tests cover their pure and component behavior; this change proves the assembled plugin inside the real OpenCode TUI.

## Goals / Non-Goals

**Goals:**

- Prove every acceptance criterion with a deterministic, local-only test.
- Keep the e2e suite maintainable and safe for the user's real config.
- Make verification commands obvious in the README and Nix dev shell.

**Non-Goals:**

- Testing against the live HostYourAI service.
- Testing the undocumented 7-day dashboard.
- Distribution packaging or publishing.

## Decisions

### Mock API server

Implement a small Node HTTP server bound to `127.0.0.1` on port `0`. It serves `/blast/me` and `/route/last` from fixture builders, records path, query and authorization header, and can be switched per test to return 401, 500, invalid JSON, slow responses or connection resets. A valid key is a fake `hyai-rt-test-...` string written to a temporary auth file. Each test closes the server and removes temporary directories.

### Real TUI harness

Create a temporary `HOME` and XDG config directory with an `opencode.json` that loads the local package by absolute path and sets `options.authFile` and `options.baseUrl`. Use the real `opencode` binary, under a pseudo terminal so the TUI renders, with a bounded terminal size and timeout. Create or select a session so the sidebar is visible, capture terminal output and assert the visible strings. Add a dev dependency such as `node-pty` only if the `script` utility or Node streams cannot provide a reliable pseudo terminal in the Nix dev shell. Always terminate the TUI and clean up in `finally` blocks.

### End-to-end assertions

Assert rendered text rather than exact layout spacing: header `Blast`, plan and stripped model, `unlimited` with first seat status, `last requests`, and the three request rows with time, model and status. For hidden states assert the widget strings are absent and the process stays alive. For network failure after a successful load, assert the old values remain and the toast message renders in captured output within the toast duration.

### Commands and Nix verification

`npm test` runs only offline unit and component tests. `npm run test:e2e` runs the real TUI suite and requires `opencode` on `PATH`, which the Nix dev shell provides. `nix flake check` continues to run type checking and the offline unit suite because it must work in a sandbox; the README documents `nix develop -c npm run test:e2e` for the real TUI proof.

## Risks / Trade-offs

- Real TUI startup timing can make e2e tests flaky -> wait for rendered text with bounded polling, use generous but finite timeouts and capture diagnostics on failure.
- OpenCode may fail without provider credentials -> configure only the local plugin and use a temporary config that starts the TUI without requiring a model call; verify this in the first probe test.
- Pseudo-terminal dependencies can be awkward under Nix -> prefer a small harness using the dev shell's `script`/PTY support or a pure JS pty package tested in `nix develop`.
- Toast visibility depends on timing -> use the fixture failure immediately after a successful load and poll for the message before the toast duration expires.
