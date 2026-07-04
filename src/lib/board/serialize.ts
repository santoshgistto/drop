import {
  BookOpen,
  Camera,
  Coffee,
  Dumbbell,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  LayoutGrid,
  Lightbulb,
  Music,
  Palette,
  Plane,
  ShoppingBag,
  Sparkles,
  Star,
  Terminal,
  type LucideIcon,
} from "lucide-react"
import type { SerializedCard, SpaceMeta, VaultSnapshot } from "./schema"
import type { Card, Space } from "./types"

/** lucide icon <-> name mapping for space metadata (main process stores names only). */
const ICON_BY_NAME: Record<string, LucideIcon> = {
  palette: Palette,
  terminal: Terminal,
  sparkles: Sparkles,
  "book-open": BookOpen,
  folder: Folder,
  "layout-grid": LayoutGrid,
  music: Music,
  camera: Camera,
  coffee: Coffee,
  dumbbell: Dumbbell,
  gamepad: Gamepad2,
  globe: Globe,
  "graduation-cap": GraduationCap,
  heart: Heart,
  lightbulb: Lightbulb,
  plane: Plane,
  "shopping-bag": ShoppingBag,
  star: Star,
}
const NAME_BY_ICON = new Map<LucideIcon, string>(
  Object.entries(ICON_BY_NAME).map(([name, icon]) => [icon, name]),
)

export const iconFromName = (name: string): LucideIcon => ICON_BY_NAME[name] ?? LayoutGrid
export const nameFromIcon = (icon: LucideIcon): string => NAME_BY_ICON.get(icon) ?? "layout-grid"

const contentFileFor = (type: "note" | "prompt", id: string) =>
  `${type === "note" ? "notes" : "prompts"}/${id}.md`

/** Runtime store state -> vault snapshot sent over IPC. */
export function toVaultSnapshot(spaces: Space[], cards: Card[], name = "duju"): VaultSnapshot {
  return {
    version: 1,
    name,
    spaces: spaces.map((space) => {
      const spaceCards = cards.filter((c) => c.spaceId === space.id)
      const content: Record<string, string> = {}
      const serialized: SerializedCard[] = spaceCards.map((c) => {
        const base = { id: c.id, title: c.title, grid: c.grid }
        switch (c.type) {
          case "note":
            content[c.id] = c.data.markdown
            return { ...base, type: "note", data: { file: contentFileFor("note", c.id) } }
          case "prompt":
            content[c.id] = c.data.body
            return {
              ...base,
              type: "prompt",
              data: { file: contentFileFor("prompt", c.id), model: c.data.model, tags: c.data.tags },
            }
          case "url":
            return { ...base, type: "url", data: c.data }
          case "file":
            return { ...base, type: "file", data: c.data }
          case "media":
            return { ...base, type: "media", data: c.data }
          case "folder":
            return { ...base, type: "folder", data: c.data }
        }
      })
      const meta: SpaceMeta = {
        id: space.id,
        label: space.label,
        icon: nameFromIcon(space.icon),
        ...(space.bgColor ? { bgColor: space.bgColor } : {}),
        ...(space.gap != null ? { gap: space.gap } : {}),
        ...(space.cardRadius != null ? { cardRadius: space.cardRadius } : {}),
      }
      return { meta, cards: serialized, content }
    }),
  }
}

/** Vault snapshot -> runtime store state. Invalid entries degrade, never crash the board. */
export function fromVaultSnapshot(snapshot: VaultSnapshot): { spaces: Space[]; cards: Card[] } {
  const spaces: Space[] = snapshot.spaces.map((s) => ({
    id: s.meta.id,
    label: s.meta.label,
    icon: iconFromName(s.meta.icon),
    ...(s.meta.bgColor ? { bgColor: s.meta.bgColor } : {}),
    ...(s.meta.gap != null ? { gap: s.meta.gap } : {}),
    ...(s.meta.cardRadius != null ? { cardRadius: s.meta.cardRadius } : {}),
  }))

  const cards: Card[] = []
  for (const space of snapshot.spaces) {
    for (const sc of space.cards) {
      const base = { id: sc.id, spaceId: space.meta.id, title: sc.title, grid: sc.grid }
      switch (sc.type) {
        case "note":
          cards.push({ ...base, type: "note", data: { markdown: space.content[sc.id] ?? "" } })
          break
        case "prompt":
          cards.push({
            ...base,
            type: "prompt",
            data: { body: space.content[sc.id] ?? "", model: sc.data.model, tags: sc.data.tags },
          })
          break
        case "url":
          cards.push({ ...base, type: "url", data: sc.data })
          break
        case "file":
          cards.push({ ...base, type: "file", data: sc.data })
          break
        case "media":
          cards.push({ ...base, type: "media", data: sc.data })
          break
        case "folder":
          cards.push({ ...base, type: "folder", data: sc.data })
          break
      }
    }
  }
  return { spaces, cards }
}
