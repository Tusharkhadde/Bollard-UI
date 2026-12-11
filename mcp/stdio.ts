// Bollard UI MCP server. Speaks newline-delimited JSON-RPC on stdin/stdout.
// Run from the repo root: npm run mcp
import { getComponent, listComponents, searchComponents } from "../lib/mcp-tools"

const SERVER = { name: "bollard-ui", version: "0.1.0" }
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"]

const tools = [
  {
    name: "search_components",
    description:
      "Search Bollard UI components by the mistake they prevent. Uses the same ranking as the docs site. Returns install commands. The text content is JSON.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What the user might get wrong, e.g. 'extra zero payment' or 'caps lock'." },
        limit: { type: "number", description: "Max results, 1 to 20. Default 8." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_component",
    description:
      "Get one Bollard component: what it catches, its limits, props, server boundary, and the shadcn install command. Set includeDemo only when you need the example source. The text content is JSON.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Registry name, e.g. password-policy-input." },
        includeDemo: { type: "boolean", description: "Include the demo source. Default false." },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "list_components",
    description:
      "List Bollard components, optionally in one category. Categories are returned with every call. The text content is JSON.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Exact category name, e.g. Validators." },
        limit: { type: "number", description: "Max components, 1 to 20. Default 20." },
      },
      additionalProperties: false,
    },
  },
] as const

type CallArgs = Record<string, unknown>

function callTool(name: string, args: CallArgs) {
  if (name === "search_components") {
    const query = args.query
    if (typeof query !== "string" || !query.trim()) throw new Error("query must be a non-empty string")
    const limit = typeof args.limit === "number" ? args.limit : undefined
    return searchComponents(query, limit)
  }
  if (name === "get_component") {
    const component = args.name
    if (typeof component !== "string" || !component.trim()) throw new Error("name must be a non-empty string")
    return getComponent(component.trim(), args.includeDemo === true)
  }
  if (name === "list_components") {
    const category = typeof args.category === "string" ? args.category : undefined
    const limit = typeof args.limit === "number" ? args.limit : undefined
    return listComponents(category, limit)
  }
  throw new Error(`Unknown tool: ${name}`)
}

function respond(id: unknown, result: unknown) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n")
}

function fail(id: unknown, code: number, message: string) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n")
}

function onMessage(message: { id?: unknown; method?: string; params?: Record<string, unknown> }) {
  const { id, method, params = {} } = message
  if (!method) return
  if (method === "notifications/initialized" || method === "notifications/cancelled") return

  if (method === "initialize") {
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : PROTOCOLS[0]
    const protocolVersion = PROTOCOLS.includes(requested) ? requested : PROTOCOLS[0]
    respond(id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER,
    })
    return
  }
  if (method === "tools/list") {
    respond(id, { tools })
    return
  }
  if (method === "ping") {
    respond(id, {})
    return
  }
  if (method === "tools/call") {
    const name = params.name
    const args = (params.arguments ?? {}) as CallArgs
    if (typeof name !== "string") {
      fail(id, -32602, "tools/call requires a tool name")
      return
    }
    try {
      const data = callTool(name, args)
      respond(id, { content: [{ type: "text", text: JSON.stringify(data) }], isError: false })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tool failed"
      respond(id, { content: [{ type: "text", text: JSON.stringify({ error: message }) }], isError: true })
    }
    return
  }
  if (id !== undefined) fail(id, -32601, `Method not found: ${method}`)
}

let buffer = ""
process.stdin.setEncoding("utf8")
process.stdin.on("data", (chunk: string) => {
  buffer += chunk
  let newline = buffer.indexOf("\n")
  while (newline !== -1) {
    const line = buffer.slice(0, newline).trim()
    buffer = buffer.slice(newline + 1)
    if (line) {
      try {
        onMessage(JSON.parse(line) as { id?: unknown; method?: string; params?: Record<string, unknown> })
      } catch {
        fail(null, -32700, "Parse error")
      }
    }
    newline = buffer.indexOf("\n")
  }
})
