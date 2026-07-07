import type { LucideIcon } from "lucide-react"

export type CardType = "url" | "note" | "prompt" | "file" | "media" | "title"

export interface GridPos {
  x: number
  y: number
  w: number
  h: number
}

/** Per-type payloads — mirrors PLAN.md §2 so the vault/MCP layers stay trivial. */
export interface UrlData {
  url: string
  note?: string
  /** fetched og/meta description */
  description?: string
  /** vault-relative favicon path, served via drop:// */
  favicon?: string
  /** vault-relative page snapshot (vault/clips/<id>.png), served via drop:// */
  clip?: string
  /** which part of the (full-page) clip the card face shows: 0 = top, 100 = bottom */
  clipFocus?: number
  /** ISO timestamp of the snapshot */
  clipTakenAt?: string
}
export interface NoteData {
  markdown: string
}
export interface PromptData {
  body: string
  model: string
  tags?: string[]
}
export interface FileData {
  vaultPath: string
  ext: string
  sizeLabel: string
  /** Vault-relative rendered snapshot (html files), served via drop://. */
  preview?: string
  /** ISO timestamp of the preview — doubles as a cache-buster. */
  previewTakenAt?: string
}
export interface MediaData {
  meta: string
  /** Placeholder thumb hue when no real thumbnail exists. */
  hue: number
  /** Vault-relative path of the imported original (vault/media/…). */
  vaultPath?: string
  /** Vault-relative thumbnail path (vault/thumbs/<id>.png), served via drop://. */
  thumb?: string
  width?: number
  height?: number
  /** focal point for the card-face crop (object-position), 0-100 each axis */
  focusX?: number
  focusY?: number
}
export interface TitleData {
  text: string
}

interface CardBase {
  id: string
  spaceId: string
  title: string
  grid: GridPos
}

export type Card = CardBase &
  (
    | { type: "url"; data: UrlData }
    | { type: "note"; data: NoteData }
    | { type: "prompt"; data: PromptData }
    | { type: "file"; data: FileData }
    | { type: "media"; data: MediaData }
    | { type: "title"; data: TitleData }
  )

export interface Space {
  id: string
  label: string
  icon: LucideIcon
  bgColor?: string
  gap?: number
  cardRadius?: number
}

export const BG_PRESETS = [
  { label: "Default", value: "" },
  { label: "White", value: "#ffffff" },
  { label: "Warm", value: "#F4F3EE" },
  { label: "Cool", value: "#F0F2F5" },
  { label: "Sand", value: "#F5F0E8" },
  { label: "Mint", value: "#EEF5F0" },
  { label: "Lavender", value: "#F2EFF5" },
  { label: "Slate", value: "#E8EAED" },
  { label: "Dark", value: "#1a1a1a" },
  { label: "Charcoal", value: "#2a2a2a" },
] as const

export const GAP_PRESETS = [
  { label: "Tight", value: 6 },
  { label: "Default", value: 14 },
  { label: "Relaxed", value: 22 },
  { label: "Loose", value: 32 },
] as const

/** Named size presets used by the toolbar size-cycle. Free resize is also allowed in Arrange mode. */
export const SIZE_PRESETS: ReadonlyArray<{ w: number; h: number; label: string }> = [
  { w: 2, h: 2, label: "tiny" },      // tiny square
  { w: 4, h: 4, label: "square" },    // small square
  { w: 8, h: 4, label: "rectangle" }, // wide rectangle
  { w: 8, h: 8, label: "big" },       // big square
]

export const GRID_COLS = 12
export const GRID_ROW_HEIGHT = 43
export const GRID_MARGIN: readonly [number, number] = [14, 14]

export const domainOf = (url: string) =>
  url
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .replace(/^www\./, "")

export const isUrlText = (v: string) => {
  const t = v.trim()
  return /^https?:\/\//i.test(t) || (/\.[a-z]{2,}(\/|$)/i.test(t) && !t.includes(" "))
}
