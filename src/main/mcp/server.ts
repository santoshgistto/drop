import { app, ipcMain } from "electron"
import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { registerTools } from "./tools"

/**
 * duju's MCP endpoint, hosted inside the app (the app is the vault's single
 * writer — see bridge.ts). Streamable HTTP, stateless JSON, loopback-only.
 *
 * OPT-IN: the server does not run unless the user enabled it in Settings.
 * The choice persists in the same file that serves as client discovery:
 *
 *   ~/Library/Application Support/duju/duju-mcp.json
 *   { "enabled": bool, "port": 48752, "url": "..." }
 *
 * NO AUTH YET (deliberate v1 simplification): loopback binding is the only
 * gate, so any local process can use the endpoint while enabled. Bearer-token
 * auth comes back in a security pass before public release.
 *
 * (Deliberately NOT userData: dev app name is the package name, packaged
 * it's "duju" — a name-derived path would break client configs between the
 * two, so it's pinned to a stable "duju" folder.)
 */

const DEFAULT_PORT = 48752
const PORT_TRIES = 10

export interface McpStatus {
  enabled: boolean
  running: boolean
  url: string | null
}

interface McpConfig {
  enabled: boolean
  port?: number
  url?: string
}

const configPath = () => {
  const dir = path.join(app.getPath("appData"), "duju")
  fs.mkdirSync(dir, { recursive: true })
  return path.join(dir, "duju-mcp.json")
}

const readConfig = (): McpConfig => {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), "utf8")) as Partial<McpConfig>
    return {
      enabled: raw.enabled === true, // opt-in: absent/legacy files mean off
      port: raw.port,
      url: raw.url,
    }
  } catch {
    return { enabled: false }
  }
}

const writeConfig = (c: McpConfig) => {
  fs.writeFileSync(configPath(), JSON.stringify(c, null, 2), { mode: 0o600 })
}

let httpServer: http.Server | null = null
let currentUrl: string | null = null

const listen = (server: http.Server, port: number) =>
  new Promise<number>((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.removeListener("listening", onListening)
      reject(err)
    }
    const onListening = () => {
      server.removeListener("error", onError)
      resolve(port)
    }
    server.once("error", onError)
    server.once("listening", onListening)
    server.listen(port, "127.0.0.1") // loopback only — never expose on LAN
  })

async function start(): Promise<McpStatus> {
  if (httpServer) return getStatus()

  const mcp = new McpServer({ name: "duju-mcp-server", version: app.getVersion() })
  registerTools(mcp)

  let boundPort = DEFAULT_PORT

  // Stateless: one transport per request, plain JSON responses (no SSE) —
  // keeps the stdio shim a trivial line <-> POST proxy.
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url ?? "/", "http://x").pathname
      if (pathname !== "/mcp") {
        res.writeHead(404).end()
        return
      }
      // Stateless server: no standalone SSE notification stream, no sessions.
      // Spec-correct answer to the client's GET (stream open) / DELETE
      // (session close) is 405 — SDK clients treat that as "not offered"
      // and proceed. A 404 here makes them abort the whole connection.
      if (req.method !== "POST") {
        res.writeHead(405, { allow: "POST" }).end()
        return
      }
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"))

      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined, // stateless
        enableJsonResponse: true,
        enableDnsRebindingProtection: true,
        // SDK compares the full Host header, port included.
        allowedHosts: [`127.0.0.1:${boundPort}`, `localhost:${boundPort}`],
      })
      res.on("close", () => void transport.close())
      await mcp.connect(transport)
      await transport.handleRequest(req, res, body)
    } catch (err) {
      console.error("mcp: request failed", err)
      if (!res.headersSent) res.writeHead(500).end()
    }
  })

  let port = DEFAULT_PORT
  for (let i = 0; i < PORT_TRIES; i++) {
    try {
      port = await listen(server, DEFAULT_PORT + i)
      break
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EADDRINUSE" || i === PORT_TRIES - 1) {
        console.error("mcp: could not bind a port — MCP disabled", err)
        return getStatus()
      }
    }
  }

  boundPort = port
  httpServer = server
  currentUrl = `http://127.0.0.1:${port}/mcp`
  writeConfig({ enabled: true, port, url: currentUrl })
  console.log(`mcp: listening at ${currentUrl}`)
  return getStatus()
}

function stop(): McpStatus {
  if (httpServer) {
    httpServer.close()
    httpServer = null
    currentUrl = null
    console.log("mcp: stopped")
  }
  const cfg = readConfig()
  writeConfig({ ...cfg, enabled: false })
  return getStatus()
}

function getStatus(): McpStatus {
  const cfg = readConfig()
  return {
    enabled: cfg.enabled,
    running: !!httpServer,
    url: currentUrl,
  }
}

/** Register IPC + honor the persisted opt-in on launch. */
export function initMcp() {
  ipcMain.handle("mcp:getStatus", () => getStatus())
  ipcMain.handle("mcp:setEnabled", async (_e, enabled: boolean) =>
    enabled ? start() : stop(),
  )
  app.on("before-quit", () => {
    // close the socket but DON'T flip the persisted flag — quitting the app
    // is not opting out; it should come back on next launch.
    httpServer?.close()
    httpServer = null
    currentUrl = null
  })
  if (readConfig().enabled) void start()
}
