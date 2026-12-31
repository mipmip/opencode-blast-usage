# Design

## Context

See `proposal.md` for the motivation and `docs/briefing.md` for the product brief. This change implements `src/usage.ts` before the server RPC entry and the TUI widget exist. The API is read-only and uses bearer tokens.

## Goals / Non-Goals

**Goals:**

- Resolve credentials with a clear precedence and no crashes on missing or malformed files.
- Fetch both documented endpoints and validate their basic shapes.
- Map every failure to a typed error that the server and TUI can handle safely.
- Keep endpoint code separable for a future aggregation endpoint.

**Non-Goals:**

- Reverse engineering undocumented endpoints.
- Persisting usage data or writing anything to the API.
- Rendering or RPC concerns.

## Decisions

### Key resolution

`resolveApiKey(options)` tries sources in order: `options.authFile` (a path to JSON containing `api_key`), `process.env.HYAI_API_KEY`, then `~/.config/hyai/auth.json`. A source that is missing, unreadable, malformed or yields an empty key is skipped and the next source is tried. The result includes the trimmed key and its source for diagnostics. The default path uses the home directory; allow injecting the home directory or environment for tests so tests never touch real user files. If no source yields a key, return `undefined` and let the server map it to `no-key`.

Alternative considered: fail immediately when an explicit `authFile` is missing. Falling through matches the briefing's search order and keeps `blast run opencode` usable when an option path is stale.

### Base URL and security

Default base URL is `https://hostyourai.com/api/v1`. Strip trailing slashes. Accept an override from options or request input. Require `https:` except for `http:` on `localhost`, `127.0.0.0/8` or `::1`, because `baseUrl` exists for local mock testing and the bearer token must never travel in clear text to a remote host. Reject malformed URLs with a `config` usage error. Use `redirect: "error"` on fetches.

### HTTP and timeout behavior

Use global `fetch` with `GET`, `Authorization: Bearer <key>`, `Accept: application/json` and a hard deadline (default 15,000 ms) covering both the request and the body read. Use a plain timer wrapper around fetch and `response.json()` so a stalled runtime still settles. Both endpoints are fetched for a combined result; if either fails, the whole result fails with the typed error. HTTP 401 maps to `unauthorized`, other non-OK statuses map to `http` with status, invalid JSON or shape maps to `bad-response`, and transport failures or timeouts map to `network`.

### Endpoint parsing and extensibility

Expose per-endpoint functions internally, `fetchAccount` and `fetchRecentRequests`, plus `fetchBlastUsage` that returns `{ account, requests }`. Types keep known fields (`kind`, `plan`, `plan_name`, `model`, `unlimited`, `seats`; request `at_ms`, `asked`, `model`, `status`, `chosen_by`) and tolerate extra fields. The combined result has no aggregate field yet; adding one later only extends the result and fetcher, not the account or request behavior. Outbound requests are limited to `/blast/me` and `/route/last?limit=10`.

## Risks / Trade-offs

- Skipping an invalid `authFile` could hide a typo until no key is found -> return the source in the resolved result and keep errors clear in the server layer.
- A shared timeout can abort a slow valid response -> 15 seconds is generous and configurable through `timeoutMs` for tests.
- API responses may add fields -> parse known fields and ignore unknown fields while rejecting clearly malformed shapes.
