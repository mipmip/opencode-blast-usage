import { Rpc } from "@opencode/plugin/rpc";

const seatSchema = {
  type: "object",
  properties: {
    tier: {
      anyOf: [
        { type: "string" },
        {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
          },
          additionalProperties: true,
        },
      ],
    },
    status: { type: "string" },
    models: {
      type: "array",
      items: { type: "string" },
    },
    allowance: {},
    requests_per_minute: { type: "number" },
  },
  additionalProperties: true,
} as const;

const accountSchema = {
  type: "object",
  properties: {
    kind: { type: "string" },
    plan: { type: "string" },
    plan_name: { type: "string" },
    model: { type: "string" },
    unlimited: { type: "boolean" },
    seats: {
      type: "array",
      items: seatSchema,
    },
  },
  required: ["seats"],
  additionalProperties: true,
} as const;

const requestSchema = {
  type: "object",
  properties: {
    at_ms: { type: "number" },
    asked: { type: "string" },
    model: { type: "string" },
    status: { type: "number" },
    chosen_by: { type: "string" },
  },
  required: ["at_ms", "model", "status"],
  additionalProperties: true,
} as const;

const errorSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
    status: { type: "number" },
  },
  required: ["message"],
  additionalProperties: false,
} as const;

export const BlastUsageRpc = Rpc.define({
  id: "opencode-blast-usage",
  methods: {
    getUsage: {
      input: {
        type: "object",
        properties: {
          baseUrl: { type: "string" },
        },
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          account: accountSchema,
          requests: {
            type: "array",
            items: requestSchema,
          },
        },
        required: ["account", "requests"],
        additionalProperties: false,
      },
      errors: {
        "no-key": errorSchema,
        config: errorSchema,
        unauthorized: errorSchema,
        "bad-response": errorSchema,
        network: errorSchema,
        http: errorSchema,
      },
    },
  },
  events: {},
});
