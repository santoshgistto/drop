import { BrowserWindow, ipcMain } from "electron"
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import os from "node:os"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileP = promisify(execFile)
import { getConfiguredRoot } from "./vault"

/**
 * Web clips (PLAN.md v0.5, pulled forward): a snapshot of the page saved into
 * vault/clips/<cardId>.png. Snapshot-not-live-embed, per the long-standing
 * plan decision — a screenshot is better for a shoebox than an iframe.
 *
 * Captures run through a serial queue in ONE hidden, sandboxed BrowserWindow:
 * ten pasted links must not spawn ten Chromiums. The window is created lazily
 * and destroyed when the queue drains. Every failure resolves to null — the
 * url card simply keeps its favicon + description.
 */

const CAPTURE_W = 1280
const CAPTURE_H = 800
/** Full-page cap: infinite-scroll pages get cut here rather than producing 100k-px PNGs. */
const MAX_PAGE_H = 6000
const OUTPUT_W = 900
const LOAD_TIMEOUT_MS = 15000
const SETTLE_MS = 1800

interface Job {
  url: string
  cardId: string
  /** file:// capture of a vault-local html file (validated at enqueue) */
  local?: boolean
  resolve: (clip: string | null) => void
}

const queue: Job[] = []
let running = false
let win: BrowserWindow | null = null

const getWindow = (): BrowserWindow => {
  if (win && !win.isDestroyed()) return win
  win = new BrowserWindow({
    show: false,
    width: CAPTURE_W,
    height: CAPTURE_H,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // In-memory partition (no "persist:" prefix): capture visits get their
      // own cookie jar and — critically — their own session, so the
      // download-cancel policy below can't leak onto the main window's
      // default session (where it silently broke PDF-viewer saves, and its
      // absence before first capture let pages write to ~/Downloads —
      // an ambient TCC prompt the user never caused).
      partition: "clip-capture",
      // clips are read-only visits: no popups, no media autoplay noise
      autoplayPolicy: "user-gesture-required",
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  win.webContents.setAudioMuted(true)
  // Pages can auto-trigger downloads (attachment headers, ad scripts);
  // a hidden window must never be able to touch the user's disk.
  win.webContents.session.on("will-download", (e) => e.preventDefault())
  return win
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const loadWithTimeout = (w: BrowserWindow, url: string) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("load timeout")), LOAD_TIMEOUT_MS)
    w.webContents
      .loadURL(url)
      .then(() => {
        clearTimeout(timer)
        resolve()
      })
      .catch((err) => {
        clearTimeout(timer)
        reject(err)
      })
  })

const captureOne = async (job: Job): Promise<string | null> => {
  const root = getConfiguredRoot()
  if (!root) return null
  if (!job.local && !/^https?:\/\//i.test(job.url)) return null

  const w = getWindow()
  await loadWithTimeout(w, job.url)
  await sleep(SETTLE_MS) // lazy images, fonts, cookie banners settling

  // Full-page capture: scroll through to trigger lazy loading, measure the
  // document, grow the hidden window to (capped) full height, then shoot.
  let pageH = CAPTURE_H
  try {
    pageH = (await w.webContents.executeJavaScript(
      `(async () => {
        const d = document.scrollingElement || document.documentElement
        const cap = ${MAX_PAGE_H}
        for (let y = 0; y < Math.min(d.scrollHeight, cap); y += 700) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 120))
        }
        window.scrollTo(0, 0)
        return Math.min(Math.max(d.scrollHeight, ${CAPTURE_H}), cap)
      })()`,
      true,
    )) as number
  } catch {
    /* pages that block script eval fall back to viewport capture */
  }
  w.setContentSize(CAPTURE_W, Math.round(pageH))
  await sleep(450) // relayout after resize

  const image = await w.webContents.capturePage()
  w.setContentSize(CAPTURE_W, CAPTURE_H)
  if (image.isEmpty()) return null
  const resized = image.getSize().width > OUTPUT_W ? image.resize({ width: OUTPUT_W }) : image

  const rel = path.posix.join("vault", "clips", `${job.cardId}.png`)
  const abs = path.join(root, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, resized.toPNG())
  return rel
}

const drain = async () => {
  if (running) return
  running = true
  while (queue.length > 0) {
    const job = queue.shift()!
    try {
      job.resolve(await captureOne(job))
    } catch {
      job.resolve(null)
    }
  }
  running = false
  if (win && !win.isDestroyed()) {
    win.destroy()
    win = null
  }
}

export const registerClipsIpc = () => {
  ipcMain.handle("clips:capture", (_e, url: string, cardId: string) => {
    // ids become filenames — keep them boring
    if (!/^[\w-]+$/.test(cardId)) return null
    return new Promise<string | null>((resolve) => {
      queue.push({ url, cardId, resolve })
      void drain()
    })
  })

  // Preview snapshot for an imported local file — html renders through the
  // capture window (full pipeline, file://), pdf rasterizes natively via
  // Quick Look (qlmanage) with sips as fallback: zero deps, no viewer
  // chrome, deterministic. Same output location: vault/clips/<cardId>.png.
  // NOTE: unlike the FileViewer (which sandboxes local html with scripts
  // OFF), the html capture runs scripts for fidelity — contained by the
  // capture window's hardening (sandbox, downloads cancelled, popups denied).
  ipcMain.handle("clips:captureFile", async (_e, vaultRelPath: string, cardId: string) => {
    if (!/^[\w-]+$/.test(cardId)) return null
    const root = getConfiguredRoot()
    if (!root || typeof vaultRelPath !== "string") return null
    const ext = path.extname(vaultRelPath).toLowerCase()
    // containment: the path must resolve inside the vault
    const abs = path.resolve(root, vaultRelPath)
    if (!abs.startsWith(path.resolve(root) + path.sep)) return null
    if (!fs.existsSync(abs)) return null

    if (ext === ".html" || ext === ".htm") {
      return new Promise<string | null>((resolve) => {
        queue.push({ url: pathToFileURL(abs).href, cardId, local: true, resolve })
        void drain()
      })
    }
    if (ext === ".pdf") return pdfPreview(root, abs, cardId)
    return null
  })
}

/** First page of a PDF -> vault/clips/<cardId>.png via macOS-native tools. */
const pdfPreview = async (root: string, abs: string, cardId: string): Promise<string | null> => {
  if (process.platform !== "darwin") return null
  const rel = path.posix.join("vault", "clips", `${cardId}.png`)
  const out = path.join(root, rel)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "drop-pdf-"))
  try {
    // Quick Look thumbnailer: fast, first page, no chrome.
    await execFileP("qlmanage", ["-t", "-s", "1024", "-o", tmp, abs], { timeout: 15_000 })
    const produced = fs.readdirSync(tmp).find((f) => f.endsWith(".png"))
    if (produced) {
      fs.copyFileSync(path.join(tmp, produced), out)
      return rel
    }
    throw new Error("qlmanage produced nothing")
  } catch {
    try {
      // Fallback: sips renders page 1 directly to png.
      await execFileP("sips", ["-s", "format", "png", abs, "--out", out], { timeout: 15_000 })
      return fs.existsSync(out) ? rel : null
    } catch {
      return null
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
