import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { bridgeCall } from "./bridge"

/**
 * v1 surface: read + capture only. No update/move/delete — mutation of
 * existing cards stays a human act until the write-paths have more mileage.
 * Placement is deliberately absent from every schema: the store's occupancy
 * scan owns grid positions.
 */

const ok = (data: unknown) => {
  // MCP requires structuredContent to be a record — wrap arrays/primitives
  // so no executor op can ever produce an invalid tool result.
  const record =
    data !== null && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : { result: data }
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    structuredContent: record,
  }
}

const fail = (err: unknown) => ({
  content: [
    {
      type: "text" as const,
      text: err instanceof Error ? err.message : String(err),
    },
  ],
  isError: true as const,
})

const space = z
  .string()
  .optional()
  .describe(
    "Target space by label or id (case-insensitive label match). Omit to use the currently open space.",
  )

export function registerTools(server: McpServer) {
  server.registerTool(
    "duju_list_spaces",
    {
      title: "List duju spaces",
      description:
        "List all spaces (bento boards) in the duju vault with their card counts. Use this first to learn valid space names for other tools.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        return ok(await bridgeCall("list_spaces", {}))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_search_cards",
    {
      title: "Search duju cards",
      description:
        "Search cards across all spaces by text (matches titles, note/prompt bodies, URLs, domains, tags). Returns compact results with ids for duju_read_card. Empty query lists everything, newest first.",
      inputSchema: {
        query: z.string().optional().describe("Text to match. Omit or empty to list all cards."),
        type: z
          .enum(["note", "prompt", "url", "media", "file", "folder"])
          .optional()
          .describe("Restrict to one card type."),
        space,
        limit: z.number().int().min(1).max(100).optional().describe("Max results (default 25)."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("search_cards", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_read_card",
    {
      title: "Read a duju card",
      description:
        "Read one card in full by id (from duju_search_cards): note/prompt markdown, URL metadata and snapshot status, or file/media/folder details.",
      inputSchema: { id: z.string().describe("Card id.") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("read_card", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_capture_url",
    {
      title: "Capture a URL into duju",
      description:
        "Save a link as a URL card. Runs duju's full capture pipeline: fetches title/description/favicon and takes a full-page snapshot (may take up to ~1 minute for heavy pages). The card appears on the board immediately.",
      inputSchema: {
        url: z.string().url().describe("Absolute http(s) URL to capture."),
        space,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("capture_url", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_create_note",
    {
      title: "Create a duju note",
      description:
        "Create a markdown note card. Supports [[card-id|Label]] wikilinks to reference other cards (get ids via duju_search_cards).",
      inputSchema: {
        markdown: z.string().min(1).describe("Note body, markdown."),
        title: z.string().optional().describe("Card title. Derived from first line if omitted."),
        space,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("create_note", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_create_prompt",
    {
      title: "Create a duju prompt card",
      description:
        "Save a reusable prompt as a prompt card (duju is a personal directory; prompt cards are how prompts are collected and reused).",
      inputSchema: {
        content: z.string().min(1).describe("The prompt text."),
        title: z.string().optional().describe("Card title."),
        tags: z.array(z.string()).optional().describe("Short tags, e.g. ['writing','code-review']."),
        space,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("create_prompt", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_style_space",
    {
      title: "Style a duju space",
      description:
        "Change a space's visual design: background color, card spacing (gap), and card corner radius. Purely cosmetic and fully reversible — content and layout are untouched. Provide at least one property.",
      inputSchema: {
        space,
        bgColor: z
          .string()
          .max(60)
          .optional()
          .describe(
            'Any CSS color: "#0e1a12", "oklch(0.96 0.02 100)", "papayawhip". Pass "" or "default" to reset to the app background.',
          ),
        gap: z
          .number()
          .int()
          .min(0)
          .max(40)
          .optional()
          .describe("Card spacing in px, 0-40 (default 14)."),
        cardRadius: z
          .number()
          .int()
          .min(0)
          .max(24)
          .optional()
          .describe("Card corner radius in px, 0-24 (default 12)."),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("style_space", args))
      } catch (e) {
        return fail(e)
      }
    },
  )

  server.registerTool(
    "duju_import_file",
    {
      title: "Import a file into duju",
      description:
        "Copy a file from an absolute path on this Mac into the duju vault as a file/media card (images, txt, md, pdf, csv). The vault keeps its own copy.",
      inputSchema: {
        path: z.string().describe("Absolute path to the file, e.g. /Users/me/Desktop/chart.png"),
        space,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        return ok(await bridgeCall("import_file", args))
      } catch (e) {
        return fail(e)
      }
    },
  )
}
