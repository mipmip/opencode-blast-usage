/** @jsxImportSource @opentui/solid */
import { For, type JSX } from "solid-js";
import { Plugin } from "@opencode/plugin/tui";
import type { ResolvedTheme } from "@opencode/theme/tui";
import { BlastUsageRpc } from "./rpc.js";
import {
  REFRESH_INTERVAL_MS,
  RPC_UNAVAILABLE_RETRY_DELAYS_MS,
  buildWidgetViewModel,
  refreshIntervalMs,
  type WidgetSnapshot,
  type WidgetViewModel,
} from "./widget.js";

function dotColor(
  theme: ResolvedTheme,
  dot: WidgetViewModel["dot"],
): ResolvedTheme["text"]["base"] {
  if (dot === "success") return theme.text.feedback.success.base;
  if (dot === "error") return theme.text.feedback.error.base;
  return theme.text.muted;
}

function BlastWidget(props: { view: WidgetViewModel; theme: ResolvedTheme }): JSX.Element {
  const view = props.view;
  return (
    <box flexDirection="column">
      <box flexDirection="row" gap={1}>
        <text fg={dotColor(props.theme, view.dot)}>●</text>
        <text fg={props.theme.text.base}>
          <b>Blast</b>
        </text>
      </box>
      <text fg={props.theme.text.base} wrapMode="none">
        {view.planLine || " "}
      </text>
      <text fg={props.theme.text.muted} wrapMode="none">
        {view.statusLine || " "}
      </text>
      <text> </text>
      <text fg={props.theme.text.muted} wrapMode="none">
        last requests
      </text>
      <For each={view.requestRows}>
        {(row) => (
          <box flexDirection="row" gap={1}>
            <text fg={props.theme.text.muted} width={5} wrapMode="none">
              {row.time || " "}
            </text>
            <text fg={props.theme.text.base} wrapMode="none">
              {row.model || " "}
            </text>
            <text fg={props.theme.text.muted} wrapMode="none">
              {row.status || " "}
            </text>
          </box>
        )}
      </For>
    </box>
  );
}

function rpcType(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const type = (error as Record<string, unknown>).type;
  return typeof type === "string" ? type : undefined;
}

function rpcMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === "string" && message) return message;
  }
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isHidden(snapshot: WidgetSnapshot): boolean {
  return buildWidgetViewModel(snapshot).hidden;
}

export default Plugin.define({
  id: "opencode-blast-usage",
  setup: (ctx) => {
    const options = ctx.options as Readonly<Record<string, unknown>>;
    const baseUrl =
      typeof options.baseUrl === "string" && options.baseUrl.trim()
        ? options.baseUrl.trim()
        : undefined;

    let last: WidgetSnapshot | null = null;
    let disposeWidget: (() => void) | null = null;
    let generation = 0;
    let notified: string | null = null;

    function renderWidget(): void {
      disposeWidget?.();
      disposeWidget = null;
      if (last !== null && isHidden(last)) return;
      const snapshot: WidgetSnapshot = last ?? { status: "loading" };
      const view = buildWidgetViewModel(snapshot);
      disposeWidget = ctx.ui.slot({
        append: "sidebar.content",
        render: () => <BlastWidget view={view} theme={ctx.theme} />,
      });
    }

    function notify(message: string): void {
      if (notified === message) return;
      notified = message;
      ctx.ui.toast.show({
        variant: "error",
        title: "Blast",
        message,
        duration: 6000,
      });
    }

    async function fetchUsageViaRpc(current: number): Promise<unknown> {
      const rpc = ctx.client.rpc(BlastUsageRpc);
      const input = baseUrl ? { baseUrl } : {};
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await rpc.getUsage(input);
        } catch (error) {
          if (
            rpcType(error) !== "rpc.unavailable" ||
            attempt >= RPC_UNAVAILABLE_RETRY_DELAYS_MS.length
          ) {
            throw error;
          }
          await delay(RPC_UNAVAILABLE_RETRY_DELAYS_MS[attempt] ?? 3_000);
          if (current !== generation) throw error;
        }
      }
    }

    async function refresh(): Promise<void> {
      const current = ++generation;
      try {
        const usage = (await fetchUsageViaRpc(current)) as WidgetSnapshot["usage"];
        if (current !== generation) return;
        notified = null;
        last = { status: "ok", usage };
        renderWidget();
      } catch (error) {
        if (current !== generation) return;
        const type = rpcType(error);
        if (type === "no-key" || type === "unauthorized" || type === "rpc.unavailable") {
          last = {
            status: type === "unauthorized" ? "unauthorized" : "no-key",
          };
          renderWidget();
          return;
        }
        const message = rpcMessage(error);
        notify(message);
        last = { status: "error", error: message, usage: last?.usage };
        renderWidget();
      }
    }

    renderWidget();
    void refresh();
    const timer = setInterval(() => void refresh(), refreshIntervalMs());

    return () => {
      generation += 1;
      clearInterval(timer);
      disposeWidget?.();
      disposeWidget = null;
    };
  },
});
