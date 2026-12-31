# Proposal

## Why

The sidebar widget needs a tested data layer that resolves the HostYourAI Blast API key and fetches the active plan and recent route requests. The data layer must handle missing credentials, HTTP errors, malformed responses and stalled requests without crashing the plugin.

## What Changes

- Add key resolution for the plugin `authFile` option, the `HYAI_API_KEY` environment variable and the default `~/.config/hyai/auth.json` file.
- Add a typed client for `GET /blast/me` and `GET /route/last?limit=10` against a configurable base URL with secure URL validation, bearer authentication, request timeouts and typed errors.
- Keep account and recent-request fetching separated so a future aggregation endpoint can be added without breaking current consumers.
- Add offline unit tests with mocked `fetch` and temporary auth files, and document key resolution, configuration and errors.

Out of scope: the undocumented 7-day dashboard endpoint, writing tokens, costs or sessions to the API, the RPC server plugin, the TUI widget and a public npm release.

## Capabilities

### New Capabilities

- `blast-api-client`: credential resolution, typed Blast API requests, response parsing, timeout handling and error taxonomy.

### Modified Capabilities

None.

## Impact

Affected files are `src/usage.ts`, `test/usage.test.js` and the API and configuration sections of `README.md`. The client relies on global `fetch` and Node.js built-in modules only; tests use mocked fetch and temporary files.
