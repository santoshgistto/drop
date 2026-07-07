import { ipcMain, net } from "electron"
import fs from "node:fs"
import path from "node:path"
import { getConfiguredRoot } from "./vault"

/**
 * URL metadata for pasted/dragged links: <title> / OG title, description, and
 * a favicon downloaded into vault/thumbs (cached per host). Regex-parsed on a
 * size-capped fetch — no HTML parser dependency, and every failure degrades to
 * "no metadata", never an error surfaced as such.
 */

export interface UrlMeta {
  title?: string
  description?: string
  /** vault-relative favicon path, served via duju:// */
  favicon?: string
}

const HTML_BYTE_CAP = 512 * 1024
const FETCH_TIMEOUT_MS = 8000

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&nbsp;": " ",
}
const decodeEntities = (s: string) =>
  s.replace(/&(?:amp|lt|gt|quot|nbsp|#39|#x27);/g, (m) => ENTITIES[m] ?? m).trim()

const metaContent = (html: string, patterns: RegExp[]): string | undefined => {
  for (const re of patterns) {
    const m = html.match(re)
    if (m?.[1]) return decodeEntities(m[1])
  }
  return undefined
}

/** property/name attribute order varies in the wild — match both. */
const og = (prop: string) => [
  new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i"),
  new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, "i"),
]

const fetchWithTimeout = async (url: string, accept: string) => {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
  try {
    return await net.fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: accept, "User-Agent": "duju/0.1 (+https://duju.directory)" },
    })
  } finally {
    clearTimeout(t)
  }
}

const FAVICON_EXT_BY_MIME: Record<string, string> = {
  "image/png": ".png",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/svg+xml": ".svg",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
}

const downloadFavicon = async (root: string, pageUrl: URL, html: string): Promise<string | undefined> => {
  const sanitizedHost = pageUrl.host.replace(/[^a-z0-9.-]/gi, "_")
  const thumbsDir = path.join(root, "vault", "thumbs")

  // Cached per host, whatever extension it landed with.
  try {
    const existing = fs.readdirSync(thumbsDir).find((f) => f.startsWith(`favicon-${sanitizedHost}.`))
    if (existing) return path.posix.join("vault", "thumbs", existing)
  } catch {
    /* thumbs dir may not exist yet */
  }

  const linkHref = metaContent(html, [
    /<link[^>]+rel=["'](?:shortcut icon|icon|apple-touch-icon)["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut icon|icon|apple-touch-icon)["']/i,
  ])
  const candidates = [
    ...(linkHref ? [new URL(linkHref, pageUrl).toString()] : []),
    new URL("/favicon.ico", pageUrl).toString(),
  ]

  for (const candidate of candidates) {
    try {
      const res = await fetchWithTimeout(candidate, "image/*")
      if (!res.ok) continue
      const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
      const ext = FAVICON_EXT_BY_MIME[mime]
      if (!ext) continue
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.byteLength === 0 || buf.byteLength > 1024 * 1024) continue
      fs.mkdirSync(thumbsDir, { recursive: true })
      const rel = path.posix.join("vault", "thumbs", `favicon-${sanitizedHost}${ext}`)
      fs.writeFileSync(path.join(root, rel), buf)
      return rel
    } catch {
      /* try next candidate */
    }
  }
  return undefined
}

/** Try oEmbed for YouTube/Vimeo — these block HTML scraping but expose a JSON API. */
const fetchOEmbed = async (rawUrl: string): Promise<{ title?: string; description?: string } | null> => {
  const ytMatch = rawUrl.match(/(?:youtu\.be\/|[?&]v=)([a-zA-Z0-9_-]{11})/)
  const vimeoMatch = rawUrl.match(/vimeo\.com\/(\d+)/)
  let endpoint: string | null = null
  if (ytMatch) endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`
  else if (vimeoMatch) endpoint = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(rawUrl)}`
  if (!endpoint) return null
  try {
    const res = await fetchWithTimeout(endpoint, "application/json")
    if (!res.ok) return null
    const data = (await res.json()) as { title?: string; author_name?: string }
    return { title: data.title, description: data.author_name ? `by ${data.author_name}` : undefined }
  } catch {
    return null
  }
}

export const fetchUrlMeta = async (rawUrl: string): Promise<UrlMeta> => {
  if (!/^https?:\/\//i.test(rawUrl)) return {}
  const root = getConfiguredRoot()
  const pageUrl = new URL(rawUrl)

  // Try oEmbed first for sites that block HTML scraping
  const oembed = await fetchOEmbed(rawUrl)
  if (oembed?.title) {
    // Still try to grab a favicon via HTML
    let favicon: string | undefined
    try {
      const res = await fetchWithTimeout(rawUrl, "text/html,application/xhtml+xml")
      if (res.ok) {
        const html = Buffer.from(await res.arrayBuffer()).subarray(0, HTML_BYTE_CAP).toString("utf8")
        favicon = root ? await downloadFavicon(root, pageUrl, html) : undefined
      }
    } catch { /* favicon is optional */ }
    return {
      title: oembed.title.slice(0, 200),
      description: oembed.description?.slice(0, 500),
      favicon,
    }
  }

  const res = await fetchWithTimeout(rawUrl, "text/html,application/xhtml+xml")
  if (!res.ok) return {}
  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
  if (mime && !mime.includes("html")) return {}

  const html = Buffer.from(await res.arrayBuffer()).subarray(0, HTML_BYTE_CAP).toString("utf8")

  const title =
    metaContent(html, og("og:title")) ??
    metaContent(html, [/<title[^>]*>([^<]+)<\/title>/i])
  const description =
    metaContent(html, og("og:description")) ?? metaContent(html, og("description"))

  const favicon = root ? await downloadFavicon(root, pageUrl, html) : undefined

  return {
    title: title?.slice(0, 200),
    description: description?.slice(0, 500),
    favicon,
  }
}

export const registerUrlMetaIpc = () => {
  ipcMain.handle("meta:fetchUrl", async (_e, url: string) => {
    try {
      return await fetchUrlMeta(url)
    } catch {
      return {}
    }
  })
}
