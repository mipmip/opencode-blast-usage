import test from "node:test";
import assert from "node:assert/strict";
import { createAccount, createMockState, createRequests, handleMockRequest } from "./e2e/mock-server.js";

function request(overrides = {}) {
  const url = new URL(overrides.url ?? "/api/v1/blast/me", "http://127.0.0.1");
  return {
    method: "GET",
    pathname: url.pathname,
    search: url.search,
    searchParams: url.searchParams,
    authorization: "Bearer hyai-rt-test",
    ...overrides,
  };
}

function collector() {
  const events = [];
  return {
    events,
    respond: {
      json(status, body) {
        events.push({ type: "json", status, body });
      },
      text(status, body) {
        events.push({ type: "text", status, body });
      },
      destroy() {
        events.push({ type: "destroy" });
      },
    },
  };
}

test("fixture builders expose default Blast data", () => {
  const account = createAccount();
  assert.equal(account.plan_name, "Blast Pro");
  assert.equal(account.model, "moonshot/kimi-k3");
  assert.equal(account.seats[0].status, "active");
  const requests = createRequests();
  assert.equal(requests.requests.length, 3);
  assert.equal(requests.requests[2].model, "deepseek-ai/DeepSeek-V3");
});

test("mock handler serves both documented endpoints and records requests", () => {
  const state = createMockState();
  const first = collector();
  handleMockRequest(state, request(), first.respond);
  assert.equal(first.events[0].type, "json");
  assert.equal(first.events[0].status, 200);
  assert.equal(first.events[0].body.plan_name, "Blast Pro");

  const second = collector();
  handleMockRequest(
    state,
    request({ url: "/api/v1/route/last?limit=10" }),
    second.respond,
  );
  assert.equal(second.events[0].status, 200);
  assert.equal(second.events[0].body.requests.length, 3);
  assert.equal(state.recorded.length, 2);
  assert.equal(state.recorded[0].authorization, "Bearer hyai-rt-test");
  assert.equal(state.recorded[1].search, "?limit=10");
});

test("mock handler rejects unknown paths and wrong query", () => {
  const state = createMockState();
  const collector1 = collector();
  handleMockRequest(state, request({ url: "/api/v1/unknown" }), collector1.respond);
  assert.equal(collector1.events[0].status, 404);

  const collector2 = collector();
  handleMockRequest(state, request({ url: "/api/v1/route/last?limit=5" }), collector2.respond);
  assert.equal(collector2.events[0].status, 404);
});

test("mock handler supports unauthorized, server-error, invalid-json and network-error modes", () => {
  for (const [mode, type, status] of [
    ["unauthorized", "json", 401],
    ["server-error", "json", 500],
    ["invalid-json", "text", 200],
    ["network-error", "destroy", undefined],
  ]) {
    const state = createMockState({ mode });
    const output = collector();
    handleMockRequest(state, request(), output.respond);
    assert.equal(output.events[0].type, type);
    assert.equal(output.events[0].status, status);
  }
});
