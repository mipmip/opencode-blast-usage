# Design

## Context

See `proposal.md` for motivation and `docs/briefing.md` for the brief. The data layer in `src/usage.ts` already resolves keys and fetches both endpoints. The TUI plugin will use the RPC schema to request usage without ever handling the API key.

## Goals / Non-Goals

**Goals:**

- Register a typed RPC method from the server plugin entry.
- Resolve the API key and base URL on the server for every call so key-file changes are picked up.
- Return typed errors that let the TUI hide the widget for missing keys and 401 responses and show toasts for other failures.

**Non-Goals:**

- Caching usage on the server.
- Passing credentials to the TUI.
- Adding endpoints beyond the two documented ones.

## Decisions

### RPC schema

Use `Rpc.define` from `@opencode/plugin/rpc` with id `opencode-blast-usage` and method `getUsage`. Input accepts an optional `baseUrl` string with `additionalProperties: false`. Output describes the combined `{ account, requests }` shape. Errors declare `no-key`, `config`, `unauthorized`, `bad-response`, `network` and `http`, each with at least a string `message` and optional numeric `status`.

Alternative considered: register a raw function without a schema. Rejected because the briefing explicitly requires an RPC schema and typed client use.

### Server entry

`src/index.ts` default-exports `Plugin.define({ id: "opencode-blast-usage", setup })` from `@opencode/plugin`. Setup casts `ctx.options` safely, reads string options `authFile` and `baseUrl`, registers `getUsage` with `ctx.rpc.register`, and returns a cleanup that disposes the registration. The handler resolves the key per call through `resolveApiKey`, returns `context.error("no-key", ...)` when none is found, computes the effective base URL from RPC input overriding the plugin option, calls `fetchBlastUsage`, and maps `UsageError` kinds to matching RPC errors. Unexpected errors map to the `network` error with their message. The handler never throws.

### Credential isolation

The API key is resolved inside the server handler and passed only to `fetchBlastUsage`. Neither RPC input nor output nor error details contain the key or auth file contents. Tests assert the key string is absent from serialized handler results and errors.

## Risks / Trade-offs

- OpenCode may load the server entry before an auth file exists -> resolve the key on every call instead of caching at setup.
- RPC context error helper shape may vary between SDK versions -> keep error payloads minimal (`message`, optional `status`) and verify against `@opencode/plugin` types in typecheck.
- Multiple plugin instances could register the same RPC id -> cleanup must dispose the registration and tests must assert disposal is called.
