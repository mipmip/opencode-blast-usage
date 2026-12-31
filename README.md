# opencode-blast-usage

An OpenCode v2 plugin that shows the active HostYourAI Blast plan, seat state and recent requests in the TUI sidebar. This repository contains the PoC and alpha base.

## Status

All milestones and epics are implemented, tested and archived. The PoC is ready as an alpha base for later development.

## Install locally

Add the local package path to `opencode.json` or `opencode.jsonc`:

```json
{
  "plugins": [
    {
      "package": "/absolute/path/to/opencode-blast-usage",
      "options": {
        "authFile": "~/.config/hyai/auth.json",
        "baseUrl": "https://hostyourai.com/api/v1"
      }
    }
  ]
}
```

`authFile` and `baseUrl` are optional. Without `authFile` the plugin checks `HYAI_API_KEY` and then `~/.config/hyai/auth.json`.

## API key and endpoints

The key is resolved in this order:

1. plugin option `authFile`, a path to a JSON file with an `api_key` field
2. environment variable `HYAI_API_KEY`
3. `~/.config/hyai/auth.json`

Keys are trimmed. Missing, unreadable, malformed or empty sources are skipped and the next source is tried. `baseUrl` defaults to `https://hostyourai.com/api/v1`; HTTP is allowed only for localhost, `127.0.0.0/8` and `::1` so the bearer token never travels in clear text.

The client calls two documented endpoints with `Authorization: Bearer <key>`:

- `GET /blast/me` for the account, plan, model, unlimited flag and seats
- `GET /route/last?limit=10` for the recent requests

Errors are typed as `no-key`, `config`, `unauthorized` (HTTP 401), `http` (other non-2xx), `bad-response` (invalid JSON or shape) and `network` (transport failure, timeout or redirect). Requests have a 15 second deadline covering both request and body read. The undocumented 7-day dashboard endpoint is not called.

## Server RPC

The server entry registers the `getUsage` method on the `opencode-blast-usage` RPC id through `ctx.rpc.register`. It resolves the key per call, accepts an optional `baseUrl` input override, returns `{ account, requests }` on success and maps failures to the six RPC error kinds. The API key stays on the server and is never included in RPC input, output or error payloads.

## Sidebar widget

```
● Blast
Blast Pro · Kimi K3
unlimited · active

last requests
14:02  kimi-k3    200
13:58  kimi-k3    200
13:51  deepseek  200
```

The widget is a compact, stateless sidebar widget with a fixed height. Provider prefixes are stripped from model names. It refreshes on mount and every 5 minutes, remounts its slot on each new snapshot and ignores stale responses. The dot is green for healthy data, grey while loading and red for an error without data.

The widget hides when no key is available, when the API rejects the key with HTTP 401, or when the account has no seats. Other refresh failures keep the last known data visible and show one `Blast` error toast per failure episode until a refresh succeeds.

## Development

```sh
nix develop
npm install
npx tsc --noEmit
npm test
npm run test:e2e
nix flake check
```

The Nix flake uses plain Nix without `flake-utils` and supports `x86_64-linux`, `aarch64-linux` and `aarch64-darwin`. The dev shell provides Node.js 24 with npm, `opencode`, git and `tmux` for the end-to-end harness.

`npm test` runs the offline unit and component suite with mocked fetch. `npm run test:e2e` starts a loopback mock Blast API and runs the real OpenCode TUI in tmux with temporary `HOME` and XDG directories. The end-to-end suite uses `OPENCODE_BLAST_REFRESH_MS` to shorten the refresh interval during its refresh and network-error scenario; the default refresh interval remains five minutes and the environment variable is not a plugin option.

## Testing proof

| Criterion | Proof |
| --------- | ----- |
| `npm test` passes without network or a real key | `env -u HYAI_API_KEY npm test` |
| Valid `hyai-rt-` key shows plan, model and requests in a real OpenCode TUI | E2E valid-key scenario |
| No key or HTTP 401 hides the widget without a crash | E2E missing-key and HTTP 401 scenarios |
| Network error keeps last data and shows a toast | E2E refresh and network-error scenario |
| `npx tsc --noEmit` passes with strict TypeScript | Typecheck command and `nix flake check` |

## Documentation

- `docs/briefing.md`: product briefing and acceptance criteria.
- `CLAUDE.md`: working rules for Claude Code, beans, OpenSpec, jj, Nix and tests.
- `docs/testing-strategy.md`: unit, component and real-TUI end-to-end test plan.
- `openspec/`: proposals, designs, specs and tasks per epic.
- `.beans/`: milestone and epic beans.

## Known limitations

- The widget is only visible when the session sidebar is shown.
- The undocumented 7-day dashboard totals from the web app are not included.
- The package is installed as a local path; there is no public npm release or Nix distribution package.
- Out of scope: writing tokens, costs or sessions to the API.
