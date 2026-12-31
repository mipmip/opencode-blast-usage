# Tasks

## 1. RPC contract

- [x] 1.1 Implement `src/rpc.ts` with `Rpc.define` for id `opencode-blast-usage`, method `getUsage`, optional `baseUrl` input, combined usage output and schemas for errors `no-key`, `config`, `unauthorized`, `bad-response`, `network` and `http`; verify `npx tsc --noEmit` passes.
- [x] 1.2 Add unit tests in `test/rpc.test.js` asserting the RPC id, method name, input schema and all error kinds; verify `npm test` passes offline.

## 2. Server plugin implementation

- [x] 2.1 Implement `src/index.ts` with `Plugin.define`, safe option parsing for `authFile` and `baseUrl`, per-call key resolution, `ctx.rpc.register` of `getUsage`, base URL override from RPC input, error mapping and cleanup disposal; verify `npx tsc --noEmit` passes.
- [x] 2.2 Add offline tests with a fake plugin context, temporary auth files and mocked `fetch` covering registration, cleanup, success, missing key, 401, config, bad response, HTTP status, network failure, unexpected exception, option handling and base URL override; verify `env -u HYAI_API_KEY npm test` passes.
- [x] 2.3 Add a credential-isolation test proving the API key never appears in serialized success or error results; verify the test fails when the key is deliberately included.

## 3. Documentation and verification

- [x] 3.1 Document the server plugin entry, `authFile` and `baseUrl` options, the `getUsage` RPC method and its error kinds in `README.md`; verify the documented names match `src/rpc.ts` and `package.json` exports.
- [x] 3.2 Run the change gate: `npx tsc --noEmit`, `env -u HYAI_API_KEY npm test`, `npm run test:e2e` and `openspec validate --strict --change server-rpc-plugin`; verify all pass.

## Workflow follow-up

- Archive this change after all tasks and checks pass.
- Commit the archived change, bean updates and code with jj as Pim Snel.
- Mark the server RPC epic bean completed and update the milestone bean status.
