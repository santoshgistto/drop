import type { LucideIcon } from "lucide-react"

export type CardType = "url" | "note" | "prompt" | "file" | "media" | "folder"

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
}
export interface MediaData {
  meta: string
  /** Placeholder thumb hue until the vault serves real thumbnails. */
  hue: number
}
export interface FolderData {
  folderPath: string
  itemCount: number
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
    | { type: "folder"; data: FolderData }
  )

export interface Space {
  id: string
  label: string
  icon: LucideIcon
}

/** Named size presets used by the toolbar size-cycle. Free resize is also allowed in Arrange mode. */
export const SIZE_PRESETS: ReadonlyArray<{ w: number; h: number; label: string }> = [
  { w: 2, h: 2, label: "square" },    // small square
  { w: 4, h: 2, label: "rectangle" }, // wide rectangle
  { w: 4, h: 4, label: "big" },       // big square
]

export const GRID_COLS = 6
export const GRID_ROW_HEIGHT = 86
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
