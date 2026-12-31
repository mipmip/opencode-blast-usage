# Tasks

## 1. Credentials and URL configuration

- [ ] 1.1 Define Blast account, seat, request and combined usage types plus a typed usage error with kinds `no-key`, `config`, `unauthorized`, `bad-response`, `network` and `http`; verify `npx tsc --noEmit` passes.
- [ ] 1.2 Implement key resolution in `src/usage.ts` with `authFile` option, `HYAI_API_KEY` and `~/.config/hyai/auth.json` in that order, trimming keys and skipping unusable sources; add unit tests for precedence, fallback, malformed files, whitespace and no-key with temporary files only; verify `env -u HYAI_API_KEY npm test` passes.
- [ ] 1.3 Implement base URL normalization and validation with default `https://hostyourai.com/api/v1`, trailing slash stripping and HTTP only for loopback; add unit tests for defaults, overrides, trailing slashes, localhost, remote HTTP and malformed URLs; verify tests pass offline.

## 2. Blast endpoints and combined fetch

- [ ] 2.1 Implement the account fetch and parser for `GET /blast/me` with bearer authentication, JSON accept header, redirects disabled and shape validation; add mocked-fetch tests for URL, headers, parsed fields and malformed shapes; verify tests pass.
- [ ] 2.2 Implement the recent-request fetch and parser for `GET /route/last?limit=10` with the same headers and shape validation; add mocked-fetch tests for the query string, parsed fields and malformed entries; verify tests pass.
- [ ] 2.3 Implement `fetchBlastUsage` combining both endpoints with a 15 second default deadline covering request and body read, error mapping for 401, other non-2xx, invalid JSON, transport failure and timeout; add mocked-fetch tests for every error kind and a recording-fetch test proving only the two documented endpoints are called; verify `npx tsc --noEmit` and `env -u HYAI_API_KEY npm test` pass.

## 3. Documentation and verification

- [ ] 3.1 Document API key resolution order, `authFile` and `baseUrl` configuration, the two endpoints and user-visible error meanings in `README.md`; verify each documented behavior has a matching test in `test/usage.test.js`.
- [ ] 3.2 Run the change gate: `npx tsc --noEmit`, `env -u HYAI_API_KEY npm test`, `npm run test:e2e` and `openspec validate --strict --change blast-data-layer`; verify all pass.

## Workflow follow-up

- Archive this change after all tasks and checks pass.
- Commit the archived change, bean updates and code with jj as Pim Snel.
- Mark the data layer epic bean completed and update the milestone bean status.
