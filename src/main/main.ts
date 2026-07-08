import { app, BrowserWindow, clipboard, dialog, ipcMain, net, protocol, session, shell } from "electron"
import { pathToFileURL } from "node:url"
import path from "node:path"
import fs from "node:fs"
import { registerVaultIpc, getConfiguredRoot } from "./vault"
import { registerImportIpc } from "./import-files"
import { registerUrlMetaIpc } from "./url-meta"
import { registerClipsIpc } from "./clips"
import { initUpdater } from "./updater"
import { initMcpBridge } from "./mcp/bridge"
import { initMcp } from "./mcp/server"

// drop:// serves files from inside the vault (media thumbnails etc.) to the
// renderer without disabling webSecurity. Must be declared before app.ready.
protocol.registerSchemesAsPrivileged([
  { scheme: "drop", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
])

let mainWindow: BrowserWindow | null = null

const EMBED_REQUEST_HEADER_ORIGINS: Array<{ match: RegExp; origin: string }> = [
  { match: /(^|\.)youtube-nocookie\.com$/i, origin: "https://www.youtube-nocookie.com" },
  { match: /(^|\.)youtube\.com$/i, origin: "https://www.youtube.com" },
  { match: /(^|\.)ytimg\.com$/i, origin: "https://www.youtube.com" },
  { match: /(^|\.)vimeo\.com$/i, origin: "https://vimeo.com" },
  { match: /(^|\.)vimeocdn\.com$/i, origin: "https://vimeo.com" },
]

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    backgroundColor: "#171717",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      // Chromium's built-in PDF viewer (used by the file preview iframe)
      plugins: true,
    },
  })

  mainWindow.on("closed", () => {
    mainWindow = null
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    if (!app.isPackaged) mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    )
  }
}

// IPC handlers
registerVaultIpc()
registerImportIpc()
registerUrlMetaIpc()
registerClipsIpc()

/** Reveal a vault-relative or absolute path in Finder. */
ipcMain.handle("shell:reveal", (_e, target: string) => {
  const abs = path.isAbsolute(target) ? target : path.join(getConfiguredRoot() ?? "", target)
  if (!abs || !fs.existsSync(abs)) throw new Error("That item no longer exists on disk")
  shell.showItemInFolder(abs)
})

/** Open http(s) links in the default browser — nothing else. */
ipcMain.handle("shell:openExternal", (_e, url: string) => {
  if (!/^https?:\/\//i.test(url)) throw new Error("Only http(s) links can be opened")
  return shell.openExternal(url)
})
ipcMain.handle("clipboard:read", () => clipboard.readText())
ipcMain.handle("clipboard:write", (_e, text: string) => clipboard.writeText(text))

ipcMain.handle("dialog:selectImportPaths", async (_e, kind: "file" | "media" | "folder") => {
  const result = await dialog.showOpenDialog({
    title: kind === "folder" ? "Link folders" : kind === "media" ? "Import images" : "Import files",
    buttonLabel: "Add to board",
    properties: kind === "folder" ? ["openDirectory", "multiSelections"] : ["openFile", "multiSelections"],
    filters:
      kind === "media"
        ? [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "avif", "heic", "bmp", "tiff", "svg"] }]
        : kind === "file"
          ? [{ name: "Documents & code", extensions: ["txt", "md", "pdf", "csv", "html", "htm", "jsx", "tsx", "js", "ts", "css", "json"] }]
          : undefined,
  })
  return result.canceled ? [] : result.filePaths
})

ipcMain.handle("dialog:selectFolder", async () => {
  const result = await dialog.showOpenDialog({ properties: ["openDirectory"] })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle("fs:readDirectory", async (_e, dirPath: string) => {
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true })
  return entries.map((e) => ({ name: e.name, isDirectory: e.isDirectory() }))
})

app.on("ready", () => {
  // Serve vault files at drop://vault/<relative-path>, containment-checked.
  protocol.handle("drop", async (request) => {
    const root = getConfiguredRoot()
    if (!root) return new Response("no vault", { status: 404 })
    const url = new URL(request.url)
    const rel = decodeURIComponent(`${url.host}${url.pathname}`) // "vault/thumbs/x.png"
    const abs = path.normalize(path.join(root, rel))
    if (!abs.startsWith(path.normalize(root + path.sep))) {
      return new Response("forbidden", { status: 403 })
    }
    if (!fs.existsSync(abs)) return new Response("not found", { status: 404 })
    // Explicit content-type so Chromium's built-in viewers engage (PDF especially).
    const MIME: Record<string, string> = {
      ".pdf": "application/pdf",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".avif": "image/avif",
      ".svg": "image/svg+xml",
      ".bmp": "image/bmp",
      ".ico": "image/x-icon",
      ".txt": "text/plain; charset=utf-8",
      ".md": "text/plain; charset=utf-8",
      ".csv": "text/plain; charset=utf-8",
      ".html": "text/html; charset=utf-8",
      ".htm": "text/html; charset=utf-8",
      ".js": "text/plain; charset=utf-8",
      ".jsx": "text/plain; charset=utf-8",
      ".ts": "text/plain; charset=utf-8",
      ".tsx": "text/plain; charset=utf-8",
      ".css": "text/plain; charset=utf-8",
      ".json": "text/plain; charset=utf-8",
    }
    const mime = MIME[path.extname(abs).toLowerCase()]
    const upstream = await net.fetch(pathToFileURL(abs).toString())
    if (!mime) return upstream
    const headers = new Headers(upstream.headers)
    headers.set("content-type", mime)
    return new Response(upstream.body, { status: upstream.status, headers })
  })
  createWindow()

  // YouTube/Vimeo embeds reject requests without a proper web origin.
  // Rewrite the Origin + Referer headers so the embed iframe works in Electron.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    {
      urls: [
        "*://youtube-nocookie.com/*",
        "*://*.youtube-nocookie.com/*",
        "*://youtube.com/*",
        "*://*.youtube.com/*",
        "*://*.ytimg.com/*",
        "*://vimeo.com/*",
        "*://*.vimeo.com/*",
        "*://*.vimeocdn.com/*",
      ],
    },
    (details, callback) => {
      const url = new URL(details.url)
      const headerOrigin =
        EMBED_REQUEST_HEADER_ORIGINS.find(({ match }) => match.test(url.hostname))?.origin ?? url.origin
      details.requestHeaders["Origin"] = headerOrigin
      details.requestHeaders["Referer"] = `${headerOrigin}/`
      callback({ requestHeaders: details.requestHeaders })
    },
  )

  initUpdater(() => mainWindow)
  initMcpBridge(() => mainWindow)
  initMcp()
})

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit()
})

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
