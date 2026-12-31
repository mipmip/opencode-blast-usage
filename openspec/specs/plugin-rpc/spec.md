# plugin-rpc Specification

## Purpose

Exposes the server-side OpenCode plugin entry that resolves HostYourAI Blast credentials and serves typed account and recent-request usage through an RPC method for the TUI widget.

## Requirements

### Requirement: Server plugin entry

The server entry SHALL default-export `Plugin.define` from `@opencode/plugin` with id `opencode-blast-usage`. Its setup SHALL register the `getUsage` RPC method through `ctx.rpc.register` and return a cleanup that disposes the registration. Plugin options `authFile` and `baseUrl` SHALL be read when they are non-empty strings and ignored otherwise.

#### Scenario: Setup registers RPC and returns cleanup

- **WHEN** the server plugin setup runs with a fake plugin context
- **THEN** `ctx.rpc.register` is called once with the RPC definition and the returned cleanup disposes that registration

#### Scenario: Non-string options are ignored

- **WHEN** plugin options contain non-string `authFile` or `baseUrl` values
- **THEN** setup still registers the RPC method and falls back to defaults

### Requirement: getUsage RPC contract

The RPC schema SHALL use `Rpc.define` with id `opencode-blast-usage`, method `getUsage`, an input object with optional string `baseUrl` and no additional properties, an output matching `{ account, requests }`, and error entries for `no-key`, `config`, `unauthorized`, `bad-response`, `network` and `http`.

#### Scenario: Contract exposes method and errors

- **WHEN** the exported RPC definition is inspected
- **THEN** it contains the `getUsage` method, the optional `baseUrl` input and all six error kinds

#### Scenario: Successful call returns usage

- **WHEN** the handler runs with a valid key and both mock endpoints return valid data
- **THEN** it returns the account and recent requests

#### Scenario: Caller base URL overrides plugin option

- **WHEN** the RPC input contains a `baseUrl` and the plugin option also has a `baseUrl`
- **THEN** the data layer requests use the input `baseUrl`

### Requirement: Server error mapping

The `getUsage` handler SHALL return `no-key` when no credential can be resolved, map each `UsageError` kind to the matching RPC error, preserve HTTP status when present, and map unexpected exceptions to a `network` error without throwing.

#### Scenario: Missing key maps to no-key

- **WHEN** no auth file or environment key exists
- **THEN** the handler returns the `no-key` RPC error and sends no HTTP request

#### Scenario: Unauthorized key maps to unauthorized

- **WHEN** the Blast API returns HTTP 401
- **THEN** the handler returns the `unauthorized` RPC error

#### Scenario: Other errors map by kind

- **WHEN** the data layer raises `config`, `bad-response`, `http` or `network`
- **THEN** the handler returns the matching RPC error with its message and optional status

#### Scenario: Unexpected exception does not escape

- **WHEN** the data layer throws a non-usage exception
- **THEN** the handler returns a `network` RPC error instead of throwing

### Requirement: Credential isolation

The server handler SHALL keep the API key inside the server. RPC input, successful output and error payloads SHALL NOT contain the API key or auth file contents.

#### Scenario: Key is absent from RPC results

- **WHEN** the handler succeeds or fails with a real-looking key such as `hyai-rt-test-secret`
- **THEN** the serialized output or error does not contain that key
