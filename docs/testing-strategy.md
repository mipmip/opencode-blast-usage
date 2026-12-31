# Testing strategy

## Test layers

### Unit tests: `npm test`

These tests run offline with no network access and no real API key. Use mocked `fetch` and temporary directories or files for auth data. They cover:

- API key resolution order: `authFile` option, then `HYAI_API_KEY`, then `~/.config/hyai/auth.json`; whitespace handling, missing or malformed files, empty values, and the no-key error.
- Base URL validation: default URL, trailing slash normalization, localhost HTTP allowance, rejection of remote HTTP and malformed URLs.
- `/blast/me` and `/route/last?limit=10` requests: method, headers, bearer token, query string, redirects disabled, response parsing, missing fields and malformed JSON.
- Error mapping for 401, other non-2xx, network refusal, timeout, stalled body reads and invalid response shapes.
- Server plugin RPC schema, handler success and error mapping, baseUrl override, cleanup and credential isolation.
- Widget formatting and state logic: provider prefix stripping, `HH:MM` time formatting, newest-first selection of three requests, hide rules for no key, 401 and no seats, fixed-height view model, refresh timer, stale response rejection, toast deduplication and cleanup.

The unit suite must finish with no outbound connections. Verify it also passes with `env -u HYAI_API_KEY npm test`.

### Component and integration tests

These may live in the unit suite with a fake plugin context and fake RPC client. They cover:

- Server entry registration and disposal with a mock plugin context.
- TUI entry mounting the sidebar slot, remounting on new snapshots, hiding the widget on no-key and 401, keeping the last data on error, showing a toast, refreshing every five minutes and cleaning up timers and slot claims.

### End-to-end tests: `npm run test:e2e`

The end-to-end suite runs the real `opencode` v2 binary from the dev shell and the local plugin package. It must not touch real user configuration or the real HostYourAI API.

Harness requirements:

- Start a local mock Blast API server on loopback, using an ephemeral port.
- Cover both `/blast/me` and `/route/last?limit=10` with deterministic fixtures and configurable failures: missing key, HTTP 401, other HTTP errors, delayed or dropped connections, and invalid JSON.
- Create a temporary `HOME` and XDG config directories with an `opencode.json` that loads the local package by path and passes `options.authFile` and `options.baseUrl` pointing at temporary data and the mock server. The child environment is sanitized so inherited OpenCode and HostYourAI settings do not leak into the test.
- Launch the real OpenCode TUI inside a tmux session that provides the pseudo terminal, wait for the home prompt, create a session so the sidebar is visible, and capture rendered pane output.
- Use bounded timeouts for every wait, terminate the tmux server and child processes reliably, and mark the run failed if a process survives cleanup.
- The suite must fail with a nonzero exit status when any assertion fails.

Required end-to-end scenarios:

1. Valid key: the sidebar shows the header, `Blast Pro`, the model without provider prefix, `unlimited` with the first seat status, and the last three requests with `HH:MM`, model and status, and the mock records bearer authentication on both documented endpoints.
2. Refresh and network failure: a short `OPENCODE_BLAST_REFRESH_MS` test interval proves updated account data is rendered, then a network failure keeps the last known data visible and shows an error toast.
3. Missing key: the widget is hidden and the TUI remains alive without a crash.
4. HTTP 401: the widget is hidden and the TUI remains alive without a crash.
5. No seats: the widget is hidden and the TUI remains alive.

The five-minute default refresh interval, remounting, stale-response rejection and cleanup are proven deterministically in component tests with fake timers. The end-to-end suite uses `OPENCODE_BLAST_REFRESH_MS` only to shorten the interval for the refresh and network-error scenario; the plugin options remain limited to `authFile` and `baseUrl`.

## Acceptance matrix

| Criterion | Proven by |
| --------- | --------- |
| `npm test` succeeds without network | Unit suite, run with `env -u HYAI_API_KEY` |
| Valid `hyai-rt-` key shows plan, model and requests in a real OpenCode TUI | E2E valid-key scenario |
| No key or HTTP 401 hides the widget without a crash | E2E missing-key and HTTP 401 scenarios |
| Network error keeps the last data and shows a toast | E2E refresh and network-error scenario |
| `npx tsc --noEmit` succeeds with strict TypeScript | Typecheck command and Nix flake check |

## Nix verification

- `nix flake check` runs type checking and the offline unit suite for every supported system.
- `nix develop -c npm run test:e2e` runs the real TUI end-to-end suite with `opencode` and `tmux` from the dev shell.
- `nix develop -c npx tsc --noEmit` and `nix develop -c npm test` must match the host results.
