# Tasks

## 1. Formatting and view model

- [x] 1.1 Add pure formatting helpers for provider prefix stripping, local `HH:MM` time, newest-three request selection, seat status lookup and fixed-row widget view data; add unit tests with a fixed `TZ` covering ordering, prefixes, times, fewer than three requests and missing fields; verify `npm test` passes offline.
- [x] 1.2 Add unit tests for widget visibility states and header dot state mapping covering loading, healthy data, error without data, no key, 401 and no seats; verify the constants and helpers match the tests.

## 2. TUI plugin and refresh behavior

- [x] 2.1 Implement `src/tui.tsx` with `Plugin.define`, `@jsxImportSource @opentui/solid`, the stateless widget component, `ctx.ui.slot` append to `sidebar.content` and cleanup disposal; add component tests with a fake context asserting mount, fixed-height render and cleanup; verify `npx tsc --noEmit` and `npm test` pass.
- [x] 2.2 Implement mount-time refresh, the 300,000 ms interval, `getUsage` RPC calls with optional `baseUrl`, generation-based stale-response rejection and snapshot remounting; add tests with fake timers and a fake RPC client covering mount, interval, stale responses and remount; verify `npm test` passes.
- [x] 2.3 Implement failure handling: hide on `no-key`, `unauthorized` and no seats; keep last data on other errors; show one `Blast` error toast per failure episode via `ctx.ui.toast.show`; show red-dot error state without data; recover on success; add tests for every path including bounded `rpc.unavailable` retry; verify `env -u HYAI_API_KEY npm test` passes.

## 3. Documentation and verification

- [x] 3.1 Update `README.md` with the sidebar widget example, options `authFile` and `baseUrl`, refresh interval, hidden states, toast behavior and known limitations; verify the documented layout matches the formatting tests.
- [x] 3.2 Run the change gate: `npx tsc --noEmit`, `env -u HYAI_API_KEY npm test`, `npm run test:e2e` and `openspec validate --strict --change tui-sidebar-widget`; verify all pass.

## Workflow follow-up

- Archive this change after all tasks and checks pass.
- Commit the archived change, bean updates and code with jj as Pim Snel.
- Mark the TUI widget epic bean completed and update the milestone bean status.
