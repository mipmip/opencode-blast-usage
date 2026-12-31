import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
let instanceCounter = 0;

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

export function createHarnessEnv(root, refreshMs) {
  const env = {
    PATH: process.env.PATH ?? "",
    HOME: join(root, "home"),
    XDG_CONFIG_HOME: join(root, "config"),
    XDG_DATA_HOME: join(root, "data"),
    XDG_STATE_HOME: join(root, "state"),
    XDG_CACHE_HOME: join(root, "cache"),
    TMUX_TMPDIR: join(root, "tmux"),
    SHELL: "/bin/sh",
    USER: process.env.USER ?? "user",
    LOGNAME: process.env.LOGNAME ?? process.env.USER ?? "user",
    TERM: "xterm-256color",
    TZ: "UTC",
    OPENCODE_DISABLE_AUTOUPDATE: "true",
    OPENCODE_DISABLE_LSP_DOWNLOAD: "1",
    OPENCODE_DISABLE_MODELS_FETCH: "1",
  };
  if (refreshMs !== undefined) {
    env.OPENCODE_BLAST_REFRESH_MS = String(refreshMs);
  }
  return env;
}

export function writeAuthFile(root, apiKey = "hyai-rt-e2e-test") {
  const dir = join(root, "auth");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "auth.json");
  writeFileSync(path, JSON.stringify({ api_key: apiKey }));
  return path;
}

export async function startTui(options = {}) {
  const { baseUrl, apiKey, refreshMs } = options;
  const root = mkdtempSync(join(tmpdir(), "opencode-blast-e2e-"));
  const env = createHarnessEnv(root, refreshMs);
  for (const key of [
    "HOME",
    "XDG_CONFIG_HOME",
    "XDG_DATA_HOME",
    "XDG_STATE_HOME",
    "XDG_CACHE_HOME",
    "TMUX_TMPDIR",
  ]) {
    mkdirSync(env[key], { recursive: true });
  }

  const authFile = apiKey ? writeAuthFile(root, apiKey) : undefined;
  const pluginOptions = { baseUrl };
  if (authFile) pluginOptions.authFile = authFile;

  const configDir = join(env.XDG_CONFIG_HOME, "opencode");
  mkdirSync(configDir, { recursive: true });
  writeFileSync(
    join(configDir, "opencode.json"),
    JSON.stringify(
      {
        session: { sidebar: "auto" },
        plugins: [{ package: repoRoot, options: pluginOptions }],
      },
      null,
      2,
    ),
  );

  instanceCounter += 1;
  const socket = `ocb-${process.pid}-${instanceCounter}`;
  const sessionId = `ses_e2e${process.pid}${instanceCounter}`;
  const tmuxPrefix = ["-L", socket, "-f", "/dev/null"];

  const tmux = (args, tmuxOptions = {}) =>
    spawnSync("tmux", [...tmuxPrefix, ...args], {
      encoding: "utf8",
      timeout: tmuxOptions.timeout ?? 5000,
      env: tmuxOptions.env ?? env,
    });

  const start = tmux(
    [
      "new-session",
      "-d",
      "-s",
      "t",
      "-x",
      "240",
      "-y",
      "50",
      "-c",
      repoRoot,
      `opencode --standalone --session ${sessionId}`,
    ],
    { env, timeout: 10000 },
  );
  if (start.error || start.status !== 0) {
    rmSync(root, { recursive: true, force: true });
    throw new Error(
      `Failed to start tmux/opencode: ${start.error?.message ?? start.stderr ?? start.stdout}`,
    );
  }

  const capture = () => {
    const result = tmux(["capture-pane", "-p", "-t", "t"]);
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`tmux capture failed: ${result.stderr.trim()}`);
    }
    return result.stdout;
  };

  const sendKeys = (...keys) => {
    const result = tmux(["send-keys", "-t", "t", ...keys]);
    if (result.status !== 0) throw new Error(`tmux send-keys failed: ${result.stderr.trim()}`);
  };

  const sendText = (text) => {
    const result = tmux(["send-keys", "-t", "t", "-l", text]);
    if (result.status !== 0) throw new Error(`tmux send-text failed: ${result.stderr.trim()}`);
  };

  const isAlive = () => {
    const result = tmux(["list-panes", "-t", "t", "-F", "#{pane_dead}"]);
    return !result.error && result.status === 0 && result.stdout.trim() === "0";
  };

  const waitFor = async (predicate, waitOptions = {}) => {
    const timeout = waitOptions.timeout ?? 15000;
    const interval = waitOptions.interval ?? 200;
    const label = waitOptions.label ?? "condition";
    const deadline = Date.now() + timeout;
    let last = "";
    while (Date.now() < deadline) {
      try {
        last = capture();
        if (predicate(last)) return last;
      } catch (error) {
        last = `capture error: ${error.message}`;
      }
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for ${label}. Last capture:\n${last}`);
  };

  const createSession = async () => {
    await waitFor((screen) => /Ask anything/.test(screen), {
      label: "OpenCode home prompt",
      timeout: 15000,
    });
    await sleep(2000);
    sendText("hi");
    sendKeys("Enter");
    await waitFor((screen) => /New session -\s/.test(screen), {
      label: "OpenCode session view",
      timeout: 15000,
    });
  };

  const close = async () => {
    tmux(["kill-server"]);
    await sleep(100);
    rmSync(root, { recursive: true, force: true });
  };

  return {
    root,
    socket,
    sessionId,
    authFile,
    capture,
    sendText,
    sendKeys,
    isAlive,
    waitFor,
    createSession,
    close,
  };
}

export async function waitUntil(predicate, options = {}) {
  const timeout = options.timeout ?? 8000;
  const interval = options.interval ?? 100;
  const label = options.label ?? "condition";
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

export { sleep };
