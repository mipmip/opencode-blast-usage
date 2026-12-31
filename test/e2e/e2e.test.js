import test from "node:test";
import assert from "node:assert/strict";
import { createAccount, startMockBlastApi } from "./mock-server.js";
import { sleep, startTui, waitUntil } from "./harness.js";

async function withApp(mockOptions, tuiOptions, fn) {
  const mock = await startMockBlastApi(mockOptions);
  let app;
  try {
    app = await startTui({ baseUrl: mock.baseUrl, ...tuiOptions });
    await fn({ mock, app });
  } finally {
    if (app) await app.close();
    await mock.close();
  }
}

test("end-to-end OpenCode TUI scenarios", { timeout: 120000 }, async (t) => {
  await t.test("valid key shows plan, model, seat status and last three requests", async () => {
    await withApp({}, { apiKey: "hyai-rt-e2e-test" }, async ({ mock, app }) => {
      await app.createSession();
      const screen = await app.waitFor(
        (text) =>
          text.includes("Blast Pro · kimi-k3") &&
          text.includes("unlimited · active") &&
          text.includes("last requests"),
        { label: "Blast sidebar widget" },
      );
      assert.match(screen, /●\s+Blast/);
      assert.match(screen, /14:02\s+kimi-k3\s+200/);
      assert.match(screen, /13:58\s+kimi-k3\s+200/);
      assert.match(screen, /13:51\s+DeepSeek-V3\s+200/);

      const paths = mock.recorded.map((item) => item.pathname).sort();
      assert.deepEqual(paths, ["/api/v1/blast/me", "/api/v1/route/last"]);
      for (const item of mock.recorded) {
        assert.equal(item.authorization, "Bearer hyai-rt-e2e-test");
      }
      const last = mock.recorded.find((item) => item.pathname === "/api/v1/route/last");
      assert.equal(last.search, "?limit=10");
    });
  });

  await t.test("refresh updates data and a network error keeps the data with a toast", async () => {
    await withApp({}, { apiKey: "hyai-rt-e2e-test", refreshMs: 400 }, async ({ mock, app }) => {
      await app.createSession();
      await app.waitFor(
        (text) => text.includes("Blast Pro · kimi-k3") && text.includes("last requests"),
        { label: "initial Blast widget" },
      );

      mock.setAccount(createAccount({ plan_name: "Blast Max" }));
      await app.waitFor((text) => text.includes("Blast Max · kimi-k3"), {
        label: "refreshed Blast widget",
        timeout: 10000,
      });

      mock.setMode("network-error");
      const screen = await app.waitFor(
        (text) => /Could not reach|timed out/.test(text),
        { label: "network error toast", timeout: 10000 },
      );
      assert.match(screen, /Blast Max · kimi-k3/);
      assert.match(screen, /unlimited · active/);
      assert.match(screen, /last requests/);
      assert.match(screen, /14:02\s+kimi-k3\s+200/);
      assert.equal(app.isAlive(), true);
    });
  });

  await t.test("missing key hides the widget and keeps OpenCode alive", async () => {
    await withApp({}, {}, async ({ mock, app }) => {
      await app.createSession();
      await sleep(1200);
      const screen = app.capture();
      assert.doesNotMatch(screen, /last requests/);
      assert.doesNotMatch(screen, /Blast Pro/);
      assert.equal(mock.recorded.length, 0);
      assert.equal(app.isAlive(), true);
    });
  });

  await t.test("HTTP 401 hides the widget and keeps OpenCode alive", async () => {
    await withApp({ mode: "unauthorized" }, { apiKey: "hyai-rt-e2e-test" }, async ({ mock, app }) => {
      await app.createSession();
      await waitUntil(() => mock.recorded.length >= 1, { label: "unauthorized API request" });
      await sleep(800);
      const screen = app.capture();
      assert.doesNotMatch(screen, /last requests/);
      assert.doesNotMatch(screen, /Blast Pro/);
      assert.equal(app.isAlive(), true);
    });
  });

  await t.test("no seats hides the widget and keeps OpenCode alive", async () => {
    await withApp(
      { account: createAccount({ seats: [] }) },
      { apiKey: "hyai-rt-e2e-test" },
      async ({ mock, app }) => {
        await app.createSession();
        await waitUntil(() => mock.recorded.length >= 2, { label: "seatless account requests" });
        await sleep(800);
        const screen = app.capture();
        assert.doesNotMatch(screen, /last requests/);
        assert.doesNotMatch(screen, /Blast Pro/);
        assert.equal(app.isAlive(), true);
      },
    );
  });
});
