import { create } from "zustand"
import type { Layout } from "react-grid-layout"
import { SEED_CARDS, SEED_SPACES } from "@/lib/board/seed"
import {
  domainOf,
  isUrlText,
  SIZE_PRESETS,
  type Card,
  type CardType,
  type GridPos,
  type Space,
} from "@/lib/board/types"

let counter = 0
const nid = () => `card_${Date.now().toString(36)}_${counter++}`

export interface DraftPayload {
  value: string
  title?: string
}

interface BoardState {
  spaces: Space[]
  cards: Card[]
  spaceId: string
  query: string
  arrange: boolean
  draftType: CardType | null
  focusedId: string | null
  toast: string | null

  setSpace: (id: string) => void
  setQuery: (q: string) => void
  toggleArrange: () => void
  setFocused: (id: string | null) => void
  showToast: (msg: string) => void

  startDraft: (type: CardType) => void
  cancelDraft: () => void
  commitDraft: (payload: DraftPayload) => void
  addCaptured: (text: string) => void

  renameCard: (id: string, title: string) => void
  patchData: (id: string, patch: Record<string, unknown>) => void
  removeCard: (id: string) => void
  cycleSize: (id: string) => void
  setCardSize: (id: string, w: number, h: number) => void
  applyLayout: (layout: Layout) => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

const buildCard = (
  type: CardType,
  spaceId: string,
  payload: DraftPayload,
  grid: GridPos,
): Card => {
  const base = { id: nid(), spaceId, grid }
  switch (type) {
    case "url": {
      const url = /^https?:\/\//i.test(payload.value) ? payload.value : `https://${payload.value}`
      return { ...base, type, title: domainOf(url), data: { url, note: "" } }
    }
    case "note": {
      const firstLine = payload.value.split("\n")[0]
      const title = firstLine.length > 42 ? `${firstLine.slice(0, 42)}…` : firstLine
      return {
        ...base,
        type,
        title,
        grid: { ...grid, h: payload.value.length > 120 ? 2 : 1 },
        data: { markdown: payload.value },
      }
    }
    case "prompt":
      return {
        ...base,
        type,
        title: payload.title || "Untitled prompt",
        grid: { ...grid, h: 2 },
        data: { body: payload.value, model: "claude" },
      }
    // The three below get real content from Finder drops once the Electron shell lands.
    case "file":
      return {
        ...base,
        type,
        title: "dropped-file.pdf",
        data: { vaultPath: "vault/files/dropped-file.pdf", ext: "pdf", sizeLabel: "1.2 MB · Document" },
      }
    case "media":
      return {
        ...base,
        type,
        title: "Dropped image",
        grid: { ...grid, h: 2 },
        data: { meta: "PNG · 1920×1080", hue: Math.floor(Math.random() * 360) },
      }
    case "folder":
      return {
        ...base,
        type,
        title: "Dropped folder",
        data: { folderPath: "~/Downloads/dropped-folder", itemCount: 17 },
      }
  }
}

export const useBoard = create<BoardState>((set, get) => ({
  spaces: SEED_SPACES,
  cards: SEED_CARDS,
  spaceId: "dev",
  query: "",
  arrange: false,
  draftType: null,
  focusedId: null,
  toast: null,

  setSpace: (id) => set({ spaceId: id, draftType: null, focusedId: null }),
  setQuery: (query) => set({ query }),
  toggleArrange: () => set((s) => ({ arrange: !s.arrange, draftType: null })),
  setFocused: (focusedId) => set({ focusedId }),

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: msg })
    toastTimer = setTimeout(() => set({ toast: null }), 1600)
  },

  startDraft: (type) => set({ draftType: type, arrange: false }),
  cancelDraft: () => set({ draftType: null }),

  commitDraft: (payload) => {
    const { draftType, spaceId, spaces, showToast } = get()
    if (!draftType) return
    const card = buildCard(draftType, spaceId, payload, { x: 0, y: 0, w: 2, h: 1 })
    set((s) => ({ cards: [card, ...s.cards], draftType: null }))
    const label = spaces.find((sp) => sp.id === spaceId)?.label
    showToast(`${card.type === "url" ? "Link" : card.type[0].toUpperCase() + card.type.slice(1)} saved to ${label}`)
  },

  addCaptured: (text) => {
    const { spaceId, spaces, showToast } = get()
    const type: CardType = isUrlText(text) ? "url" : "note"
    const card = buildCard(type, spaceId, { value: text }, { x: 0, y: 0, w: 2, h: 1 })
    set((s) => ({ cards: [card, ...s.cards] }))
    const label = spaces.find((sp) => sp.id === spaceId)?.label
    showToast(`${type === "url" ? "Link" : "Note"} saved to ${label}`)
  },

  renameCard: (id, title) =>
    set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, title } : c)) })),

  patchData: (id, patch) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === id ? ({ ...c, data: { ...c.data, ...patch } } as Card) : c,
      ),
    })),

  removeCard: (id) =>
    set((s) => ({
      cards: s.cards.filter((c) => c.id !== id),
      focusedId: s.focusedId === id ? null : s.focusedId,
    })),

  cycleSize: (id) =>
    set((s) => ({
      cards: s.cards.map((c) => {
        if (c.id !== id) return c
        const idx = SIZE_PRESETS.findIndex((p) => p.w === c.grid.w && p.h === c.grid.h)
        const next = SIZE_PRESETS[(idx + 1) % SIZE_PRESETS.length]
        return { ...c, grid: { ...c.grid, w: next.w, h: next.h } }
      }),
    })),

  setCardSize: (id, w, h) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === id ? { ...c, grid: { ...c.grid, w, h } } : c
      ),
    })),

  /** Sync RGL's compacted layout back into card state (drag, resize, reflow). */
  applyLayout: (layout) =>
    set((s) => ({
      cards: s.cards.map((c) => {
        const item = layout.find((l) => l.i === c.id)
        if (!item) return c
        const { x, y, w, h } = item
        if (x === c.grid.x && y === c.grid.y && w === c.grid.w && h === c.grid.h) return c
        return { ...c, grid: { x, y, w, h } }
      }),
    })),
}))
