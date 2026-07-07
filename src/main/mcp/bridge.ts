import { ipcMain } from "electron"
import type { BrowserWindow } from "electron"
import { randomUUID } from "node:crypto"

/**
 * Why a bridge instead of touching the vault from main: the renderer store
 * is the single writer (in-memory truth + write-behind). MCP mutations must
 * flow through the same store actions a human click uses, or the app's next
 * save clobbers them. So: main receives the MCP call, ships it to the
 * renderer, the store executes, the result comes back.
 */

export interface BridgeError extends Error {
  code?: string
}

interface Pending {
  resolve: (v: unknown) => void
  reject: (e: Error) => void
  timer: NodeJS.Timeout
}

const pending = new Map<string, Pending>()

// capture_url waits on page load + full-page scroll capture; be generous.
const TIMEOUT_MS: Record<string, number> = { default: 20_000, capture_url: 120_000, import_file: 60_000 }

let getWindow: () => BrowserWindow | null = () => null

export function initMcpBridge(windowGetter: () => BrowserWindow | null) {
  getWindow = windowGetter
  ipcMain.on(
    "mcp:response",
    (_e, payload: { id: string; ok: boolean; data?: unknown; error?: string }) => {
      const p = pending.get(payload.id)
      if (!p) return
      pending.delete(payload.id)
      clearTimeout(p.timer)
      if (payload.ok) p.resolve(payload.data)
      else p.reject(new Error(payload.error ?? "Drop: operation failed"))
    },
  )
}

export function bridgeCall<T>(op: string, args: unknown): Promise<T> {
  const win = getWindow()
  if (!win || win.isDestroyed()) {
    const err: BridgeError = new Error(
      "The Drop window is not open. Open the Drop app window and retry — MCP operations run through the live board.",
    )
    err.code = "NO_WINDOW"
    return Promise.reject(err)
  }
  const id = randomUUID()
  const timeoutMs = TIMEOUT_MS[op] ?? TIMEOUT_MS.default
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`Drop: '${op}' timed out after ${timeoutMs / 1000}s`))
    }, timeoutMs)
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
    win.webContents.send("mcp:request", { id, op, args })
  })
}
