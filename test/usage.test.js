import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import {
  DEFAULT_BASE_URL,
  UsageError,
  fetchAccount,
  fetchBlastUsage,
  fetchRecentRequests,
  normalizeBaseUrl,
  resolveApiKey,
} from "../src/usage.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function tempHome(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "blast-usage-test-"));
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
    calls.push({ url, input: String(input), init });
    return handler(url, init, calls.length);
  };
  return calls;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function accountFixture(overrides = {}) {
  return {
    kind: "blast",
    plan: "pro",
    plan_name: "Blast Pro",
    model: "moonshot/kimi-k3",
    unlimited: true,
    seats: [
      {
        tier: { id: "dsflash", name: "DeepSeek V4.1 Flash" },
        status: "active",
        models: ["kimi-k3", "deepseek"],
        allowance: { kind: "unlimited" },
        requests_per_minute: 120,
      },
    ],
    ...overrides,
  };
}

function requestsFixture(overrides = {}) {
  return {
    requests: [
      {
        at_ms: 1798728120000,
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: 1798727880000,
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: 1798727460000,
        asked: "deepseek",
        model: "deepseek-ai/DeepSeek-V3",
        status: 200,
        chosen_by: "router",
      },
    ],
    ...overrides,
  };
}

test("resolveApiKey prefers authFile over env and default", () => {
  const home = tempHome({
    "custom.json": { api_key: "  hyai-rt-from-file  " },
    ".config/hyai/auth.json": { api_key: "hyai-rt-default" },
  });
  try {
    const resolved = resolveApiKey({
      authFile: join(home, "custom.json"),
      env: { HYAI_API_KEY: "hyai-rt-env" },
      homeDir: home,
    });
    assert.deepEqual(resolved, { apiKey: "hyai-rt-from-file", source: "authFile" });
  } finally {
    removeDir(home);
  }
});

test("resolveApiKey expands tilde in authFile", () => {
  const home = tempHome({ ".config/custom.json": { api_key: "hyai-rt-tilde" } });
  try {
    const resolved = resolveApiKey({
      authFile: "~/.config/custom.json",
      env: {},
      homeDir: home,
    });
    assert.deepEqual(resolved, { apiKey: "hyai-rt-tilde", source: "authFile" });
  } finally {
    removeDir(home);
  }
});

test("resolveApiKey falls through a missing authFile to the environment", () => {
  const home = tempHome();
  try {
    const resolved = resolveApiKey({
      authFile: join(home, "missing.json"),
      env: { HYAI_API_KEY: "  hyai-rt-env  " },
      homeDir: home,
    });
    assert.deepEqual(resolved, { apiKey: "hyai-rt-env", source: "env" });
  } finally {
    removeDir(home);
  }
});

test("resolveApiKey falls through a malformed authFile to the environment", () => {
  const home = tempHome({ "bad.json": "{not json" });
  try {
    const resolved = resolveApiKey({
      authFile: join(home, "bad.json"),
      env: { HYAI_API_KEY: "hyai-rt-env" },
      homeDir: home,
    });
    assert.deepEqual(resolved, { apiKey: "hyai-rt-env", source: "env" });
  } finally {
    removeDir(home);
  }
});

test("resolveApiKey falls through empty env to the default auth file", () => {
  const home = tempHome({ ".config/hyai/auth.json": { api_key: "hyai-rt-default" } });
  try {
    const resolved = resolveApiKey({ env: { HYAI_API_KEY: "   " }, homeDir: home });
    assert.deepEqual(resolved, { apiKey: "hyai-rt-default", source: "default" });
  } finally {
    removeDir(home);
  }
});

test("resolveApiKey returns undefined when all sources are unusable", () => {
  const home = tempHome({ ".config/hyai/auth.json": "not json" });
  try {
    assert.equal(resolveApiKey({ env: {}, homeDir: home }), undefined);
    assert.equal(
      resolveApiKey({ authFile: join(home, "none.json"), env: {}, homeDir: home }),
      undefined,
    );
  } finally {
    removeDir(home);
  }
});

test("normalizeBaseUrl defaults and strips trailing slashes", () => {
  assert.equal(normalizeBaseUrl(undefined), DEFAULT_BASE_URL);
  assert.equal(normalizeBaseUrl("  "), DEFAULT_BASE_URL);
  assert.equal(
    normalizeBaseUrl("https://example.test/api///"),
    "https://example.test/api",
  );
});

test("normalizeBaseUrl allows HTTP only on loopback", () => {
  assert.equal(normalizeBaseUrl("http://localhost:1234/"), "http://localhost:1234");
  assert.equal(normalizeBaseUrl("http://127.0.0.1:1234"), "http://127.0.0.1:1234");
  assert.equal(normalizeBaseUrl("http://[::1]:1234/"), "http://[::1]:1234");
  for (const bad of ["http://example.test/api", "ftp://localhost", "not a url"]) {
    assert.throws(
      () => normalizeBaseUrl(bad),
      (error) => error instanceof UsageError && error.kind === "config",
    );
  }
});

test("fetchAccount sends headers, disables redirects and parses the account", async () => {
  const calls = mockFetch(() => jsonResponse(accountFixture({ extra: "kept" })));
  const account = await fetchAccount("hyai-rt-test", {
    baseUrl: "https://hostyourai.com/api/v1/",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.toString(), "https://hostyourai.com/api/v1/blast/me");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].init.headers.Authorization, "Bearer hyai-rt-test");
  assert.equal(calls[0].init.headers.Accept, "application/json");
  assert.equal(calls[0].init.redirect, "error");
  assert.ok(calls[0].init.signal);
  assert.equal(account.plan_name, "Blast Pro");
  assert.equal(account.model, "moonshot/kimi-k3");
  assert.equal(account.unlimited, true);
  assert.equal(account.seats[0].status, "active");
  assert.equal(account.seats[0].requests_per_minute, 120);
  assert.equal(account.extra, "kept");
});

test("fetchAccount rejects config errors before calling fetch", async () => {
  const calls = mockFetch(() => jsonResponse(accountFixture()));
  await assert.rejects(
    fetchAccount("hyai-rt-test", { baseUrl: "http://example.test/api" }),
    (error) => error instanceof UsageError && error.kind === "config",
  );
  assert.equal(calls.length, 0);
});

test("fetchAccount rejects malformed account shapes", async () => {
  const malformed = [
    null,
    [],
    { seats: "not-an-array" },
    { plan_name: 123 },
    { unlimited: "yes" },
    { seats: ["not-an-object"] },
    { seats: [{ status: 42 }] },
    { seats: [{ models: [1] }] },
    { seats: [{ requests_per_minute: "fast" }] },
  ];
  for (const body of malformed) {
    mockFetch(() => jsonResponse(body));
    await assert.rejects(
      fetchAccount("hyai-rt-test"),
      (error) => error instanceof UsageError && error.kind === "bad-response",
    );
  }
});

test("fetchAccount handles missing seats as an empty list", async () => {
  mockFetch(() => jsonResponse({ plan_name: "Blast Pro", unlimited: true }));
  const account = await fetchAccount("hyai-rt-test");
  assert.deepEqual(account.seats, []);
});

test("fetchAccount accepts object seat tiers", async () => {
  mockFetch(() =>
    jsonResponse(
      accountFixture({
        seats: [
          {
            tier: { id: "dsflash", name: "DeepSeek V4.1 Flash" },
            status: "canceling",
            models: ["deepseek-ai/DeepSeek-V4.1-Flash-1214"],
            allowance: null,
          },
        ],
      }),
    ),
  );
  const account = await fetchAccount("hyai-rt-test");
  assert.deepEqual(account.seats[0].tier, { id: "dsflash", name: "DeepSeek V4.1 Flash" });
  assert.equal(account.seats[0].status, "canceling");
});

test("fetchAccount maps HTTP 401 and other errors", async () => {
  mockFetch(() => jsonResponse({ error: "bad key" }, 401));
  await assert.rejects(
    fetchAccount("hyai-rt-test"),
    (error) => error instanceof UsageError && error.kind === "unauthorized" && error.status === 401,
  );

  mockFetch(() => jsonResponse({ error: "boom" }, 500));
  await assert.rejects(
    fetchAccount("hyai-rt-test"),
    (error) => error instanceof UsageError && error.kind === "http" && error.status === 500,
  );
});

test("fetchAccount maps invalid JSON, network failures and redirects", async () => {
  mockFetch(() => new Response("not json", { status: 200 }));
  await assert.rejects(
    fetchAccount("hyai-rt-test"),
    (error) => error instanceof UsageError && error.kind === "bad-response",
  );

  mockFetch(() => {
    throw new TypeError("socket failed");
  });
  await assert.rejects(
    fetchAccount("hyai-rt-test"),
    (error) => error instanceof UsageError && error.kind === "network",
  );
});

test("fetchAccount times out stalled responses and body reads", async () => {
  mockFetch(() => new Promise(() => {}));
  await assert.rejects(
    fetchAccount("hyai-rt-test", { timeoutMs: 25 }),
    (error) =>
      error instanceof UsageError &&
      error.kind === "network" &&
      /timed out/.test(error.message),
  );

  mockFetch(() => ({
    status: 200,
    ok: true,
    json: () => new Promise(() => {}),
  }));
  await assert.rejects(
    fetchAccount("hyai-rt-test", { timeoutMs: 25 }),
    (error) =>
      error instanceof UsageError &&
      error.kind === "network" &&
      /timed out/.test(error.message),
  );
});

test("fetchRecentRequests requests limit 10 and parses requests", async () => {
  const calls = mockFetch(() => jsonResponse(requestsFixture()));
  const requests = await fetchRecentRequests("hyai-rt-test", {
    baseUrl: "http://127.0.0.1:9999",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.pathname, "/route/last");
  assert.equal(calls[0].url.search, "?limit=10");
  assert.equal(calls[0].init.headers.Authorization, "Bearer hyai-rt-test");
  assert.equal(requests.length, 3);
  assert.equal(requests[0].status, 200);
  assert.equal(requests[2].model, "deepseek-ai/DeepSeek-V3");
});

test("fetchRecentRequests rejects malformed request shapes", async () => {
  const malformed = [
    {},
    { requests: "nope" },
    { requests: [null] },
    { requests: [{ at_ms: "x", model: "m", status: 200 }] },
    { requests: [{ at_ms: 1, model: 2, status: 200 }] },
    { requests: [{ at_ms: 1, model: "m", status: "200" }] },
    { requests: [{ at_ms: 1, model: "m", status: 200, asked: 5 }] },
    { requests: [{ at_ms: 1, model: "m", status: 200, chosen_by: false }] },
  ];
  for (const body of malformed) {
    mockFetch(() => jsonResponse(body));
    await assert.rejects(
      fetchRecentRequests("hyai-rt-test"),
      (error) => error instanceof UsageError && error.kind === "bad-response",
    );
  }
});

test("fetchBlastUsage combines both endpoints and only calls documented paths", async () => {
  const calls = mockFetch((url) => {
    if (url.pathname === "/blast/me") return jsonResponse(accountFixture());
    if (url.pathname === "/route/last") return jsonResponse(requestsFixture());
    return jsonResponse({ error: "unexpected" }, 404);
  });
  const usage = await fetchBlastUsage("hyai-rt-test", {
    baseUrl: "http://127.0.0.1:9999/",
  });
  assert.equal(usage.account.plan_name, "Blast Pro");
  assert.equal(usage.requests.length, 3);
  const paths = calls.map((call) => call.url.pathname).sort();
  assert.deepEqual(paths, ["/blast/me", "/route/last"]);
  const last = calls.find((call) => call.url.pathname === "/route/last");
  assert.equal(last.url.search, "?limit=10");
  assert.equal(calls.some((call) => /dashboard|aggregate|usage/.test(call.url.pathname)), false);
});

test("fetchBlastUsage rejects empty keys and propagates endpoint errors", async () => {
  mockFetch(() => jsonResponse(accountFixture()));
  await assert.rejects(
    fetchBlastUsage("   "),
    (error) => error instanceof UsageError && error.kind === "no-key",
  );

  mockFetch((url) => {
    if (url.pathname === "/blast/me") return jsonResponse(accountFixture());
    return jsonResponse({ error: "bad" }, 401);
  });
  await assert.rejects(
    fetchBlastUsage("hyai-rt-test"),
    (error) => error instanceof UsageError && error.kind === "unauthorized",
  );
});
