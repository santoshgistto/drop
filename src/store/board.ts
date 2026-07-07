import { toast } from "sonner"
import { Folder } from "lucide-react"
import { create } from "zustand"
import { temporal } from "zundo"

type LayoutItem = { i: string; x: number; y: number; w: number; h: number }
type Layout = LayoutItem[]
import { BOOTSTRAP_SPACE_ID, createBootstrapBoard } from "@/lib/board/seed"
import { fromVaultSnapshot, toVaultSnapshot } from "@/lib/board/serialize"
import {
  domainOf,
  GRID_COLS,
  GRID_ROW_HEIGHT,
  isUrlText,
  SIZE_PRESETS,
  type Card,
  type CardType,
  type GridPos,
  type Space,
} from "@/lib/board/types"

/** First free w×h slot, scanning the occupancy top-to-bottom, left-to-right.
 *  Guaranteed collision-free for arbitrary card sizes (the previous last-row
 *  heuristic could overlap existing cards, which visually clipped new media). */
function findNextPosition(
  cards: Card[],
  spaceId: string,
  w: number,
  h: number
): { x: number; y: number } {
  const spaceCards = cards.filter((c) => c.spaceId === spaceId)
  if (spaceCards.length === 0) return { x: 0, y: 0 }
  const maxY = spaceCards.reduce(
    (max, c) => Math.max(max, c.grid.y + c.grid.h),
    0
  )
  const collides = (x: number, y: number) =>
    spaceCards.some(
      (c) =>
        c.grid.x < x + w &&
        c.grid.x + c.grid.w > x &&
        c.grid.y < y + h &&
        c.grid.y + c.grid.h > y
    )
  for (let y = 0; y <= maxY; y++) {
    for (let x = 0; x <= GRID_COLS - w; x++) {
      if (!collides(x, y)) return { x, y }
    }
  }
  return { x: 0, y: maxY }
}

let counter = 0
const nid = () => `card_${Date.now().toString(36)}_${counter++}`

/** Masonry-true tile sizing: pick a width, then derive the row count from the
 *  MEASURED column width so the cell's pixel aspect matches the image's.
 *  The card shell is shaped by the image — no crop, no cover-up backdrop. */
const mediaGridFor = (
  data: { width?: number; height?: number },
  cellWidth: number
): { w: number; h: number } => {
  if (!data.width || !data.height) return { w: 4, h: 4 }
  const ar = data.width / data.height
  const w = ar >= 1.6 ? 6 : 4
  const h = Math.round(
    (w * cellWidth * (data.height / data.width)) / GRID_ROW_HEIGHT
  )
  return { w, h: Math.min(10, Math.max(2, h)) }
}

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
  focusedId: string | null
  mediaAdjustRequestId: string | null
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
  /** Measured gridstack column width (px), used for aspect-true media sizing. */
  cellWidth: number
  setCellWidth: (px: number) => void
  /** Finder drop / browse: import absolute paths into the vault as cards. */
  importFiles: (paths: string[]) => Promise<void>
  /** Browser drops: dragged images/links become media/url cards, text becomes a note. */
  importDraggedContent: (payload: {
    urls: string[]
    text: string
  }) => Promise<void>
  /** Clipboard image paste -> media card in the vault. */
  importImageBytes: (data: ArrayBuffer, mime: string) => Promise<void>
  /** Enrich a url card with fetched title/description/favicon. */
  fetchUrlMeta: (cardId: string) => Promise<void>
  /** Snapshot the page into vault/clips and attach it to the card. */
  captureClip: (cardId: string) => Promise<void>
  /** Render an imported html file to a preview image (best-effort). */
  captureFilePreview: (cardId: string) => Promise<void>
  /** Reveal a card's backing file/folder in Finder. */
  revealCard: (id: string) => void
  /** Open a url card in the default browser. */
  openUrlCard: (id: string) => void
  setFocused: (id: string | null) => void
  openMediaAdjust: (id: string) => void
  setMediaAdjustRequest: (id: string | null) => void
  settingsOpen: boolean
  setSettingsOpen: (open: boolean) => void
  captureOpen: boolean
  setCaptureOpen: (open: boolean) => void
  /** Card to briefly highlight so the eye can find where a capture landed. */
  pulseId: string | null
  setPulseId: (id: string | null) => void
  showToast: (msg: string) => void

  /** MCP entry point: create a card in a specific space (not necessarily the
   *  open one), reusing the exact click-path logic. Returns the card. */
  addCardTo: (
    spaceId: string,
    type: CardType,
    payload: DraftPayload,
    tags?: string[]
  ) => Card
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
  grid: GridPos
): Card => {
  const base = { id: nid(), spaceId, grid }
  switch (type) {
    case "url": {
      const url = /^https?:\/\//i.test(payload.value)
        ? payload.value
        : `https://${payload.value}`
      return { ...base, type, title: domainOf(url), data: { url, note: "" } }
    }
    case "note": {
      const firstLine = payload.value.split("\n")[0]
      const title =
        firstLine.length > 42 ? `${firstLine.slice(0, 42)}…` : firstLine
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
        data: {
          vaultPath: "vault/files/dropped-file.pdf",
          ext: "pdf",
          sizeLabel: "1.2 MB · Document",
        },
      }
    case "media":
      return {
        ...base,
        type,
        title: "Dropped image",
        grid: { ...grid, h: 2 },
        data: { meta: "PNG · 1920×1080", hue: Math.floor(Math.random() * 360) },
      }
    case "title":
      return {
        ...base,
        type,
        title: payload.value || "Section",
        grid: { ...grid, w: GRID_COLS, h: 2 },
        data: { text: payload.value || "Section" },
      }
  }
}

export const useBoard = create<BoardState>()(
  temporal(
    (set, get) => ({
      ...createBootstrapBoard(),
      query: "",
      arrange: false,
      showGrid: false,
      cellWidth: 200,
      setCellWidth: (px) => {
        if (px > 40 && Math.abs(px - get().cellWidth) > 2)
          set({ cellWidth: px })
      },
      focusedId: null,
      mediaAdjustRequestId: null,
      hydrated: false,
      needsVaultSetup: false,
      vaultPath: null,
      vaultName: "duju",

      hydrate: async () => {
        try {
          const vault = window.electronAPI?.vault
          if (!vault && navigator.userAgent.includes("Electron")) {
            // Running in Electron without the bridge = broken preload. Scream, don't whisper.
            console.error(
              "Preload bridge missing — vault disabled, falling back to memory only"
            )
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
                spaceId: spaces[0]?.id ?? BOOTSTRAP_SPACE_ID,
                vaultName: snapshot.name,
                hydrated: true,
              })
              return
            }
            // Configured but empty vault: materialize the minimal bootstrap state.
            const bootstrap = createBootstrapBoard()
            set({ ...bootstrap, hydrated: true })
            await vault.save(
              toVaultSnapshot(
                bootstrap.spaces,
                bootstrap.cards,
                get().vaultName
              )
            )
            return
          }
          // Web dev fallback (pnpm dev:web): plain localStorage snapshot.
          const raw = localStorage.getItem("duju-vault")
          if (raw) {
            const { spaces, cards } = fromVaultSnapshot(JSON.parse(raw))
            if (spaces.length > 0) {
              set({
                spaces,
                cards,
                spaceId: spaces[0]?.id ?? BOOTSTRAP_SPACE_ID,
              })
            }
          }
        } catch (err) {
          console.error(
            "vault hydrate failed; falling back to bootstrap state",
            err
          )
        } finally {
          set({ hydrated: true })
          // The bootstrap -> vault transition must never be undoable: Cmd+Z would
          // revert to the initial helper content and the write-behind would persist
          // that bootstrap snapshot over the real vault. History starts after hydration.
          useBoard.temporal.getState().clear()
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
            result.hasVault
              ? `Opened vault at ${result.path}`
              : `Vault created at ${result.path}`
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
          toast.error(
            err instanceof Error ? err.message : "Could not rename the vault"
          )
        }
      },

      switchVault: async () => {
        await get().chooseVault("open")
      },

      importFiles: async (paths) => {
        const vault = window.electronAPI?.vault
        if (!vault) {
          toast.error("Dropping files needs the desktop app")
          return
        }
        if (paths.length === 0) return
        try {
          const {
            cards: serialized,
            skipped,
            content,
          } = await vault.importFiles(paths)
          const { spaceId, spaces } = get()
          if (skipped.length > 0) {
            toast.warning(
              skipped.length === 1
                ? `${skipped[0]} isn't supported — images, txt, md, pdf and csv only`
                : `${skipped.length} items skipped — images, txt, md, pdf and csv only`
            )
          }
          for (const sc of serialized) {
            const dims =
              sc.type === "media"
                ? mediaGridFor(sc.data, get().cellWidth)
                : { w: sc.grid.w, h: sc.grid.h }
            const pos = findNextPosition(get().cards, spaceId, dims.w, dims.h)
            const base = {
              id: sc.id,
              spaceId,
              title: sc.title,
              grid: { ...dims, ...pos },
            }
            const card: Card =
              sc.type === "media"
                ? { ...base, type: "media", data: sc.data }
                : sc.type === "note"
                  ? {
                      ...base,
                      type: "note",
                      data: { markdown: content?.[sc.id] ?? "" },
                    }
                  : {
                      ...base,
                      type: "file",
                      data: sc.data as Extract<Card, { type: "file" }>["data"],
                    }
            set((s) => ({ cards: [...s.cards, card] }))
            if (
              card.type === "file" &&
              ["html", "htm", "pdf"].includes(card.data.ext)
            ) {
              void get().captureFilePreview(card.id)
            }
          }
          if (serialized.length > 0) {
            const label = spaces.find((sp) => sp.id === spaceId)?.label
            toast.success(
              serialized.length === 1
                ? `${serialized[0].title} saved to ${label}`
                : `${serialized.length} items saved to ${label}`
            )
          }
        } catch (err) {
          console.error("import failed", err)
          toast.error(err instanceof Error ? err.message : "Import failed")
        }
      },

      importDraggedContent: async ({ urls, text }) => {
        const vault = window.electronAPI?.vault
        if (urls.length > 0) {
          for (const url of urls) {
            // Try as an image first (dragged <img> or direct image link) -> media card in the vault.
            const media = vault
              ? await vault.importImageUrl(url).catch(() => null)
              : null
            if (media && media.type === "media") {
              const { spaceId } = get()
              const dims = mediaGridFor(media.data, get().cellWidth)
              const pos = findNextPosition(get().cards, spaceId, dims.w, dims.h)
              set((s) => ({
                cards: [
                  ...s.cards,
                  {
                    id: media.id,
                    spaceId,
                    title: media.title,
                    grid: { ...dims, ...pos },
                    type: "media",
                    data: media.data,
                  },
                ],
              }))
              get().showToast(
                `Image saved to ${get().spaces.find((sp) => sp.id === get().spaceId)?.label}`
              )
            } else {
              get().addCaptured(url) // regular link -> url card
            }
          }
          return
        }
        if (text.trim()) get().addCaptured(text.trim()) // dragged selection -> note (or url)
      },

      importImageBytes: async (data, mime) => {
        const vault = window.electronAPI?.vault
        if (!vault) {
          toast.error("Pasting images needs the desktop app")
          return
        }
        try {
          const media = await vault.importImageBytes(data, mime)
          if (!media || media.type !== "media") return
          const { spaceId, spaces } = get()
          const dims = mediaGridFor(media.data, get().cellWidth)
          const pos = findNextPosition(get().cards, spaceId, dims.w, dims.h)
          set((s) => ({
            cards: [
              ...s.cards,
              {
                id: media.id,
                spaceId,
                title: media.title,
                grid: { ...dims, ...pos },
                type: "media",
                data: media.data,
              },
            ],
          }))
          toast.success(
            `Image saved to ${spaces.find((sp) => sp.id === spaceId)?.label}`
          )
        } catch (err) {
          console.error("image paste failed", err)
          toast.error("Could not save the pasted image")
        }
      },

      fetchUrlMeta: async (cardId) => {
        const meta = window.electronAPI?.meta
        if (!meta) return
        const card = get().cards.find((c) => c.id === cardId)
        if (!card || card.type !== "url") return
        try {
          const result = await meta.fetchUrl(card.data.url)
          if (!result.title && !result.description && !result.favicon) return
          set((s) => ({
            cards: s.cards.map((c) => {
              if (c.id !== cardId || c.type !== "url") return c
              // Only auto-title while the title is still the domain placeholder —
              // never clobber a name the user typed.
              const stillPlaceholder = c.title === domainOf(c.data.url)
              return {
                ...c,
                title:
                  stillPlaceholder && result.title ? result.title : c.title,
                data: {
                  ...c.data,
                  description: result.description ?? c.data.description,
                  favicon: result.favicon ?? c.data.favicon,
                },
              }
            }),
          }))
        } catch {
          /* metadata is best-effort */
        }
      },

      captureClip: async (cardId) => {
        const clips = window.electronAPI?.clips
        if (!clips) return
        const card = get().cards.find((c) => c.id === cardId)
        if (!card || card.type !== "url") return
        try {
          const clip = await clips.capture(card.data.url, cardId)
          if (!clip) return
          const clipTakenAt = new Date().toISOString()
          set((s) => ({
            cards: s.cards.map((c) =>
              c.id === cardId && c.type === "url"
                ? { ...c, data: { ...c.data, clip, clipTakenAt } }
                : c
            ),
          }))
        } catch {
          /* clips are best-effort; card keeps favicon + description */
        }
      },

      captureFilePreview: async (cardId) => {
        const clips = window.electronAPI?.clips
        if (!clips?.captureFile) return
        const card = get().cards.find((c) => c.id === cardId)
        if (!card || card.type !== "file") return
        if (!["html", "htm", "pdf"].includes(card.data.ext)) return
        try {
          const preview = await clips.captureFile(card.data.vaultPath, cardId)
          if (!preview) return
          const previewTakenAt = new Date().toISOString()
          set((s) => ({
            cards: s.cards.map((c) =>
              c.id === cardId && c.type === "file"
                ? { ...c, data: { ...c.data, preview, previewTakenAt } }
                : c
            ),
          }))
        } catch {
          /* previews are best-effort; the card keeps its chip look */
        }
      },

      revealCard: (id) => {
        const card = get().cards.find((c) => c.id === id)
        if (!card) return
        const target =
          card.type === "file" || card.type === "media"
            ? card.data.vaultPath
            : undefined
        if (!target) return
        const shell = window.electronAPI?.shell
        if (!shell) {
          toast.error("Reveal in Finder needs the desktop app")
          return
        }
        void shell.reveal(target).catch((err: unknown) => {
          toast.error(
            err instanceof Error
              ? err.message.replace(/^.*: /, "")
              : "Could not reveal item"
          )
        })
      },

      openUrlCard: (id) => {
        const card = get().cards.find((c) => c.id === id)
        if (!card || card.type !== "url") return
        const shell = window.electronAPI?.shell
        if (shell)
          void shell
            .openExternal(card.data.url)
            .catch(() => toast.error("Could not open link"))
        else window.open(card.data.url, "_blank", "noopener")
      },

      setSpace: (id) =>
        set({
          spaceId: id,
          query: "",
          focusedId: null,
          mediaAdjustRequestId: null,
        }),
      addSpace: (label, icon) => {
        const id = `space_${Date.now().toString(36)}`
        set((s) => ({
          spaces: [...s.spaces, { id, label, icon: icon ?? Folder }],
          spaceId: id,
          query: "",
          focusedId: null,
          mediaAdjustRequestId: null,
        }))
      },
      renameSpace: (id, label) =>
        set((s) => ({
          spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, label } : sp)),
        })),
      setSpaceBg: (id, bgColor) =>
        set((s) => ({
          spaces: s.spaces.map((sp) =>
            sp.id === id ? { ...sp, bgColor: bgColor || undefined } : sp
          ),
        })),
      setSpaceGap: (id, gap) =>
        set((s) => ({
          spaces: s.spaces.map((sp) => (sp.id === id ? { ...sp, gap } : sp)),
        })),
      setSpaceCardRadius: (id, cardRadius) =>
        set((s) => ({
          spaces: s.spaces.map((sp) =>
            sp.id === id ? { ...sp, cardRadius } : sp
          ),
        })),
      deleteSpace: (id) =>
        set((s) => {
          if (s.spaces.length <= 1) return s
          const spaces = s.spaces.filter((sp) => sp.id !== id)
          const cards = s.cards.filter((c) => c.spaceId !== id)
          const spaceId = s.spaceId === id ? spaces[0].id : s.spaceId
          return {
            spaces,
            cards,
            spaceId,
            query: "",
            focusedId: null,
            mediaAdjustRequestId: null,
          }
        }),
      setQuery: (query) => set({ query }),
      toggleArrange: () => set((s) => ({ arrange: !s.arrange })),
      toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
      setFocused: (focusedId) =>
        set((s) => ({
          focusedId,
          mediaAdjustRequestId:
            focusedId === s.mediaAdjustRequestId
              ? s.mediaAdjustRequestId
              : null,
        })),
      openMediaAdjust: (id) => set({ focusedId: id, mediaAdjustRequestId: id }),
      setMediaAdjustRequest: (mediaAdjustRequestId) =>
        set({ mediaAdjustRequestId }),
      settingsOpen: false,
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      captureOpen: false,
      setCaptureOpen: (captureOpen) => set({ captureOpen }),
      pulseId: null,
      setPulseId: (pulseId) => set({ pulseId }),

      showToast: (msg) => {
        toast.success(msg, { duration: 1600 })
      },

      addCardTo: (spaceId, type, payload, tags) => {
        const { cards } = get()
        const defaultH = type === "prompt" || type === "media" ? 2 : 1
        const pos = findNextPosition(cards, spaceId, 2, defaultH)
        let card = buildCard(type, spaceId, payload, {
          ...pos,
          w: 2,
          h: defaultH,
        })
        if (card.type === "prompt" && tags?.length)
          card = { ...card, data: { ...card.data, tags } }
        set((s) => ({ cards: [...s.cards, card] }))
        if (card.type === "url") {
          void get().fetchUrlMeta(card.id)
          void get().captureClip(card.id)
        }
        return card
      },

      addCaptured: (text) => {
        const { spaceId, cards, spaces, showToast } = get()
        const type: CardType = isUrlText(text) ? "url" : "note"
        const pos = findNextPosition(cards, spaceId, 2, 1)
        const card = buildCard(
          type,
          spaceId,
          { value: text },
          { ...pos, w: 2, h: 1 }
        )
        set((s) => ({ cards: [...s.cards, card] }))
        const label = spaces.find((sp) => sp.id === spaceId)?.label
        showToast(`${type === "url" ? "Link" : "Note"} saved to ${label}`)
        if (card.type === "url") {
          void get().fetchUrlMeta(card.id)
          void get().captureClip(card.id)
        }
      },

      renameCard: (id, title) =>
        set((s) => ({
          cards: s.cards.map((c) => (c.id === id ? { ...c, title } : c)),
        })),

      patchData: (id, patch) =>
        set((s) => ({
          cards: s.cards.map((c) =>
            c.id === id ? ({ ...c, data: { ...c.data, ...patch } } as Card) : c
          ),
        })),

      removeCard: (id) =>
        set((s) => ({
          cards: s.cards.filter((c) => c.id !== id),
          focusedId: s.focusedId === id ? null : s.focusedId,
          mediaAdjustRequestId:
            s.mediaAdjustRequestId === id ? null : s.mediaAdjustRequestId,
        })),

      cycleSize: (id) =>
        set((s) => ({
          cards: s.cards.map((c) => {
            if (c.id !== id) return c
            const idx = SIZE_PRESETS.findIndex(
              (p) => p.w === c.grid.w && p.h === c.grid.h
            )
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
            if (
              x === c.grid.x &&
              y === c.grid.y &&
              w === c.grid.w &&
              h === c.grid.h
            )
              return c
            return { ...c, grid: { x, y, w, h } }
          }),
        })),
    }),
    {
      // Undo tracks content, not view state: cards + spaces only.
      partialize: (s) => ({ cards: s.cards, spaces: s.spaces }),
      limit: 100,
      equality: (a, b) => a.cards === b.cards && a.spaces === b.spaces,
      // Gridstack emits a set per pointer-move during drags. Leading-edge
      // throttle keeps the pre-drag state as the undo entry and drops the
      // intermediate frames, so one drag = one Cmd+Z.
      handleSet: (handleSet) => {
        let last = 0
        return ((...args: Parameters<typeof handleSet>) => {
          const now = Date.now()
          if (now - last < 300) return
          last = now
          handleSet(...args)
        }) as typeof handleSet
      },
    }
  )
)

/** Board-level undo/redo (zundo). Editors keep their own history — callers
 *  must not invoke these while focus is inside an input or the note editor. */
export const boardUndo = () => useBoard.temporal.getState().undo()
export const boardRedo = () => useBoard.temporal.getState().redo()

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
        toast.error(
          "Saving to vault failed — your last change may not be on disk"
        )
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
