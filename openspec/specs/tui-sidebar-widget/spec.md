# tui-sidebar-widget Specification

## Purpose

Renders the active HostYourAI Blast plan, seat state and recent requests as a compact, stateless sidebar widget in the OpenCode v2 TUI with periodic refresh, safe hiding and error toasts.

## Requirements

### Requirement: TUI plugin entry and sidebar slot

The TUI entry SHALL default-export `Plugin.define` from `@opencode/plugin/tui` with id `opencode-blast-usage` and JSX import source `@opentui/solid`. Setup SHALL place the widget in the `sidebar.content` slot with `append` and SHALL dispose the slot claim on cleanup. Plugin options SHALL be limited to `authFile` and `baseUrl`; the TUI SHALL NOT have a settings UI or read the API key.

#### Scenario: Widget mounts in the sidebar slot

- **WHEN** TUI setup runs with a fake plugin context
- **THEN** `ctx.ui.slot` is called with `append: "sidebar.content"` and a render function

#### Scenario: Cleanup disposes the widget

- **WHEN** the cleanup function returned by setup is called
- **THEN** the active slot claim is disposed and refresh work stops

### Requirement: Widget layout and labels

For a visible loaded state the widget SHALL show a header with a dot and `Blast`, a line with `plan_name` and model separated by ` · `, a line with `unlimited` and the first seat status separated by ` · `, and a `last requests` label. Missing string values SHALL not crash the widget.

#### Scenario: Loaded widget matches the compact layout

- **WHEN** the account is `Blast Pro` with model `moonshot/kimi-k3`, `unlimited: true`, first seat status `active`, and three recent requests
- **THEN** the widget shows `Blast`, `Blast Pro · kimi-k3` and `unlimited · active`

### Requirement: Request rows and fixed height

The widget SHALL render exactly three request rows in every visible state, using blank placeholders when fewer requests exist. Each row SHALL show local time `HH:MM`, model and numeric status. Rows SHALL use the three requests with the highest `at_ms` values, newest first.

#### Scenario: Only the newest three requests are shown

- **WHEN** the API returns more than three requests in arbitrary order
- **THEN** exactly the three with the highest `at_ms` values are shown, newest first

#### Scenario: Request rows show time, model and status

- **WHEN** a rendered request has a fixture timestamp, model and status
- **THEN** its row contains the local `HH:MM` time, the model name and the numeric status

#### Scenario: Missing request rows keep fixed height

- **WHEN** the API returns fewer than three requests
- **THEN** the widget still renders three request rows with blank placeholders for the missing entries

### Requirement: Provider prefix stripping

Model names SHALL have a leading `provider/` prefix removed before display on the plan and model line and in request rows.

#### Scenario: Provider prefix stripped

- **WHEN** a model or request model is `provider/model-name`
- **THEN** the widget displays `model-name`

### Requirement: Widget visibility and header dot

The widget SHALL be hidden when there is no key, when the RPC reports HTTP 401 unauthorized, or when the account has no seats. The header dot SHALL be green when healthy data is shown, grey while loading, and red for an error without data.

#### Scenario: No key hides the widget

- **WHEN** the `getUsage` RPC returns `no-key`
- **THEN** the slot claim is removed and no widget is rendered

#### Scenario: HTTP 401 hides the widget

- **WHEN** the `getUsage` RPC returns `unauthorized`
- **THEN** the slot claim is removed and the plugin does not crash

#### Scenario: No seats hides the widget

- **WHEN** the account has an empty or absent `seats` list
- **THEN** the widget is removed without rendering plan lines

#### Scenario: Loading shows grey dot

- **WHEN** the widget first mounts and the initial request is still pending
- **THEN** the visible header dot uses the grey or muted theme color

#### Scenario: Error without data shows red dot

- **WHEN** a refresh fails before any successful data exists
- **THEN** the visible header dot uses the error theme color and a short error line is shown

### Requirement: Refresh lifecycle and remounting

The widget SHALL request usage on mount and every five minutes (300,000 ms). State SHALL live outside Solid as snapshots and the sidebar slot claim SHALL be remounted on each completed refresh or state transition. Responses from stale requests SHALL be ignored. Cleanup SHALL stop timers and dispose the claim.

#### Scenario: Refresh on mount and interval

- **WHEN** setup runs and fake time advances by 300,000 ms
- **THEN** `getUsage` has been called once on mount and once for the interval

#### Scenario: Stale response is ignored

- **WHEN** an older request resolves after a newer request has already applied
- **THEN** the widget keeps the newer snapshot

#### Scenario: New data causes remount

- **WHEN** a refresh returns new usage data
- **THEN** the previous slot claim is disposed and a new sidebar slot claim is created

### Requirement: Failure toasts and last data retention

For refresh failures other than `no-key`, `unauthorized` or missing seats, the widget SHALL keep the last successful data visible when one exists, keep refreshing, and show an error toast through `ctx.ui.toast.show` with title `Blast`. Repeated identical failure messages SHALL NOT repeat the toast until a refresh succeeds. If no data exists the error state keeps the fixed widget height.

#### Scenario: Network error retains data and shows toast

- **WHEN** an initial refresh succeeds and a later refresh returns a `network` RPC error
- **THEN** the last known plan and requests remain rendered and `ctx.ui.toast.show` is called with the error message

#### Scenario: Repeated failure does not spam toasts

- **WHEN** two consecutive refreshes fail with the same message
- **THEN** only one toast is shown until a later refresh succeeds

#### Scenario: Recovery clears failure state

- **WHEN** a refresh succeeds after a failure
- **THEN** the latest data is shown and a later failure can show a fresh toast
