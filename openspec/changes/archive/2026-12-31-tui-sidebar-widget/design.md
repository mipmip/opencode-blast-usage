# Design

## Context

See `proposal.md` for motivation and `docs/briefing.md` for the product brief. The data layer and server RPC method are implemented by earlier changes. The host does not repaint reactive plugin updates reliably, so the widget must follow the reference plugin's snapshot and remount approach.

## Goals / Non-Goals

**Goals:**

- Match the compact sidebar example from the briefing.
- Keep the widget stateless and at a fixed height.
- Hide safely when there is no key or no data to show, keep data on transient failures and show one toast per failure episode.

**Non-Goals:**

- Adding user settings or progress bars.
- Reading the auth file in the TUI.
- Changing the RPC contract or data layer.

## Decisions

### Stateless snapshot and remount

Keep widget state (`last` snapshot, generation counter, toast dedupe state) in the `setup` closure outside Solid. The rendered component receives an immutable snapshot prop. On every state change, dispose the previous `ctx.ui.slot` claim and create a new claim for `sidebar.content` with a fresh render closure. This produces a fresh initial paint and avoids reliance on reactive host repaint.

Alternative considered: Solid signals inside the component. Rejected because the host may not repaint plugin signal updates.

### Layout and formatting

Render a fixed set of rows for every visible state: header `● Blast`, plan and model line with ` · `, unlimited and first-seat status line with ` · `, a blank spacer, `last requests`, and three request rows. Missing requests use blank placeholder rows so height never changes. Strip a leading `provider/` prefix from model names. Sort requests by `at_ms` descending and show at most three, formatted as local `HH:MM` time, model and status. Keep formatting in pure helpers so unit tests can cover them without the TUI runtime.

### Refresh and failure model

On mount, immediately request `getUsage` through the RPC client, passing a `baseUrl` option in the input when configured. Repeat every 300,000 ms. Use a generation counter so late responses from older refreshes are ignored. Cleanup increments the generation, clears the interval and disposes the widget claim.

If the RPC reports `no-key`, `unauthorized` or a successful account has no seats, hide the widget. For other errors, keep the last successful data visible, leave the interval running and show an error toast with the error variant and title `Blast`. Deduplicate identical toast messages until a refresh succeeds. If an error occurs before any data exists, show the widget with a red dot and a short error line at the same fixed height.

Transient `rpc.unavailable` failures during startup may retry with short bounded delays before falling into the normal error path, matching the reference plugin's handling of server startup races.

### Theme colors

Use the TUI theme tokens for the dot: green feedback success for healthy data, muted text for loading, and error feedback for an error without data. The toast uses the error variant and a short duration.

## Risks / Trade-offs

- Remounts can flicker if triggered too often -> remount only on completed refreshes or state transitions, never on every tick.
- Time display depends on the user's timezone -> tests set a fixed `TZ` and compare local `HH:MM` output.
- RPC startup race can appear as an error in the TUI -> bounded retry for `rpc.unavailable` and component tests for the path.
