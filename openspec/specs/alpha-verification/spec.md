# alpha-verification Specification

## Purpose

Defines the offline unit verification, loopback mock API, real OpenCode TUI end-to-end scenarios, Nix verification and alpha documentation that prove the Blast usage PoC meets its acceptance criteria.

## Requirements

### Requirement: Offline unit verification

The project SHALL provide `npm test` that runs unit and component tests without network access or real API keys, mocks `fetch`, uses temporary files for auth data, covers the data layer, RPC server and widget behavior, and exits nonzero when any assertion fails.

#### Scenario: Unit tests pass offline

- **WHEN** `env -u HYAI_API_KEY npm test` runs with no network access
- **THEN** the suite exits successfully without contacting the real Blast API

#### Scenario: Failing test fails the command

- **WHEN** a unit test assertion fails
- **THEN** `npm test` exits with a nonzero status

### Requirement: Loopback mock Blast API harness

The end-to-end harness SHALL start a mock Blast API server on `127.0.0.1` with an ephemeral port. It SHALL serve `/blast/me` and `/route/last` with deterministic fixtures, record request paths, query strings and authorization headers, and support configurable 401, 500, invalid JSON, delayed and dropped responses. It SHALL close the server and remove temporary state after each test.

#### Scenario: Mock server serves fixtures

- **WHEN** a test starts the mock server with a valid account and request fixture
- **THEN** `/blast/me` and `/route/last?limit=10` return those fixtures and the recorded requests include the bearer header and limit query

#### Scenario: Mock server failure modes

- **WHEN** a test selects 401, 500, invalid JSON or a dropped connection
- **THEN** the mock server behaves accordingly and cleanup still succeeds

### Requirement: Real OpenCode TUI end-to-end harness

The end-to-end suite SHALL launch the real `opencode` v2 TUI in a pseudo terminal with temporary `HOME` and XDG configuration, loading the local plugin package through `opencode.json` with `options.authFile` and `options.baseUrl`. It SHALL navigate to a session with the sidebar visible, capture rendered output, use bounded waits, terminate processes in cleanup and exit nonzero on failure.

#### Scenario: Temporary configuration isolates the run

- **WHEN** the end-to-end suite starts
- **THEN** OpenCode uses a temporary home and config directory, not the user's real configuration or auth files

#### Scenario: TUI process and mock server are cleaned up

- **WHEN** a test passes or fails
- **THEN** the TUI process, mock server and temporary directories are removed

### Requirement: Valid key end-to-end scenario

The end-to-end suite SHALL prove that a temporary valid `hyai-rt-` auth file shows the active plan, model, first seat status and last three requests in the real OpenCode TUI sidebar.

#### Scenario: Sidebar displays Blast usage

- **WHEN** the mock API returns `Blast Pro`, model `moonshot/kimi-k3`, `unlimited: true`, first seat status `active` and three requests
- **THEN** the rendered TUI output contains `Blast`, `Blast Pro · kimi-k3`, `unlimited · active`, `last requests` and three request rows with `HH:MM`, model and status

### Requirement: Hidden widget end-to-end scenarios

The end-to-end suite SHALL prove that the widget is hidden and OpenCode stays alive without a crash when the auth key is missing, when the mock API returns HTTP 401, and when the account has no seats.

#### Scenario: Missing key hides widget

- **WHEN** no auth file or environment key exists and the TUI starts
- **THEN** the widget strings are absent from the rendered output and the process remains running

#### Scenario: HTTP 401 hides widget

- **WHEN** the mock API returns HTTP 401 for the account request
- **THEN** the widget strings are absent and the process remains running without a crash

#### Scenario: No seats hides widget

- **WHEN** the mock account has an empty `seats` list
- **THEN** the widget strings are absent and the process remains running

### Requirement: Network error end-to-end scenario

The end-to-end suite SHALL prove that a network failure after an initial successful load keeps the last known data visible and shows an error toast in the real OpenCode TUI.

#### Scenario: Failure retains last data and shows toast

- **WHEN** the mock API serves a valid response, then drops or times out a later refresh
- **THEN** the previously rendered plan, model and requests remain visible and an error toast message appears

### Requirement: Nix and documentation verification

The README SHALL document local installation, `opencode.json` configuration, plugin options, behavior, limitations, unit and end-to-end commands and the acceptance matrix. `npm run test:e2e` SHALL run from the Nix dev shell, and `nix flake check` SHALL run type checking and offline unit tests.

#### Scenario: End-to-end suite runs in the dev shell

- **WHEN** `nix develop -c npm run test:e2e` runs
- **THEN** the suite launches the real TUI with the dev shell `opencode` and exits successfully

#### Scenario: Nix flake check remains offline

- **WHEN** `nix flake check` runs
- **THEN** type checking and the offline unit suite pass without network access

#### Scenario: Documented installation works

- **WHEN** the README local plugin configuration is applied in a temporary OpenCode config
- **THEN** OpenCode loads the package by its local path and runs the plugin
