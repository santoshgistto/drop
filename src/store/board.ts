import { toast } from "sonner"
import { Folder } from "lucide-react"
import { create } from "zustand"

type LayoutItem = { i: string; x: number; y: number; w: number; h: number }
type Layout = LayoutItem[]
import { SEED_CARDS, SEED_SPACES } from "@/lib/board/seed"
import { fromVaultSnapshot, toVaultSnapshot } from "@/lib/board/serialize"
import {
  domainOf,
  GRID_COLS,
  isUrlText,
  SIZE_PRESETS,
  type Card,
  type CardType,
  type GridPos,
  type Space,
} from "@/lib/board/types"

/** Place new items at y: Infinity so the compactor fills gaps automatically.
 *  Distribute x across columns using the count of existing cards. */
function findNextPosition(cards: Card[], spaceId: string, w: number, h: number): { x: number; y: number } {
  const spaceCards = cards.filter((c) => c.spaceId === spaceId)
  if (spaceCards.length === 0) return { x: 0, y: 0 }
  // Find the bottom of existing cards and place after
  const maxY = spaceCards.reduce((max, c) => Math.max(max, c.grid.y + c.grid.h), 0)
  // Try to fit horizontally first on the last row
  const lastRowY = maxY - h
  for (let x = 0; x <= GRID_COLS - w; x++) {
    const overlaps = spaceCards.some(
      (c) => c.grid.x < x + w && c.grid.x + c.grid.w > x && c.grid.y < lastRowY + h && c.grid.y + c.grid.h > lastRowY,
    )
    if (!overlaps) return { x, y: lastRowY }
  }
  // No space on last row, append below
  return { x: 0, y: maxY }
}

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
  showGrid: boolean
  draftType: CardType | null
  focusedId: string | null
  hydrated: boolean
  /** Electron only: no vault location chosen yet — show the setup screen. */
  needsVaultSetup: boolean
  vaultPath: string | null
  vaultName: string

  /** Load the vault (Electron) or localStorage (web dev) into the store. */
  hydrate: () => Promise<void>
  /** First-run: pick a folder (Obsidian-style) and load or initialize it. */
  chooseVault: (mode: "create" | "open", name?: string) => Promise<void>
  /** Rename the vault: display name + folder on disk. */
  renameVault: (name: string) => Promise<void>
  /** Switch to a different existing vault folder. */
  switchVault: () => Promise<void>

  setSpace: (id: string) => void
  addSpace: (label: string, icon?: import("lucide-react").LucideIcon) => void
  renameSpace: (id: string, label: string) => void
  setSpaceBg: (id: string, bgColor: string) => void
  setSpaceGap: (id: string, gap: number) => void
  setSpaceCardRadius: (id: string, cardRadius: number) => void
  deleteSpace: (id: string) => void
  setQuery: (q: string) => void
  toggleArrange: () => void
  toggleGrid: () => void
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
  showGrid: false,
  draftType: null,
  focusedId: null,
  hydrated: false,
  needsVaultSetup: false,
  vaultPath: null,
  vaultName: "duju",

  hydrate: async () => {
    try {
      const vault = window.electronAPI?.vault
      if (!vault && navigator.userAgent.includes("Electron")) {
        // Running in Electron without the bridge = broken preload. Scream, don't whisper.
        console.error("Preload bridge missing — vault disabled, falling back to memory only")
        toast.error("Vault unavailable: preload bridge failed to load")
      }
      if (vault) {
        const status = await vault.status()
        if (!status.configured) {
          set({ needsVaultSetup: true, hydrated: true })
          return
        }
        set({ vaultPath: status.path })
        const snapshot = await vault.load()
        if (snapshot && snapshot.spaces.length > 0) {
          const { spaces, cards } = fromVaultSnapshot(snapshot)
          set({
            spaces,
            cards,
            spaceId: spaces[0]?.id ?? "dev",
            vaultName: snapshot.name,
            hydrated: true,
          })
          return
        }
        // Configured but empty vault: seed the board, then materialize it on disk.
        set({ hydrated: true })
        await vault.save(toVaultSnapshot(get().spaces, get().cards, get().vaultName))
        return
      }
      // Web dev fallback (pnpm dev:web): plain localStorage snapshot.
      const raw = localStorage.getItem("duju-vault")
      if (raw) {
        const { spaces, cards } = fromVaultSnapshot(JSON.parse(raw))
        set({ spaces, cards, spaceId: spaces[0]?.id ?? "dev" })
      }
    } catch (err) {
      console.error("vault hydrate failed; falling back to seed", err)
    } finally {
      set({ hydrated: true })
    }
  },

  chooseVault: async (mode, name) => {
    const vault = window.electronAPI?.vault
    if (!vault) return
    try {
      const result = await vault.choose(mode, name)
      if (!result) return // dialog cancelled
      if (result.error) {
        toast.error(result.error)
        return
      }
      set({
        needsVaultSetup: false,
        hydrated: false,
        vaultPath: result.path,
        vaultName: result.name ?? name ?? "duju",
      })
      await get().hydrate()
      toast.success(
        result.hasVault ? `Opened vault at ${result.path}` : `Vault created at ${result.path}`,
      )
    } catch (err) {
      console.error("vault choose failed", err)
      toast.error("Could not set up the vault — see console for details")
    }
  },

  renameVault: async (name) => {
    const vault = window.electronAPI?.vault
    const trimmed = name.trim()
    if (!trimmed) return
    if (!vault) {
      set({ vaultName: trimmed })
      return
    }
    try {
      const result = await vault.rename(trimmed)
      set({ vaultName: result.name, vaultPath: result.path })
      toast.success(`Vault renamed to "${result.name}"`)
    } catch (err) {
      console.error("vault rename failed", err)
      toast.error(err instanceof Error ? err.message : "Could not rename the vault")
    }
  },

  switchVault: async () => {
    await get().chooseVault("open")
  },

  setSpace: (id) => set({ spaceId: id, query: "", draftType: null, focusedId: null }),
  addSpace: (label, icon) => {
    const id = `space_${Date.now().toString(36)}`
    set((s) => ({
      spaces: [...s.spaces, { id, label, icon: icon ?? Folder }],
      spaceId: id,
      query: "",
      draftType: null,
      focusedId: null,
    }))
  },
  renameSpace: (id, label) =>
    set((s) => ({
      spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, label } : sp)),
    })),
  setSpaceBg: (id, bgColor) =>
    set((s) => ({
      spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, bgColor: bgColor || undefined } : sp)),
    })),
  setSpaceGap: (id, gap) =>
    set((s) => ({
      spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, gap } : sp)),
    })),
  setSpaceCardRadius: (id, cardRadius) =>
    set((s) => ({
      spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, cardRadius } : sp)),
    })),
  deleteSpace: (id) =>
    set((s) => {
      if (s.spaces.length <= 1) return s
      const spaces = s.spaces.filter((sp) => sp.id !== id)
      const cards = s.cards.filter((c) => c.spaceId !== id)
      const spaceId = s.spaceId === id ? spaces[0].id : s.spaceId
      return { spaces, cards, spaceId, query: "", draftType: null, focusedId: null }
    }),
  setQuery: (query) => set({ query }),
  toggleArrange: () => set((s) => ({ arrange: !s.arrange, draftType: null })),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  setFocused: (focusedId) => set({ focusedId }),

  showToast: (msg) => {
    toast.success(msg, { duration: 1600 })
  },

  startDraft: (type) => set({ draftType: type, arrange: false }),
  cancelDraft: () => set({ draftType: null }),

  commitDraft: (payload) => {
    const { draftType, spaceId, cards, spaces, showToast } = get()
    if (!draftType) return
    const defaultH = draftType === "prompt" || draftType === "media" ? 2 : 1
    const pos = findNextPosition(cards, spaceId, 2, defaultH)
    const card = buildCard(draftType, spaceId, payload, { ...pos, w: 2, h: defaultH })
    set((s) => ({ cards: [...s.cards, card], draftType: null }))
    const label = spaces.find((sp) => sp.id === spaceId)?.label
    showToast(`${card.type === "url" ? "Link" : card.type[0].toUpperCase() + card.type.slice(1)} saved to ${label}`)
  },

  addCaptured: (text) => {
    const { spaceId, cards, spaces, showToast } = get()
    const type: CardType = isUrlText(text) ? "url" : "note"
    const pos = findNextPosition(cards, spaceId, 2, 1)
    const card = buildCard(type, spaceId, { value: text }, { ...pos, w: 2, h: 1 })
    set((s) => ({ cards: [...s.cards, card] }))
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

/* ------------------------------------------------------------ write-behind
   Any change to spaces/cards persists to the vault (Electron) or localStorage
   (web dev) after a short debounce — RGL emits layout changes continuously
   during drags, and atomic writes in main keep the vault safe regardless. */
let saveTimer: ReturnType<typeof setTimeout> | undefined

useBoard.subscribe((state, prev) => {
  if (!state.hydrated) return
  if (state.cards === prev.cards && state.spaces === prev.spaces) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const { spaces, cards, vaultName } = useBoard.getState()
    const snapshot = toVaultSnapshot(spaces, cards, vaultName)
    const vault = window.electronAPI?.vault
    if (vault) {
      void vault.save(snapshot).catch((err) => {
        console.error("vault save failed", err)
        toast.error("Saving to vault failed — your last change may not be on disk")
      })
    } else {
      try {
        localStorage.setItem("duju-vault", JSON.stringify(snapshot))
      } catch {
        /* storage full/unavailable — non-fatal in web dev */
      }
    }
  }, 500)
})
