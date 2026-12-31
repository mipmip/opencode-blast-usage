import type { BlastRequest, BlastUsage } from "./usage.js";

export const REFRESH_INTERVAL_MS = 300_000;
export const MAX_REQUESTS = 3;
export const RPC_UNAVAILABLE_RETRY_DELAYS_MS = [250, 750, 1_500, 3_000];

export function refreshIntervalMs(
  env: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const raw = env.OPENCODE_BLAST_REFRESH_MS;
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return Math.max(100, Math.round(parsed));
  }
  return REFRESH_INTERVAL_MS;
}

export type WidgetStatus = "loading" | "ok" | "error" | "no-key" | "unauthorized";

export interface WidgetSnapshot {
  status: WidgetStatus;
  usage?: BlastUsage;
  error?: string;
}

export interface WidgetRow {
  time: string;
  model: string;
  status: string;
}

export interface WidgetViewModel {
  hidden: boolean;
  dot: "success" | "muted" | "error";
  planLine: string;
  statusLine: string;
  requestRows: WidgetRow[];
}

export function stripProviderPrefix(model: string | undefined): string {
  if (typeof model !== "string") return "";
  const trimmed = model.trim();
  if (!trimmed) return "";
  const index = trimmed.indexOf("/");
  return index === -1 ? trimmed : trimmed.slice(index + 1);
}

export function formatTime(atMs: number): string {
  const date = new Date(atMs);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function selectRecentRequests(
  requests: readonly BlastRequest[],
  limit = MAX_REQUESTS,
): BlastRequest[] {
  return [...requests].sort((a, b) => b.at_ms - a.at_ms).slice(0, limit);
}

function placeholderRow(): WidgetRow {
  return { time: "", model: "", status: "" };
}

function hiddenView(): WidgetViewModel {
  return {
    hidden: true,
    dot: "muted",
    planLine: "",
    statusLine: "",
    requestRows: [placeholderRow(), placeholderRow(), placeholderRow()],
  };
}

export function buildWidgetViewModel(snapshot: WidgetSnapshot): WidgetViewModel {
  if (snapshot.status === "no-key" || snapshot.status === "unauthorized") {
    return hiddenView();
  }

  const usage = snapshot.usage;
  const seats = usage?.account.seats;
  if (usage && (!Array.isArray(seats) || seats.length === 0)) {
    return hiddenView();
  }

  const errorWithoutData = snapshot.status === "error" && !usage;
  const dot = errorWithoutData ? "error" : usage ? "success" : "muted";

  let planLine = "";
  let statusLine = "";

  if (usage) {
    const account = usage.account;
    const planName = account.plan_name ?? account.plan ?? "Blast";
    const modelName = stripProviderPrefix(account.model);
    planLine = [planName, modelName].filter(Boolean).join(" · ");
    const unlimited = account.unlimited === false ? "limited" : "unlimited";
    const seatStatus = account.seats[0]?.status ?? "unknown";
    statusLine = `${unlimited} · ${seatStatus}`;
  } else if (errorWithoutData) {
    statusLine = snapshot.error ?? "Unavailable";
  } else if (snapshot.status === "loading") {
    statusLine = "Loading...";
  }

  const requestRows = usage
    ? selectRecentRequests(usage.requests).map((request) => ({
        time: formatTime(request.at_ms),
        model: stripProviderPrefix(request.model),
        status: String(request.status),
      }))
    : [];

  while (requestRows.length < MAX_REQUESTS) {
    requestRows.push(placeholderRow());
  }

  return {
    hidden: false,
    dot,
    planLine,
    statusLine,
    requestRows: requestRows.slice(0, MAX_REQUESTS),
  };
}
