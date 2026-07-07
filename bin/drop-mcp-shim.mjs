#!/usr/bin/env node
/**
 * Drop MCP stdio shim — bridges stdio clients (Claude Desktop) to the
 * Streamable HTTP endpoint the running Drop app hosts on localhost.
 *
 * Zero dependencies. Reads the endpoint from Drop's discovery file:
 *   macOS: ~/Library/Application Support/drop/drop-mcp.json
 * Override with DROP_MCP_FILE=/path/to/drop-mcp.json.
 *
 * MCP stdio framing is newline-delimited JSON; the app's endpoint is
 * stateless JSON, so this is a pure line -> POST -> line proxy.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import readline from "node:readline"

const discoveryPath =
  process.env.DROP_MCP_FILE ??
  path.join(os.homedir(), "Library", "Application Support", "drop", "drop-mcp.json")

function loadDiscovery() {
  try {
    const d = JSON.parse(fs.readFileSync(discoveryPath, "utf8"))
    if (!d.url) throw new Error("malformed")
    return d
  } catch {
    process.stderr.write(
      `drop-mcp: cannot read ${discoveryPath} — enable the MCP server in Drop's Settings (Cmd+,) first.\n`,
    )
    process.exit(1)
  }
}

const { url } = loadDiscovery()

const rl = readline.createInterface({ input: process.stdin, terminal: false })

rl.on("line", async (line) => {
  const trimmed = line.trim()
  if (!trimmed) return
  let msg
  try {
    msg = JSON.parse(trimmed)
  } catch {
    return // not ours to fix
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(msg),
    })
    // Notifications get 202 + empty body — nothing to relay.
    if (res.status === 202) return
    const text = await res.text()
    if (!text) return
    // enableJsonResponse means plain JSON, but tolerate an SSE-framed reply.
    const payload = text.startsWith("event:") || text.startsWith("data:")
      ? text.split("\n").find((l) => l.startsWith("data:"))?.slice(5).trim()
      : text
    if (payload) process.stdout.write(payload.replace(/\n/g, "") + "\n")
  } catch (err) {
    // Only requests (with an id) expect an answer.
    if (msg.id !== undefined && msg.id !== null) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          error: {
            code: -32000,
            message: `drop unreachable at ${url} — launch Drop and make sure the MCP server is enabled in Settings. (${err.message})`,
          },
        }) + "\n",
      )
    }
  }
})

rl.on("close", () => process.exit(0))
