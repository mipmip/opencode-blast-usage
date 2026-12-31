import http from "node:http";

export function createAccount(overrides = {}) {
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

export function createRequests(overrides = {}) {
  const base = Date.parse("2026-12-31T14:02:00Z");
  return {
    requests: [
      {
        at_ms: base,
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: base - 240_000,
        asked: "kimi-k3",
        model: "moonshot/kimi-k3",
        status: 200,
        chosen_by: "router",
      },
      {
        at_ms: base - 660_000,
        asked: "deepseek",
        model: "deepseek-ai/DeepSeek-V3",
        status: 200,
        chosen_by: "router",
      },
    ],
    ...overrides,
  };
}

export function createMockState(options = {}) {
  return {
    account: options.account ?? createAccount(),
    requests: options.requests ?? createRequests(),
    mode: options.mode ?? "ok",
    recorded: [],
  };
}

export function handleMockRequest(state, request, respond) {
  state.recorded.push({
    method: request.method,
    pathname: request.pathname,
    search: request.search ?? "",
    authorization: request.authorization ?? null,
  });

  if (state.mode === "network-error") {
    respond.destroy();
    return;
  }
  if (state.mode === "unauthorized") {
    respond.json(401, { error: "unauthorized" });
    return;
  }
  if (state.mode === "server-error") {
    respond.json(500, { error: "server error" });
    return;
  }
  if (state.mode === "invalid-json") {
    respond.text(200, "not json");
    return;
  }

  if (request.method === "GET" && request.pathname.endsWith("/blast/me")) {
    respond.json(200, state.account);
    return;
  }
  if (
    request.method === "GET" &&
    request.pathname.endsWith("/route/last") &&
    request.searchParams.get("limit") === "10"
  ) {
    respond.json(200, state.requests);
    return;
  }
  respond.json(404, { error: "not found" });
}

export async function startMockBlastApi(options = {}) {
  const state = createMockState(options);
  const sockets = new Set();

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const respond = {
      json(status, body) {
        if (res.writableEnded) return;
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      },
      text(status, body) {
        if (res.writableEnded) return;
        res.writeHead(status, { "content-type": "text/plain" });
        res.end(body);
      },
      destroy() {
        req.socket.destroy();
      },
    };
    handleMockRequest(
      state,
      {
        method: req.method ?? "GET",
        pathname: url.pathname,
        search: url.search,
        searchParams: url.searchParams,
        authorization: req.headers.authorization,
      },
      respond,
    );
  });

  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;

  return {
    port,
    url: `http://127.0.0.1:${port}`,
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    recorded: state.recorded,
    setMode(mode) {
      state.mode = mode;
    },
    setAccount(account) {
      state.account = account;
    },
    setRequests(requests) {
      state.requests = requests;
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
