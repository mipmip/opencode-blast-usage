# Proposal

## Why

The TUI widget cannot access the user's Blast credential safely on its own. A server-side OpenCode plugin is needed to resolve the key, call the Blast API and expose the result through a typed RPC method.

## What Changes

- Add the `getUsage` RPC contract in `src/rpc.ts` with input, output and error schemas.
- Implement the server plugin entry in `src/index.ts` with `Plugin.define`, plugin options `authFile` and `baseUrl`, credential resolution through the data layer, error mapping and registration cleanup.
- Ensure the API key stays server-side and never appears in RPC input, output or error payloads.
- Add offline tests for the RPC contract and server handler, and document the server behavior.

Out of scope: TUI rendering, the sidebar widget, the undocumented 7-day dashboard endpoint, a public npm release and Nix distribution packaging.

## Capabilities

### New Capabilities

- `plugin-rpc`: server plugin registration, `getUsage` RPC contract, credential isolation and error mapping.

### Modified Capabilities

None.

## Impact

Affected files are `src/rpc.ts`, `src/index.ts`, `test/rpc.test.js` or additions to the unit tests, and the server and RPC sections of `README.md`. The server plugin depends on `@opencode/plugin` and `@opencode/plugin/rpc` and reuses `src/usage.ts`.
