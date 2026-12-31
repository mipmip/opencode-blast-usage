# Proposal

## Why

The PoC must show the active Blast plan and recent usage in the OpenCode v2 TUI sidebar. The TUI entry needs a compact, stateless widget with reliable refresh, safe hiding when credentials are missing or rejected, and non-destructive failure handling.

## What Changes

- Add the TUI plugin entry in `src/tui.tsx` using `@opencode/plugin/tui` and `@jsxImportSource @opentui/solid`.
- Render a compact sidebar widget in the `sidebar.content` slot with the colored header dot, plan and model line, unlimited and seat status line, and the last three requests.
- Implement mount-time and five-minute refresh through the `getUsage` RPC method, stateless snapshots with slot remounting, cleanup, stale-response rejection and error toasts that keep the last known data.
- Hide the widget for missing keys, HTTP 401 and accounts without seats.
- Add offline formatting and component tests and document the widget behavior.

Out of scope: the undocumented 7-day dashboard endpoint, settings UI, progress bars or quota limits, writing usage data, a public npm release and Nix distribution packaging.

## Capabilities

### New Capabilities

- `tui-sidebar-widget`: sidebar widget content, formatting, visibility, status colors, refresh lifecycle, remounting and failure toasts.

### Modified Capabilities

None.

## Impact

Affected files are `src/tui.tsx`, optional pure formatting helpers such as `src/format.ts`, unit tests for formatting and widget state, and the TUI and limitations sections of `README.md`. The widget depends on the RPC contract and must not fetch the API directly or handle the API key.
