import { useBoard } from "@/store/board"
import { domainOf, type Card, type CardType } from "@/lib/board/types"

/**
 * Renderer half of the MCP bridge: every operation executes against the live
 * Zustand store — the single writer — so MCP-created cards behave exactly
 * like clicked-in cards (placement scan, url metadata + clip pipeline,
 * write-behind persistence, visible on the board as they land).
 */

type Args = Record<string, unknown>

const str = (a: Args, k: string): string | undefined =>
  typeof a[k] === "string" ? (a[k] as string) : undefined

/** Resolve a space by id or case-insensitive label; default current space. */
const resolveSpace = (a: Args): string => {
  const s = useBoard.getState()
  const want = str(a, "space")
  if (!want) return s.spaceId
  const hit = s.spaces.find(
    (sp) => sp.id === want || sp.label.toLowerCase() === want.toLowerCase(),
  )
  if (!hit)
    throw new Error(
      `Unknown space "${want}". Valid spaces: ${s.spaces.map((sp) => sp.label).join(", ")} (use duju_list_spaces).`,
    )
  return hit.id
}

const spaceLabel = (id: string) =>
  useBoard.getState().spaces.find((sp) => sp.id === id)?.label ?? id

const summarize = (c: Card) => ({
  id: c.id,
  type: c.type,
  title: c.title,
  space: spaceLabel(c.spaceId),
  ...(c.type === "url" ? { domain: domainOf(c.data.url) } : {}),
})

const searchable = (c: Card): string => {
  const parts = [c.title, c.type]
  if (c.type === "note") parts.push(c.data.markdown)
  if (c.type === "prompt") parts.push(c.data.body, ...(c.data.tags ?? []))
  if (c.type === "url") parts.push(c.data.url, c.data.description ?? "", domainOf(c.data.url))
  if (c.type === "file" || c.type === "media") parts.push(c.data.vaultPath ?? "")
  if (c.type === "folder") parts.push(c.data.folderPath)
  return parts.join("\n").toLowerCase()
}

const readCard = (c: Card) => {
  const base = summarize(c)
  switch (c.type) {
    case "note":
      return { ...base, markdown: c.data.markdown }
    case "prompt":
      return { ...base, prompt: c.data.body, tags: c.data.tags ?? [] }
    case "url":
      return {
        ...base,
        url: c.data.url,
        description: c.data.description ?? null,
        hasSnapshot: !!c.data.clip,
        note: c.data.note || null,
      }
    case "media":
      return { ...base, vaultPath: c.data.vaultPath ?? null, meta: c.data.meta }
    case "file":
      return { ...base, vaultPath: c.data.vaultPath, ext: c.data.ext ?? null }
    case "folder":
      return { ...base, folderPath: c.data.folderPath, itemCount: c.data.itemCount }
  }
}

/** Wait until vault hydration finished (MCP call can race app launch). */
const whenHydrated = () =>
  new Promise<void>((resolve, reject) => {
    if (useBoard.getState().hydrated) return resolve()
    const timer = setTimeout(() => {
      unsub()
      reject(new Error("duju is still loading its vault — retry in a few seconds."))
    }, 15_000)
    const unsub = useBoard.subscribe((s) => {
      if (s.hydrated) {
        clearTimeout(timer)
        unsub()
        resolve()
      }
    })
  })

const ops: Record<string, (a: Args) => Promise<unknown> | unknown> = {
  list_spaces: () => {
    const s = useBoard.getState()
    // Always an object at the top level: MCP structuredContent must be a
    // record, never a bare array.
    return {
      spaces: s.spaces.map((sp) => ({
        id: sp.id,
        label: sp.label,
        cardCount: s.cards.filter((c) => c.spaceId === sp.id).length,
        current: sp.id === s.spaceId,
        style: {
          bgColor: sp.bgColor ?? null, // null = app default
          gap: sp.gap ?? 14,
          cardRadius: sp.cardRadius ?? 12,
        },
      })),
    }
  },

  search_cards: (a) => {
    const s = useBoard.getState()
    const q = (str(a, "query") ?? "").toLowerCase().trim()
    const type = str(a, "type") as CardType | undefined
    const spaceId = str(a, "space") ? resolveSpace(a) : undefined
    const limit = typeof a.limit === "number" ? a.limit : 25
    const hits = s.cards
      .filter((c) => (type ? c.type === type : true))
      .filter((c) => (spaceId ? c.spaceId === spaceId : true))
      .filter((c) => (q ? searchable(c).includes(q) : true))
      .slice(-limit) // stored order is insertion order — tail = newest
      .reverse()
      .map(summarize)
    return { total: hits.length, cards: hits }
  },

  read_card: (a) => {
    const id = str(a, "id")
    const card = useBoard.getState().cards.find((c) => c.id === id)
    if (!card) throw new Error(`No card with id "${id}". Ids come from duju_search_cards.`)
    return readCard(card)
  },

  capture_url: async (a) => {
    const url = str(a, "url")
    if (!url) throw new Error("url is required")
    const spaceId = resolveSpace(a)
    const s = useBoard.getState()
    const card = s.addCardTo(spaceId, "url", { value: url })
    // metadata + snapshot were kicked off by addCardTo; wait for the snapshot
    // so the tool result can report it, but don't fail the capture if the
    // snapshot itself fails (paywalls, timeouts) — the card is already saved.
    const settled = await Promise.allSettled([useBoard.getState().captureClip(card.id)])
    const after = useBoard.getState().cards.find((c) => c.id === card.id)
    return {
      ...(after ? readCard(after) : summarize(card)),
      snapshotOk: settled[0].status === "fulfilled" && !!(after?.type === "url" && after.data.clip),
      space: spaceLabel(spaceId),
    }
  },

  create_note: (a) => {
    const markdown = str(a, "markdown")
    if (!markdown) throw new Error("markdown is required")
    const spaceId = resolveSpace(a)
    const card = useBoard
      .getState()
      .addCardTo(spaceId, "note", { value: markdown, title: str(a, "title") })
    if (str(a, "title")) useBoard.getState().renameCard(card.id, str(a, "title")!)
    const after = useBoard.getState().cards.find((c) => c.id === card.id)!
    return readCard(after)
  },

  create_prompt: (a) => {
    const content = str(a, "content")
    if (!content) throw new Error("content is required")
    const spaceId = resolveSpace(a)
    const tags = Array.isArray(a.tags) ? (a.tags as string[]) : undefined
    const card = useBoard
      .getState()
      .addCardTo(spaceId, "prompt", { value: content, title: str(a, "title") }, tags)
    return readCard(useBoard.getState().cards.find((c) => c.id === card.id)!)
  },

  style_space: (a) => {
    const spaceId = resolveSpace(a)
    const s = useBoard.getState()
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)))
    let changed = false
    if (typeof a.bgColor === "string") {
      const v = a.bgColor.trim().toLowerCase() === "default" ? "" : a.bgColor.trim()
      s.setSpaceBg(spaceId, v)
      changed = true
    }
    if (typeof a.gap === "number") {
      s.setSpaceGap(spaceId, clamp(a.gap, 0, 40))
      changed = true
    }
    if (typeof a.cardRadius === "number") {
      s.setSpaceCardRadius(spaceId, clamp(a.cardRadius, 0, 24))
      changed = true
    }
    if (!changed)
      throw new Error("Provide at least one of bgColor, gap, cardRadius.")
    const after = useBoard.getState().spaces.find((sp) => sp.id === spaceId)!
    return {
      space: after.label,
      style: {
        bgColor: after.bgColor ?? null,
        gap: after.gap ?? 14,
        cardRadius: after.cardRadius ?? 12,
      },
    }
  },

  import_file: async (a) => {
    const p = str(a, "path")
    if (!p || !p.startsWith("/")) throw new Error("path must be an absolute file path")
    const spaceId = resolveSpace(a)
    const s = useBoard.getState()
    const before = new Set(s.cards.map((c) => c.id))
    await s.importFiles([p])
    const created = useBoard.getState().cards.filter((c) => !before.has(c.id))
    if (created.length === 0)
      throw new Error(
        "Import was skipped — allowed types: images, txt, md, pdf, csv. Check the path and extension.",
      )
    // importFiles targets the open space; retarget if the tool asked elsewhere.
    if (spaceId !== s.spaceId) {
      useBoard.setState((st) => ({
        cards: st.cards.map((c) => (before.has(c.id) ? c : { ...c, spaceId })),
      }))
    }
    return readCard(useBoard.getState().cards.find((c) => c.id === created[0].id)!)
  },
}

export function registerMcpExecutor() {
  const api = window.electronAPI?.mcp
  if (!api) return () => {}
  return api.onRequest(async ({ id, op, args }) => {
    try {
      await whenHydrated()
      const handler = ops[op]
      if (!handler) throw new Error(`Unknown operation "${op}"`)
      const data = await handler((args ?? {}) as Args)
      api.respond({ id, ok: true, data })
    } catch (err) {
      api.respond({ id, ok: false, error: err instanceof Error ? err.message : String(err) })
    }
  })
}
