import test from "node:test";
import assert from "node:assert/strict";

process.env.TZ = "UTC";

import {
  buildWidgetViewModel,
  formatTime,
  refreshIntervalMs,
  selectRecentRequests,
  stripProviderPrefix,
} from "../src/widget.ts";

function usageFixture({ account = {}, requests } = {}) {
  return {
    account: {
      plan_name: "Blast Pro",
      model: "moonshot/kimi-k3",
      unlimited: true,
      seats: [{ tier: "pro", status: "active", models: ["kimi-k3"] }],
      ...account,
    },
    requests: requests ?? [
      {
        at_ms: Date.parse("2026-12-31T14:02:00Z"),
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: Date.parse("2026-12-31T13:58:00Z"),
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: Date.parse("2026-12-31T13:51:00Z"),
        asked: "deepseek",
        model: "deepseek-ai/DeepSeek-V3",
        status: 200,
        chosen_by: "router",
      },
    ],
  };
}

test("refreshIntervalMs defaults to five minutes and accepts a test override", () => {
  assert.equal(refreshIntervalMs({}), 300_000);
  assert.equal(refreshIntervalMs({ OPENCODE_BLAST_REFRESH_MS: "500" }), 500);
  assert.equal(refreshIntervalMs({ OPENCODE_BLAST_REFRESH_MS: "10" }), 100);
  assert.equal(refreshIntervalMs({ OPENCODE_BLAST_REFRESH_MS: "bad" }), 300_000);
  assert.equal(refreshIntervalMs({ OPENCODE_BLAST_REFRESH_MS: "0" }), 300_000);
});

test("stripProviderPrefix removes only a leading provider prefix", () => {
  assert.equal(stripProviderPrefix("moonshot/kimi-k3"), "kimi-k3");
  assert.equal(stripProviderPrefix("kimi-k3"), "kimi-k3");
  assert.equal(stripProviderPrefix("a/b/c"), "b/c");
  assert.equal(stripProviderPrefix("  provider/model  "), "model");
  assert.equal(stripProviderPrefix(undefined), "");
  assert.equal(stripProviderPrefix("   "), "");
});

test("formatTime renders zero padded local HH:MM", () => {
  assert.equal(formatTime(Date.parse("2026-12-31T14:02:00Z")), "14:02");
  assert.equal(formatTime(Date.parse("2026-12-31T09:05:00Z")), "09:05");
});

test("selectRecentRequests returns newest three without mutating input", () => {
  const requests = [
    { at_ms: 100, model: "a", status: 200 },
    { at_ms: 400, model: "d", status: 200 },
    { at_ms: 200, model: "b", status: 200 },
    { at_ms: 300, model: "c", status: 200 },
  ];
  const original = requests.map((item) => item.at_ms);
  const selected = selectRecentRequests(requests);
  assert.deepEqual(selected.map((item) => item.at_ms), [400, 300, 200]);
  assert.deepEqual(requests.map((item) => item.at_ms), original);
});

test("buildWidgetViewModel renders the compact loaded layout", () => {
  const view = buildWidgetViewModel({ status: "ok", usage: usageFixture() });
  assert.equal(view.hidden, false);
  assert.equal(view.dot, "success");
  assert.equal(view.planLine, "Blast Pro · kimi-k3");
  assert.equal(view.statusLine, "unlimited · active");
  assert.equal(view.requestRows.length, 3);
  assert.deepEqual(view.requestRows[0], { time: "14:02", model: "kimi-k3", status: "200" });
  assert.deepEqual(view.requestRows[2], {
    time: "13:51",
    model: "DeepSeek-V3",
    status: "200",
  });
});

test("buildWidgetViewModel shows newest three requests regardless of API order", () => {
  const usage = usageFixture();
  const oldest = {
    at_ms: Date.parse("2026-12-31T10:00:00Z"),
    model: "old/model",
    status: 500,
  };
  usage.requests = [oldest, ...[...usage.requests].reverse()];
  const view = buildWidgetViewModel({ status: "ok", usage });
  assert.deepEqual(
    view.requestRows.map((row) => row.time),
    ["14:02", "13:58", "13:51"],
  );
  assert.equal(view.requestRows.some((row) => row.status === "500"), false);
});

test("buildWidgetViewModel pads fewer than three request rows", () => {
  const usage = usageFixture();
  usage.requests = usage.requests.slice(0, 1);
  const view = buildWidgetViewModel({ status: "ok", usage });
  assert.equal(view.requestRows.length, 3);
  assert.deepEqual(view.requestRows[1], { time: "", model: "", status: "" });
  assert.deepEqual(view.requestRows[2], { time: "", model: "", status: "" });
});

test("buildWidgetViewModel handles limited accounts and missing labels", () => {
  const usage = usageFixture({
    account: { plan_name: undefined, plan: "pro", model: "kimi-k3", unlimited: false },
  });
  const view = buildWidgetViewModel({ status: "ok", usage });
  assert.equal(view.planLine, "pro · kimi-k3");
  assert.equal(view.statusLine, "limited · active");
});

test("buildWidgetViewModel hides no-key, unauthorized and seatless states", () => {
  assert.equal(buildWidgetViewModel({ status: "no-key" }).hidden, true);
  assert.equal(buildWidgetViewModel({ status: "unauthorized" }).hidden, true);
  const seatless = usageFixture({ account: { seats: [] } });
  assert.equal(buildWidgetViewModel({ status: "ok", usage: seatless }).hidden, true);
  const missingSeats = usageFixture({ account: { seats: undefined } });
  delete missingSeats.account.seats;
  assert.equal(buildWidgetViewModel({ status: "ok", usage: missingSeats }).hidden, true);
});

test("buildWidgetViewModel uses muted dot while loading and error dot without data", () => {
  const loading = buildWidgetViewModel({ status: "loading" });
  assert.equal(loading.hidden, false);
  assert.equal(loading.dot, "muted");
  assert.equal(loading.requestRows.length, 3);

  const failed = buildWidgetViewModel({ status: "error", error: "network down" });
  assert.equal(failed.hidden, false);
  assert.equal(failed.dot, "error");
  assert.equal(failed.statusLine, "network down");
  assert.equal(failed.requestRows.length, 3);
});

test("buildWidgetViewModel retains last data with a healthy dot after a later error", () => {
  const view = buildWidgetViewModel({
    status: "error",
    error: "network down",
    usage: usageFixture(),
  });
  assert.equal(view.hidden, false);
  assert.equal(view.dot, "success");
  assert.equal(view.planLine, "Blast Pro · kimi-k3");
  assert.equal(view.requestRows[0].time, "14:02");
});
