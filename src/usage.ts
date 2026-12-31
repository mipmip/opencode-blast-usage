import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface BlastSeat {
  tier?: string;
  status?: string;
  models?: string[];
  allowance?: unknown;
  requests_per_minute?: number;
  [key: string]: unknown;
}

export interface BlastAccount {
  kind?: string;
  plan?: string;
  plan_name?: string;
  model?: string;
  unlimited?: boolean;
  seats: BlastSeat[];
  [key: string]: unknown;
}

export interface BlastRequest {
  at_ms: number;
  asked?: string;
  model: string;
  status: number;
  chosen_by?: string;
  [key: string]: unknown;
}

export interface BlastUsage {
  account: BlastAccount;
  requests: BlastRequest[];
}

export type UsageErrorKind =
  | "no-key"
  | "config"
  | "unauthorized"
  | "bad-response"
  | "network"
  | "http";

export class UsageError extends Error {
  readonly kind: UsageErrorKind;
  readonly status?: number;

  constructor(kind: UsageErrorKind, message: string, status?: number) {
    super(message);
    this.name = "UsageError";
    this.kind = kind;
    this.status = status;
  }
}

export interface ResolvedApiKey {
  apiKey: string;
  source: "authFile" | "env" | "default";
}

export interface ResolveApiKeyOptions {
  authFile?: unknown;
  env?: Readonly<Record<string, string | undefined>>;
  homeDir?: string;
}

export const DEFAULT_BASE_URL = "https://hostyourai.com/api/v1";
export const DEFAULT_TIMEOUT_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function expandHome(path: string, home: string): string {
  if (path === "~") return home;
  if (path.startsWith("~/")) return join(home, path.slice(2));
  return path;
}

function readKeyFromFile(path: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!isRecord(parsed)) return undefined;
    const key = parsed.api_key;
    if (typeof key !== "string") return undefined;
    const trimmed = key.trim();
    return trimmed ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

export function resolveApiKey(options: ResolveApiKeyOptions = {}): ResolvedApiKey | undefined {
  const home = options.homeDir ?? homedir();
  const env = options.env ?? process.env;

  if (typeof options.authFile === "string" && options.authFile.trim()) {
    const path = expandHome(options.authFile.trim(), home);
    const apiKey = readKeyFromFile(path);
    if (apiKey) return { apiKey, source: "authFile" };
  }

  const fromEnv = env.HYAI_API_KEY;
  if (typeof fromEnv === "string" && fromEnv.trim()) {
    return { apiKey: fromEnv.trim(), source: "env" };
  }

  const defaultPath = join(home, ".config", "hyai", "auth.json");
  const apiKey = readKeyFromFile(defaultPath);
  if (apiKey) return { apiKey, source: "default" };

  return undefined;
}

export function normalizeBaseUrl(value: unknown): string {
  const raw = typeof value === "string" && value.trim() ? value.trim() : DEFAULT_BASE_URL;
  const stripped = raw.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(stripped);
  } catch {
    throw new UsageError("config", `Invalid baseUrl: "${raw}"`);
  }
  if (parsed.protocol === "https:") return stripped;
  if (parsed.protocol === "http:") {
    const host = parsed.hostname.toLowerCase();
    const isLoopback =
      host === "localhost" ||
      host === "::1" ||
      host === "[::1]" ||
      /^127(?:\.\d{1,3}){3}$/.test(host);
    if (isLoopback) return stripped;
  }
  throw new UsageError(
    "config",
    "baseUrl must use https; http is only allowed for localhost/loopback",
  );
}

export interface FetchUsageOptions {
  baseUrl?: unknown;
  timeoutMs?: unknown;
}

function normalizeTimeout(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return DEFAULT_TIMEOUT_MS;
}

async function requestJson(
  url: string,
  apiKey: string,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController();
  const timeoutMessage = `HostYourAI Blast API request timed out after ${timeoutMs}ms`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new UsageError("network", timeoutMessage));
    }, timeoutMs);
  });
  deadline.catch(() => {});

  try {
    let response: Response;
    try {
      response = await Promise.race([
        fetch(url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            Accept: "application/json",
          },
          redirect: "error",
          signal: controller.signal,
        }),
        deadline,
      ]);
    } catch (error) {
      if (error instanceof UsageError) throw error;
      throw new UsageError(
        "network",
        controller.signal.aborted ? timeoutMessage : `Could not reach ${url}`,
      );
    }

    if (response.status === 401) {
      throw new UsageError(
        "unauthorized",
        "HostYourAI Blast API key was rejected (HTTP 401)",
        401,
      );
    }
    if (!response.ok) {
      throw new UsageError(
        "http",
        `HostYourAI Blast API returned HTTP ${response.status}`,
        response.status,
      );
    }

    try {
      return await Promise.race([response.json(), deadline]);
    } catch (error) {
      if (error instanceof UsageError) throw error;
      throw new UsageError(
        "bad-response",
        "HostYourAI Blast API response was not valid JSON",
      );
    }
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function parseSeat(raw: unknown): BlastSeat | undefined {
  if (!isRecord(raw)) return undefined;
  if (raw.tier !== undefined && typeof raw.tier !== "string") return undefined;
  if (raw.status !== undefined && typeof raw.status !== "string") return undefined;
  if (raw.requests_per_minute !== undefined && typeof raw.requests_per_minute !== "number") {
    return undefined;
  }
  if (raw.models !== undefined) {
    if (!Array.isArray(raw.models) || !raw.models.every((item) => typeof item === "string")) {
      return undefined;
    }
  }
  return { ...raw } as BlastSeat;
}

function parseAccount(body: unknown): BlastAccount | undefined {
  if (!isRecord(body)) return undefined;
  for (const field of ["kind", "plan", "plan_name", "model"] as const) {
    if (body[field] !== undefined && typeof body[field] !== "string") return undefined;
  }
  if (body.unlimited !== undefined && typeof body.unlimited !== "boolean") return undefined;
  if (body.seats !== undefined && !Array.isArray(body.seats)) return undefined;
  const seats: BlastSeat[] = [];
  if (Array.isArray(body.seats)) {
    for (const raw of body.seats) {
      const seat = parseSeat(raw);
      if (!seat) return undefined;
      seats.push(seat);
    }
  }
  return { ...body, seats };
}

function parseRequests(body: unknown): BlastRequest[] | undefined {
  if (!isRecord(body) || !Array.isArray(body.requests)) return undefined;
  const requests: BlastRequest[] = [];
  for (const raw of body.requests) {
    if (!isRecord(raw)) return undefined;
    if (typeof raw.at_ms !== "number" || !Number.isFinite(raw.at_ms)) return undefined;
    if (typeof raw.model !== "string") return undefined;
    if (typeof raw.status !== "number" || !Number.isFinite(raw.status)) return undefined;
    if (raw.asked !== undefined && typeof raw.asked !== "string") return undefined;
    if (raw.chosen_by !== undefined && typeof raw.chosen_by !== "string") return undefined;
    requests.push({ ...raw, at_ms: raw.at_ms, model: raw.model, status: raw.status } as BlastRequest);
  }
  return requests;
}

export async function fetchAccount(
  apiKey: string,
  options: FetchUsageOptions = {},
): Promise<BlastAccount> {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = normalizeTimeout(options.timeoutMs);
  const body = await requestJson(`${baseUrl}/blast/me`, apiKey, timeoutMs);
  const account = parseAccount(body);
  if (!account) {
    throw new UsageError(
      "bad-response",
      "HostYourAI Blast account response did not match the expected shape",
    );
  }
  return account;
}

export async function fetchRecentRequests(
  apiKey: string,
  options: FetchUsageOptions = {},
): Promise<BlastRequest[]> {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = normalizeTimeout(options.timeoutMs);
  const body = await requestJson(`${baseUrl}/route/last?limit=10`, apiKey, timeoutMs);
  const requests = parseRequests(body);
  if (!requests) {
    throw new UsageError(
      "bad-response",
      "HostYourAI Blast recent requests response did not match the expected shape",
    );
  }
  return requests;
}

export async function fetchBlastUsage(
  apiKey: string,
  options: FetchUsageOptions = {},
): Promise<BlastUsage> {
  const trimmedKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!trimmedKey) {
    throw new UsageError("no-key", "No HostYourAI Blast API key found");
  }
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = normalizeTimeout(options.timeoutMs);
  const [account, requests] = await Promise.all([
    fetchAccount(trimmedKey, { baseUrl, timeoutMs }),
    fetchRecentRequests(trimmedKey, { baseUrl, timeoutMs }),
  ]);
  return { account, requests };
}
