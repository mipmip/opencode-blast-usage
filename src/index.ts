import { Plugin } from "@opencode/plugin";
import { UsageError, fetchBlastUsage, resolveApiKey } from "./usage.js";
import { BlastUsageRpc } from "./rpc.js";

export default Plugin.define({
  id: "opencode-blast-usage",
  setup: async (ctx) => {
    const options = ctx.options as Readonly<Record<string, unknown>>;
    const optionAuthFile =
      typeof options.authFile === "string" && options.authFile.trim()
        ? options.authFile.trim()
        : undefined;
    const optionBaseUrl =
      typeof options.baseUrl === "string" && options.baseUrl.trim()
        ? options.baseUrl.trim()
        : undefined;

    const registration = await ctx.rpc.register(BlastUsageRpc, {
      getUsage: async (input: any, context: any) => {
        const parsed = (input ?? {}) as { baseUrl?: unknown };
        const inputBaseUrl =
          typeof parsed.baseUrl === "string" && parsed.baseUrl.trim()
            ? parsed.baseUrl.trim()
            : undefined;
        const baseUrl = inputBaseUrl ?? optionBaseUrl;

        const resolved = resolveApiKey({ authFile: optionAuthFile });
        if (!resolved) {
          return context.error("no-key", "No HostYourAI Blast API key found", {
            message: "No HostYourAI Blast API key found",
          });
        }

        try {
          return await fetchBlastUsage(resolved.apiKey, { baseUrl });
        } catch (error) {
          if (error instanceof UsageError) {
            return context.error(error.kind, error.message, {
              message: error.message,
              ...(typeof error.status === "number" ? { status: error.status } : {}),
            });
          }
          const message = error instanceof Error ? error.message : String(error);
          return context.error("network", message, { message });
        }
      },
    });

    return () => registration.dispose();
  },
});
