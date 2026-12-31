import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { BlastUsageRpc } from "../src/rpc.ts";
import serverPlugin from "../src/index.ts";

const originalFetch = globalThis.fetch;
const originalEnvKey = process.env.HYAI_API_KEY;
const originalHome = process.env.HOME;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalEnvKey === undefined) delete process.env.HYAI_API_KEY;
  else process.env.HYAI_API_KEY = originalEnvKey;
  if (originalHome === undefined) delete process.env.HOME;
  else process.env.HOME = originalHome;
});

function tempHome(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "blast-rpc-test-"));
  for (const [relative, content] of Object.entries(files)) {
    const path = join(dir, relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content));
  }
  return dir;
}

function removeDir(dir) {
  rmSync(dir, { recursive: true, force: true });
}

function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    return handler(url, init);
  };
  return calls;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function accountFixture() {
  return {
    kind: "blast",
    plan: "pro",
    plan_name: "Blast Pro",
    model: "moonshot/kimi-k3",
    unlimited: true,
    seats: [{ tier: "pro", status: "active", models: ["kimi-k3"] }],
  };
}

function requestsFixture() {
  return {
    requests: [
      {
        at_ms: 1798728120000,
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
    ],
  };
}

function rpcContext() {
  return {
    signal: new AbortController().signal,
    error: (type, message, data) => ({ type, message, data }),
  };
}

async function setupPlugin(options = {}) {
  let definition;
  let handlers;
  let disposed = 0;
  const ctx = {
    options,
    rpc: {
      register: async (def, registeredHandlers) => {
        definition = def;
        handlers = registeredHandlers;
        return { dispose: () => { disposed += 1; } };
      },
    },
  };
  const cleanup = await serverPlugin.setup(ctx);
  return {
    definition,
    handlers,
    cleanup,
    disposed: () => disposed,
  };
}

test("RPC schema exposes the getUsage contract and all errors", () => {
  assert.equal(BlastUsageRpc.id, "opencode-blast-usage");
  const method = BlastUsageRpc.methods.getUsage;
  assert.ok(method);
  assert.equal(method.input.type, "object");
  assert.equal(method.input.properties.baseUrl.type, "string");
  assert.equal(method.input.additionalProperties, false);
  assert.equal(method.output.type, "object");
  assert.deepEqual(Object.keys(method.errors).sort(), [
    "bad-response",
    "config",
    "http",
    "network",
    "no-key",
    "unauthorized",
  ]);
  assert.deepEqual(BlastUsageRpc.events, {});
});

test("server plugin registers getUsage and cleanup disposes it", async () => {
  const temp = await setupPlugin();
  assert.equal(serverPlugin.id, "opencode-blast-usage");
  assert.equal(temp.definition.id, "opencode-blast-usage");
  assert.equal(typeof temp.handlers.getUsage, "function");
  temp.cleanup();
  assert.equal(temp.disposed(), 1);
});

test("server plugin ignores non-string options", async () => {
  const home = tempHome({ ".config/hyai/auth.json": { api_key: "hyai-rt-default" } });
  process.env.HOME = home;
  delete process.env.HYAI_API_KEY;
  mockFetch((url) => {
    if (url.pathname.endsWith("/blast/me")) return jsonResponse(accountFixture());
    return jsonResponse(requestsFixture());
  });
  try {
    const temp = await setupPlugin({ authFile: 42, baseUrl: false });
    const result = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(result.account.plan_name, "Blast Pro");
  } finally {
    removeDir(home);
  }
});

test("getUsage returns combined usage and sends the resolved key", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-test-secret" } });
  const calls = mockFetch((url) => {
    if (url.pathname.endsWith("/blast/me")) return jsonResponse(accountFixture());
    if (url.pathname.endsWith("/route/last")) return jsonResponse(requestsFixture());
    return jsonResponse({}, 404);
  });
  try {
    const temp = await setupPlugin({ authFile: join(home, "auth.json") });
    const result = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(result.account.plan_name, "Blast Pro");
    assert.equal(result.requests.length, 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].init.headers.Authorization, "Bearer hyai-rt-test-secret");
    assert.equal(calls[0].url.origin, "https://hostyourai.com");
    assert.equal(calls[0].url.pathname, "/api/v1/blast/me");
  } finally {
    removeDir(home);
  }
});

test("getUsage input baseUrl overrides the plugin option", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-test" } });
  const calls = mockFetch((url) => {
    if (url.pathname.endsWith("/blast/me")) return jsonResponse(accountFixture());
    return jsonResponse(requestsFixture());
  });
  try {
    const temp = await setupPlugin({
      authFile: join(home, "auth.json"),
      baseUrl: "http://127.0.0.1:1111",
    });
    await temp.handlers.getUsage({ baseUrl: "http://127.0.0.1:2222/" }, rpcContext());
    assert.equal(calls.length, 2);
    for (const call of calls) {
      assert.equal(call.url.hostname, "127.0.0.1");
      assert.equal(call.url.port, "2222");
    }
  } finally {
    removeDir(home);
  }
});

test("getUsage maps a missing key to no-key without fetching", async () => {
  const home = tempHome();
  process.env.HOME = home;
  delete process.env.HYAI_API_KEY;
  const calls = mockFetch(() => jsonResponse({}));
  try {
    const temp = await setupPlugin({ authFile: join(home, "missing.json") });
    const error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "no-key");
    assert.equal(calls.length, 0);
  } finally {
    removeDir(home);
  }
});

test("getUsage maps HTTP 401 to unauthorized", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-secret-401" } });
  mockFetch(() => jsonResponse({ error: "rejected" }, 401));
  try {
    const temp = await setupPlugin({ authFile: join(home, "auth.json") });
    const error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "unauthorized");
    assert.equal(error.data.status, 401);
    assert.equal(JSON.stringify(error).includes("hyai-rt-secret-401"), false);
  } finally {
    removeDir(home);
  }
});

test("getUsage maps config, bad-response, http and network errors", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-test" } });
  try {
    mockFetch(() => jsonResponse(accountFixture()));
    let temp = await setupPlugin({
      authFile: join(home, "auth.json"),
      baseUrl: "http://example.test/api",
    });
    let error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "config");

    mockFetch(() => new Response("not json", { status: 200 }));
    temp = await setupPlugin({ authFile: join(home, "auth.json") });
    error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "bad-response");

    mockFetch(() => jsonResponse({ error: "boom" }, 500));
    temp = await setupPlugin({ authFile: join(home, "auth.json") });
    error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "http");
    assert.equal(error.data.status, 500);

    mockFetch(() => {
      throw new TypeError("socket failed");
    });
    temp = await setupPlugin({ authFile: join(home, "auth.json") });
    error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "network");
  } finally {
    removeDir(home);
  }
});

test("getUsage maps unexpected exceptions to network", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-test" } });
  mockFetch(() => ({
    get status() {
      throw new Error("unexpected response failure");
    },
    ok: true,
  }));
  try {
    const temp = await setupPlugin({ authFile: join(home, "auth.json") });
    const error = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(error.type, "network");
    assert.match(error.message, /unexpected response failure/);
  } finally {
    removeDir(home);
  }
});

test("getUsage success output never contains the API key", async () => {
  const home = tempHome({ "auth.json": { api_key: "hyai-rt-test-secret" } });
  mockFetch((url) => {
    if (url.pathname.endsWith("/blast/me")) return jsonResponse(accountFixture());
    return jsonResponse(requestsFixture());
  });
  try {
    const temp = await setupPlugin({ authFile: join(home, "auth.json") });
    const result = await temp.handlers.getUsage({}, rpcContext());
    assert.equal(JSON.stringify(result).includes("hyai-rt-test-secret"), false);
  } finally {
    removeDir(home);
  }
});
