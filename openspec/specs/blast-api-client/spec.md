# blast-api-client Specification

## Purpose

Resolves HostYourAI Blast credentials and fetches account and recent route request data from the documented Blast API, returning typed results and errors for use by the plugin server and TUI.

## Requirements

### Requirement: API key resolution order

The client SHALL resolve the API key from the plugin `authFile` option first, then the `HYAI_API_KEY` environment variable, then `~/.config/hyai/auth.json`. Auth files SHALL be JSON objects with a non-empty string `api_key` field. Whitespace around keys SHALL be trimmed. Missing, unreadable, malformed or empty sources SHALL be skipped in favor of the next source; when no source yields a key the result SHALL be absent.

#### Scenario: authFile option takes precedence

- **WHEN** the `authFile` option points to a valid file and `HYAI_API_KEY` is also set
- **THEN** the key from the file is used

#### Scenario: Environment fallback

- **WHEN** the `authFile` option is unset and `HYAI_API_KEY` contains a trimmed non-empty key
- **THEN** that environment key is used

#### Scenario: Default auth file fallback

- **WHEN** no explicit option or environment key is usable and `~/.config/hyai/auth.json` contains `api_key`
- **THEN** the key from the default path is used

#### Scenario: Invalid source falls through

- **WHEN** the configured `authFile` is missing or malformed and a later source has a valid key
- **THEN** the later source is used without throwing

#### Scenario: No key available

- **WHEN** all sources are missing, malformed or empty
- **THEN** resolution returns no key and does not throw

### Requirement: Base URL validation

The client SHALL default to `https://hostyourai.com/api/v1`, strip trailing slashes, and accept a `baseUrl` override. HTTPS SHALL be required except for HTTP on `localhost`, `127.0.0.0/8` or `::1`. Malformed URLs and disallowed remote HTTP URLs SHALL produce a `config` error.

#### Scenario: Default and normalized URL

- **WHEN** no base URL is given
- **THEN** requests use `https://hostyourai.com/api/v1`

#### Scenario: Trailing slash normalization

- **WHEN** a base URL ends with one or more slashes
- **THEN** requests use the URL without the trailing slashes

#### Scenario: Localhost HTTP allowed

- **WHEN** the base URL is `http://127.0.0.1:1234` or `http://localhost:1234`
- **THEN** the URL is accepted for local testing

#### Scenario: Remote HTTP rejected

- **WHEN** the base URL uses `http:` on a non-loopback host or is malformed
- **THEN** a `config` error is raised before any request is sent

### Requirement: Account endpoint request and parsing

The client SHALL send `GET <baseUrl>/blast/me` with `Authorization: Bearer <key>`, `Accept: application/json` and redirects disabled, and parse a JSON object containing account fields `kind`, `plan`, `plan_name`, `model`, `unlimited` and `seats`. Each seat SHALL support `tier`, `status`, `models`, `allowance` and `requests_per_minute`. Unknown fields SHALL be tolerated.

#### Scenario: Account data is fetched

- **WHEN** the mock server returns a valid account object
- **THEN** the parsed account contains the plan, plan name, model, unlimited flag and seat fields

#### Scenario: Account shape is malformed

- **WHEN** the response is valid JSON but the body is not an object or `seats` is not an array
- **THEN** a `bad-response` error is raised

### Requirement: Recent requests endpoint request and parsing

The client SHALL send `GET <baseUrl>/route/last?limit=10` with the same authentication and headers and parse a JSON object with a `requests` array. Each request SHALL support `at_ms`, `asked`, `model`, `status` and `chosen_by`.

#### Scenario: Recent requests are fetched

- **WHEN** the mock server returns a valid requests object
- **THEN** the parsed result contains the request list with `at_ms`, `asked`, `model`, `status` and `chosen_by`

#### Scenario: Requests shape is malformed

- **WHEN** `requests` is missing, not an array, or contains entries without numeric `at_ms` or numeric `status` and string `model`
- **THEN** a `bad-response` error is raised

### Requirement: Combined usage fetch and error mapping

The client SHALL provide a combined fetch returning `{ account, requests }`. It SHALL map HTTP 401 to `unauthorized`, other non-2xx statuses to `http` with status, invalid JSON or shape to `bad-response`, and network failures, timeouts or redirects to `network`. The default request deadline SHALL be 15 seconds and cover both request and body reading.

#### Scenario: Combined fetch succeeds

- **WHEN** both endpoints return valid responses
- **THEN** the combined result contains both the account and the requests

#### Scenario: Unauthorized key

- **WHEN** either endpoint returns HTTP 401
- **THEN** an `unauthorized` error is raised and no partial result is returned

#### Scenario: Server error

- **WHEN** an endpoint returns HTTP 500
- **THEN** an `http` error with status 500 is raised

#### Scenario: Invalid JSON

- **WHEN** an endpoint returns a body that is not valid JSON
- **THEN** a `bad-response` error is raised

#### Scenario: Stalled request times out

- **WHEN** an endpoint does not respond or its body stalls beyond the timeout
- **THEN** a `network` error is raised and the promise settles

#### Scenario: Network failure

- **WHEN** fetch rejects with a transport error
- **THEN** a `network` error is raised

### Requirement: Only documented endpoints

The client SHALL send requests only to `/blast/me` and `/route/last?limit=10`. It SHALL NOT call an undocumented dashboard or aggregation endpoint in this PoC.

#### Scenario: No undocumented endpoint requests

- **WHEN** the complete usage fetch runs against a recording mock server
- **THEN** the recorded paths are exactly `/blast/me` and `/route/last` with query `limit=10`
