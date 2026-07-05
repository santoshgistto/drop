import { ipcMain, nativeImage, net } from "electron"
import fs from "node:fs"
import path from "node:path"
import type { SerializedCard } from "../lib/board/schema"
import { getConfiguredRoot } from "./vault"
import { parseFrontmatter } from "./frontmatter"

/**
 * Finder drag-in (PLAN.md "Real capture"):
 *   directory  -> folder card (REFERENCE to the path — never copied; protects
 *                 against 40GB drops, per the folder-card decision)
 *   image      -> media card  (copied into vault/media, thumbnail in vault/thumbs)
 *   anything   -> file card   (copied into vault/files)
 */

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".heic", ".bmp", ".tiff", ".svg"])

let counter = 0
const nid = () => `card_${Date.now().toString(36)}_${counter++}`

const humanSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let v = bytes / 1024
  let u = 0
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024
    u++
  }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[u]}`
}

/** v0 allowlist: media plus these document types. Everything else is skipped
 *  with a toast — no zips, no apps, no surprises in the vault. */
export const ALLOWED_FILE_EXTS = new Set([".txt", ".md", ".pdf", ".csv", ".html", ".htm", ".jsx", ".tsx", ".js", ".ts", ".css", ".json"])

const KIND_BY_EXT: Record<string, string> = {
  ".pdf": "Document",
  ".md": "Markdown",
  ".txt": "Text",
  ".csv": "Data",
  ".json": "Data",
  ".html": "Web page",
  ".htm": "Web page",
  ".jsx": "React",
  ".tsx": "React",
  ".js": "Source",
  ".ts": "Source",
  ".css": "Styles",
}

const kindFor = (ext: string) => KIND_BY_EXT[ext] ?? (ext ? `${ext.slice(1).toUpperCase()} file` : "File")

/** Collision-safe destination inside the vault: name.ext, name-1.ext, … */
const uniqueDest = (dir: string, original: string): string => {
  const ext = path.extname(original)
  const base = path.basename(original, ext)
  for (let n = 0; ; n++) {
    const candidate = path.join(dir, `${base}${n > 0 ? `-${n}` : ""}${ext}`)
    if (!fs.existsSync(candidate)) return candidate
  }
}

const countEntries = (dir: string): number => {
  try {
    return fs.readdirSync(dir).filter((name) => !name.startsWith(".")).length
  } catch {
    return 0
  }
}

const importOne = (
  root: string,
  filePath: string,
  contentOut: Record<string, string>,
): SerializedCard | "skipped" | null => {
  let stat: fs.Stats
  try {
    stat = fs.statSync(filePath)
  } catch {
    return null
  }
  const id = nid()
  const title = path.basename(filePath)
  const grid = { x: 0, y: 0, w: 2, h: 1 } // placeholder; renderer places via findNextPosition

  if (stat.isDirectory()) {
    return {
      id,
      title,
      grid,
      type: "folder",
      data: { folderPath: filePath, itemCount: countEntries(filePath) },
    }
  }

  const ext = path.extname(filePath).toLowerCase()

  if (IMAGE_EXTS.has(ext)) {
    const dest = uniqueDest(path.join(root, "vault", "media"), title)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.copyFileSync(filePath, dest)

    let thumb: string | undefined
    let dims = ""
    let size: { width: number; height: number } | undefined
    try {
      const img = nativeImage.createFromPath(dest)
      if (!img.isEmpty()) {
        const { width, height } = img.getSize()
        size = { width, height }
        dims = ` · ${width}×${height}`
        const resized = width > 640 ? img.resize({ width: 640 }) : img
        const thumbAbs = path.join(root, "vault", "thumbs", `${id}.png`)
        fs.mkdirSync(path.dirname(thumbAbs), { recursive: true })
        fs.writeFileSync(thumbAbs, resized.toPNG())
        thumb = path.posix.join("vault", "thumbs", `${id}.png`)
      }
    } catch {
      /* svg/heic may not decode everywhere — hue placeholder renders instead */
    }

    return {
      id,
      title,
      grid: { ...grid, h: 2 },
      type: "media",
      data: {
        meta: `${ext.slice(1).toUpperCase()}${dims} · ${humanSize(stat.size)}`,
        hue: Math.floor(Math.random() * 360),
        vaultPath: path.posix.join("vault", "media", path.basename(dest)),
        thumb,
        ...size,
      },
    }
  }

  if (!ALLOWED_FILE_EXTS.has(ext)) return "skipped"

  // Markdown becomes a NATIVE note card — content imported into the vault's
  // notes/, editable in Milkdown, not a dead file reference. Obsidian-style
  // frontmatter is split off (title honored); the body is the note.
  if (ext === ".md" && stat.size <= 2 * 1024 * 1024) {
    try {
      const parsed = parseFrontmatter(fs.readFileSync(filePath, "utf8"))
      const fmTitle = typeof parsed.data.title === "string" ? parsed.data.title : ""
      contentOut[id] = parsed.content.replace(/^\n+/, "").replace(/\n+$/, "")
      return {
        id,
        title: fmTitle || path.basename(filePath, ext),
        grid: { ...grid, h: 2 },
        type: "note",
        data: { file: path.posix.join("notes", `${id}.md`) },
      }
    } catch {
      /* unreadable as text — fall through to the file-card copy */
    }
  }

  const dest = uniqueDest(path.join(root, "vault", "files"), title)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(filePath, dest)
  return {
    id,
    title,
    // html + pdf get preview snapshots — arrive 2 rows tall so they're visible
    grid: [".html", ".htm", ".pdf"].includes(ext) ? { ...grid, h: 2 } : grid,
    type: "file",
    data: {
      vaultPath: path.posix.join("vault", "files", path.basename(dest)),
      ext: ext.replace(".", ""),
      sizeLabel: `${humanSize(stat.size)} · ${kindFor(ext)}`,
    },
  }
}

const EXT_BY_MIME: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
  "image/bmp": ".bmp",
}

/** Download an http(s) image into vault/media and return a media card, or null
 *  if the URL isn't an image (caller falls back to a url card). */
const importImageUrl = async (root: string, url: string): Promise<SerializedCard | null> => {
  const res = await net.fetch(url, { headers: { Accept: "image/*,*/*;q=0.8" } })
  if (!res.ok) return null
  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
  const ext = EXT_BY_MIME[mime]
  if (!ext) return null
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.byteLength === 0 || buf.byteLength > 50 * 1024 * 1024) return null

  const id = nid()
  const urlName = (() => {
    try {
      const base = path.basename(new URL(url).pathname)
      return base && base !== "/" ? base : `image${ext}`
    } catch {
      return `image${ext}`
    }
  })()
  const named = urlName.toLowerCase().endsWith(ext) ? urlName : `${urlName}${ext}`
  const dest = uniqueDest(path.join(root, "vault", "media"), named)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, buf)

  let thumb: string | undefined
  let dims = ""
  let size: { width: number; height: number } | undefined
  try {
    const img = nativeImage.createFromBuffer(buf)
    if (!img.isEmpty()) {
      const { width, height } = img.getSize()
      size = { width, height }
      dims = ` · ${width}×${height}`
      const resized = width > 640 ? img.resize({ width: 640 }) : img
      const thumbAbs = path.join(root, "vault", "thumbs", `${id}.png`)
      fs.mkdirSync(path.dirname(thumbAbs), { recursive: true })
      fs.writeFileSync(thumbAbs, resized.toPNG())
      thumb = path.posix.join("vault", "thumbs", `${id}.png`)
    }
  } catch {
    /* undecodable (e.g. svg): keep the copy, hue placeholder renders */
  }

  return {
    id,
    title: path.basename(dest),
    grid: { x: 0, y: 0, w: 2, h: 2 },
    type: "media",
    data: {
      meta: `${ext.slice(1).toUpperCase()}${dims} · ${humanSize(buf.byteLength)}`,
      hue: Math.floor(Math.random() * 360),
      vaultPath: path.posix.join("vault", "media", path.basename(dest)),
      thumb,
      ...size,
    },
  }
}

export const registerImportIpc = () => {
  ipcMain.handle("vault:importImageUrl", async (_e, url: string) => {
    if (!/^https?:\/\//i.test(url)) return null
    const root = getConfiguredRoot()
    if (!root) throw new Error("No vault configured")
    try {
      return await importImageUrl(root, url)
    } catch {
      return null
    }
  })

  ipcMain.handle("vault:importFiles", (_e, paths: string[]) => {
    const root = getConfiguredRoot()
    if (!root) throw new Error("No vault configured")
    const cards: SerializedCard[] = []
    const skipped: string[] = []
    const content: Record<string, string> = {}
    for (const p of paths) {
      const result = importOne(root, p, content)
      if (result === "skipped") skipped.push(path.basename(p))
      else if (result) cards.push(result)
    }
    return { cards, skipped, content }
  })

  /** Pasted image bytes (clipboard) -> media card in the vault. */
  ipcMain.handle("vault:importImageBytes", (_e, data: ArrayBuffer, mime: string) => {
    const root = getConfiguredRoot()
    if (!root) throw new Error("No vault configured")
    const ext = EXT_BY_MIME[(mime || "").toLowerCase()] ?? ".png"
    const buf = Buffer.from(data)
    if (buf.byteLength === 0 || buf.byteLength > 50 * 1024 * 1024) return null
    const id = nid()
    const dest = uniqueDest(path.join(root, "vault", "media"), `pasted-image${ext}`)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, buf)
    let thumb: string | undefined
    let dims = ""
    let size: { width: number; height: number } | undefined
    try {
      const img = nativeImage.createFromBuffer(buf)
      if (!img.isEmpty()) {
        const { width, height } = img.getSize()
        size = { width, height }
        dims = ` · ${width}×${height}`
        const resized = width > 640 ? img.resize({ width: 640 }) : img
        const thumbAbs = path.join(root, "vault", "thumbs", `${id}.png`)
        fs.mkdirSync(path.dirname(thumbAbs), { recursive: true })
        fs.writeFileSync(thumbAbs, resized.toPNG())
        thumb = path.posix.join("vault", "thumbs", `${id}.png`)
      }
    } catch {
      /* keep the copy; hue placeholder renders */
    }
    return {
      id,
      title: path.basename(dest),
      grid: { x: 0, y: 0, w: 2, h: 2 },
      type: "media",
      data: {
        meta: `${ext.slice(1).toUpperCase()}${dims} · ${humanSize(buf.byteLength)}`,
        hue: Math.floor(Math.random() * 360),
        vaultPath: path.posix.join("vault", "media", path.basename(dest)),
        thumb,
        ...size,
      },
    } satisfies SerializedCard
  })
}
