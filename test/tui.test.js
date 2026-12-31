import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import tuiPlugin from "../src/tui.tsx";
import { REFRESH_INTERVAL_MS } from "../src/widget.ts";

const originals = {
  setInterval: globalThis.setInterval,
  clearInterval: globalThis.clearInterval,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
};

afterEach(() => {
  globalThis.setInterval = originals.setInterval;
  globalThis.clearInterval = originals.clearInterval;
  globalThis.setTimeout = originals.setTimeout;
  globalThis.clearTimeout = originals.clearTimeout;
});

function usageFixture(overrides = {}) {
  return {
    account: {
      plan_name: "Blast Pro",
      model: "moonshot/kimi-k3",
      unlimited: true,
      seats: [{ tier: "pro", status: "active", models: ["kimi-k3"] }],
      ...overrides.account,
    },
    requests: [
      {
        at_ms: Date.parse("2026-12-31T14:02:00Z"),
        query: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
    ],
  };
}

function rpcError(type, message) {
  return { __reject: true, error: Object.assign(new Error(message), { type }) };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeCtx({ options = {}, responses = [] } = {}) {
  const slots = [];
  const toasts = [];
  const getUsageCalls = [];
  const definitions = [];
  let nextResponse = 0;

  const ctx = {
    options,
    theme: {
      text: {
        base: "white",
        muted: "gray",
        feedback: {
          success: { base: "green" },
          error: { base: "red" },
          warning: { base: "yellow" },
          info: { base: "blue" },
        },
      },
    },
    client: {
      rpc: (definition) => {
        definitions.push(definition);
        return {
          getUsage: async (input) => {
            getUsageCalls.push(input);
            const response = responses[nextResponse];
            nextResponse += 1;
            if (typeof response === "function") return response(input);
            if (response && response.__reject) throw response.error;
            return response;
          },
        };
      },
    },
    ui: {
      slot: (claim) => {
        const record = { claim, disposed: false };
        slots.push(record);
        return () => {
          record.disposed = true;
        };
      },
      toast: {
        show: (options) => {
          toasts.push(options);
        },
      },
    },
  };

  return { ctx, slots, toasts, getUsageCalls, definitions };
}

function fakeTimers() {
  const intervals = new Map();
  const timeouts = [];
  let nextId = 1;

  globalThis.setInterval = (fn, ms) => {
    const id = nextId;
    nextId += 1;
    intervals.set(id, { fn, ms });
    return id;
  };
  globalThis.clearInterval = (id) => {
    intervals.delete(id);
  };
  globalThis.setTimeout = (fn, ms) => {
    const record = { fn, ms, cancelled: false };
    timeouts.push(record);
    return record;
  };
  globalThis.clearTimeout = (handle) => {
    if (handle && typeof handle === "object") handle.cancelled = true;
  };

  return {
    intervals,
    timeouts,
    tickInterval() {
      for (const { fn } of [...intervals.values()]) fn();
    },
    runTimeouts() {
      for (const record of timeouts.splice(0)) {
        if (!record.cancelled) record.fn();
      }
    },
  };
}

async function flush() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

test("tui plugin mounts loading slot, refreshes on mount and cleans up", async () => {
  const timers = fakeTimers();
  const fake = makeCtx({ responses: [usageFixture()] });
  const cleanup = await tuiPlugin.setup(fake.ctx);

  assert.equal(fake.definitions[0].id, "opencode-blast-usage");
  assert.equal(fake.slots.length, 1);
  assert.equal(fake.slots[0].claim.append, "sidebar.content");
  assert.equal(typeof fake.slots[0].claim.render, "function");

  await flush();
  assert.equal(fake.getUsageCalls.length, 1);
  assert.equal(fake.slots.length, 2);
  assert.equal(fake.slots[0].disposed, true);
  assert.equal(fake.slots[1].disposed, false);
  assert.equal([...timers.intervals.values()][0].ms, REFRESH_INTERVAL_MS);

  cleanup();
  assert.equal(fake.slots[1].disposed, true);
  assert.equal(timers.intervals.size, 0);
});

test("tui plugin refreshes again on the five minute interval", async () => {
  const timers = fakeTimers();
  const fake = makeCtx({ responses: [usageFixture(), usageFixture()] });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.equal(fake.getUsageCalls.length, 1);
  assert.equal(timers.intervals.size, 1);
  assert.equal([...timers.intervals.values()][0].ms, 300_000);

  timers.tickInterval();
  await flush();
  assert.equal(fake.getUsageCalls.length, 2);
  assert.equal(fake.slots.length, 3);
  assert.equal(fake.slots[1].disposed, true);
  cleanup();
});

test("tui plugin passes baseUrl option to getUsage and omits it when unset", async () => {
  fakeTimers();
  let fake = makeCtx({
    options: { baseUrl: "http://127.0.0.1:1234" },
    responses: [usageFixture()],
  });
  let cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.deepEqual(fake.getUsageCalls[0], { baseUrl: "http://127.0.0.1:1234" });
  cleanup();

  fake = makeCtx({ responses: [usageFixture()] });
  cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.deepEqual(fake.getUsageCalls[0], {});
  cleanup();
});

test("tui plugin hides widget on no-key, unauthorized and no seats", async () => {
  fakeTimers();
  for (const response of [rpcError("no-key", "missing key"), rpcError("unauthorized", "401")]) {
    const fake = makeCtx({ responses: [response] });
    const cleanup = await tuiPlugin.setup(fake.ctx);
    await flush();
    assert.equal(fake.slots.length, 1);
    assert.equal(fake.slots[0].disposed, true);
    assert.equal(fake.toasts.length, 0);
    cleanup();
  }

  const fake = makeCtx({ responses: [usageFixture({ account: { seats: [] } })] });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.equal(fake.slots.length, 1);
  assert.equal(fake.slots[0].disposed, true);
  assert.equal(fake.toasts.length, 0);
  cleanup();
});

test("tui plugin shows one toast per failure episode and recovers on success", async () => {
  const timers = fakeTimers();
  const fake = makeCtx({
    responses: [
      rpcError("network", "network down"),
      rpcError("network", "network down"),
      usageFixture(),
      rpcError("network", "network down"),
    ],
  });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();

  assert.equal(fake.toasts.length, 1);
  assert.equal(fake.toasts[0].variant, "error");
  assert.equal(fake.toasts[0].title, "Blast");
  assert.equal(fake.toasts[0].message, "network down");
  assert.equal(fake.slots.length, 2);

  timers.tickInterval();
  await flush();
  assert.equal(fake.toasts.length, 1);

  timers.tickInterval();
  await flush();
  assert.equal(fake.slots.length, 4);

  timers.tickInterval();
  await flush();
  assert.equal(fake.toasts.length, 2);
  cleanup();
});

test("tui plugin retains last data slot when a later refresh fails", async () => {
  const timers = fakeTimers();
  const fake = makeCtx({
    responses: [usageFixture(), rpcError("network", "network down")],
  });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  const successfulSlots = fake.slots.length;
  assert.equal(successfulSlots, 2);

  timers.tickInterval();
  await flush();
  assert.equal(fake.slots.length, 3);
  assert.equal(fake.toasts.length, 1);
  assert.equal(fake.slots[1].disposed, true);
  cleanup();
});

test("tui plugin ignores stale responses from older refreshes", async () => {
  const timers = fakeTimers();
  const first = deferred();
  const second = deferred();
  const fake = makeCtx({ responses: [() => first.promise, () => second.promise] });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.equal(fake.slots.length, 1);

  timers.tickInterval();
  await flush();
  assert.equal(fake.getUsageCalls.length, 2);

  second.resolve(usageFixture());
  await flush();
  assert.equal(fake.slots.length, 2);

  first.resolve(usageFixture());
  await flush();
  assert.equal(fake.slots.length, 2);
  cleanup();
});

test("tui plugin retries rpc.unavailable and hides after bounded retries", async () => {
  const timers = fakeTimers();
  const fake = makeCtx({
    responses: [
      rpcError("rpc.unavailable", "starting"),
      rpcError("rpc.unavailable", "starting"),
      usageFixture(),
    ],
  });
  const cleanup = await tuiPlugin.setup(fake.ctx);
  await flush();
  assert.equal(fake.getUsageCalls.length, 1);
  assert.deepEqual(timers.timeouts.map((item) => item.ms), [250]);

  timers.runTimeouts();
  await flush();
  assert.equal(fake.getUsageCalls.length, 2);
  assert.deepEqual(timers.timeouts.map((item) => item.ms), [750]);

  timers.runTimeouts();
  await flush();
  assert.equal(fake.getUsageCalls.length, 3);
  assert.equal(fake.slots.length, 2);
  assert.equal(fake.toasts.length, 0);
  cleanup();
});
