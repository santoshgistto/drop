import { Plugin, PluginKey } from "@milkdown/kit/prose/state"
import { Decoration, DecorationSet } from "@milkdown/kit/prose/view"
import type { EditorView } from "@milkdown/kit/prose/view"
import { $prose } from "@milkdown/kit/utils"
import { useBoard } from "@/store/board"

/**
 * Wikilinks inside the note editor, done the round-trip-safe way:
 * the markdown keeps LITERAL `[[card-id|Label]]` text (what the vault and
 * Obsidian see); a decoration layer styles each occurrence as a card chip and
 * makes it clickable. Decorations never touch the document, so serialization
 * is untouched by construction.
 *
 * Plus `[[` autocomplete: typing [[ opens a popup of the board's cards;
 * selecting inserts the full `[[id|Title]]` reference.
 */

const WIKI_RE = /\[\[([^\][|\n]+)(?:\|([^\][\n]+))?\]\]/g

/* ------------------------------------------------------------- chips */

const chipDecorations = (doc: import("@milkdown/kit/prose/model").Node): DecorationSet => {
  const decorations: Decoration[] = []
  const cards = useBoard.getState().cards

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return
    for (const m of node.text.matchAll(WIKI_RE)) {
      const from = pos + (m.index ?? 0)
      const to = from + m[0].length
      const target = cards.find((c) => c.id === m[1].trim())
      decorations.push(
        Decoration.inline(from, to, {
          class: target ? "duju-wikilink" : "duju-wikilink duju-wikilink-dead",
          "data-card-id": m[1].trim(),
        }),
      )
    }
  })
  return DecorationSet.create(doc, decorations)
}

const REFRESH_META = "duju-wikilink-refresh"

/** Cheap identity for "did any card's existence or title change" — chips
 *  resolve id -> title/aliveness, so grid moves etc. must not cause churn. */
const cardSignature = (cards: { id: string; title: string }[]) =>
  cards.map((c) => `${c.id}\u0000${c.title}`).join("\u0001")

const wikilinkChips = $prose(
  () =>
    new Plugin({
      key: new PluginKey("duju-wikilink-chips"),
      state: {
        init: (_, state) => chipDecorations(state.doc),
        apply: (tr, old) =>
          tr.docChanged || tr.getMeta(REFRESH_META) ? chipDecorations(tr.doc) : old,
      },
      // Decorations read live store state but only recompute on docChanged —
      // renaming/deleting a referenced card would leave stale chips in open
      // notes. Subscribe and nudge with a meta-only transaction.
      view: (view) => {
        let sig = cardSignature(useBoard.getState().cards)
        const unsub = useBoard.subscribe((s) => {
          const next = cardSignature(s.cards)
          if (next === sig) return
          sig = next
          view.dispatch(view.state.tr.setMeta(REFRESH_META, true))
        })
        return { destroy: unsub }
      },
      props: {
        decorations(state) {
          return this.getState(state)
        },
        // Cmd/Ctrl+click a chip -> jump to the referenced card
        handleClick(_view, _pos, event) {
          if (!(event.metaKey || event.ctrlKey)) return false
          const el = (event.target as HTMLElement).closest?.("[data-card-id]")
          const id = el?.getAttribute("data-card-id")
          if (!id) return false
          const { cards, setFocused, setSpace } = useBoard.getState()
          const target = cards.find((c) => c.id === id)
          if (!target) return false
          setSpace(target.spaceId)
          setFocused(target.id)
          return true
        },
      },
    }),
)

/* ------------------------------------------------------------- autocomplete */

interface Suggestion {
  id: string
  title: string
  type: string
}

class WikiSuggest {
  private el: HTMLDivElement
  private view: EditorView
  private items: Suggestion[] = []
  private selected = 0
  private range: { from: number; to: number } | null = null

  constructor(view: EditorView) {
    this.view = view
    this.el = document.createElement("div")
    this.el.className = "duju-wikisuggest"
    this.el.style.display = "none"
    document.body.appendChild(this.el)
  }

  get open() {
    return this.el.style.display !== "none"
  }

  update(view: EditorView) {
    this.view = view
    const { state } = view
    const { $from, empty } = state.selection
    if (!empty || !$from.parent.isTextblock) return this.hide()

    const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc")
    const m = before.match(/\[\[([\w\s-]{0,40})$/)
    if (!m) return this.hide()

    const query = m[1].toLowerCase()
    const { cards, focusedId } = useBoard.getState()
    this.items = cards
      .filter((c) => c.id !== focusedId && c.title.toLowerCase().includes(query))
      .slice(0, 8)
      .map((c) => ({ id: c.id, title: c.title || "Untitled", type: c.type }))
    if (this.items.length === 0) return this.hide()

    this.range = { from: $from.pos - m[0].length, to: $from.pos }
    this.selected = Math.min(this.selected, this.items.length - 1)
    this.render()

    const coords = view.coordsAtPos($from.pos)
    this.el.style.display = "block"
    this.el.style.left = `${Math.round(coords.left)}px`
    this.el.style.top = `${Math.round(coords.bottom + 6)}px`
  }

  private render() {
    this.el.innerHTML = ""
    this.items.forEach((item, i) => {
      const row = document.createElement("button")
      row.type = "button"
      row.className = `duju-wikisuggest-item${i === this.selected ? " is-selected" : ""}`
      row.innerHTML = `<span class="duju-wikisuggest-type">${item.type}</span><span>${item.title
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")}</span>`
      row.addEventListener("pointerdown", (e) => {
        e.preventDefault()
        this.pick(i)
      })
      this.el.appendChild(row)
    })
  }

  handleKey(event: KeyboardEvent): boolean {
    if (!this.open) return false
    // Returning true tells ProseMirror the key is handled, but the event
    // still bubbles to window listeners (FocusedCard's Esc-to-close). Any
    // key the popup consumes must be fully contained: first Esc closes the
    // popup, second Esc closes the viewer.
    const consume = () => {
      event.preventDefault()
      event.stopPropagation()
    }
    if (event.key === "ArrowDown") {
      consume()
      this.selected = (this.selected + 1) % this.items.length
      this.render()
      return true
    }
    if (event.key === "ArrowUp") {
      consume()
      this.selected = (this.selected - 1 + this.items.length) % this.items.length
      this.render()
      return true
    }
    if (event.key === "Enter" || event.key === "Tab") {
      consume()
      this.pick(this.selected)
      return true
    }
    if (event.key === "Escape") {
      consume()
      this.hide()
      return true
    }
    return false
  }

  private pick(i: number) {
    const item = this.items[i]
    if (!item || !this.range) return
    // Brackets/pipes in a title would break WIKI_RE round-tripping — the
    // label is display-only, so stripping them is lossless for the link.
    const label = item.title.replace(/[\][|]/g, "").trim() || "Untitled"
    const insert = `[[${item.id}|${label}]] `
    const tr = this.view.state.tr.insertText(insert, this.range.from, this.range.to)
    this.view.dispatch(tr)
    this.hide()
    this.view.focus()
  }

  hide() {
    this.el.style.display = "none"
    this.range = null
  }

  destroy() {
    this.el.remove()
  }
}

const wikilinkAutocomplete = $prose(() => {
  let suggest: WikiSuggest | null = null
  return new Plugin({
    key: new PluginKey("duju-wikilink-suggest"),
    view: (view) => {
      suggest = new WikiSuggest(view)
      return {
        update: (v) => suggest?.update(v),
        destroy: () => {
          suggest?.destroy()
          suggest = null
        },
      }
    },
    props: {
      handleKeyDown: (_view, event) => suggest?.handleKey(event) ?? false,
    },
  })
})

export const wikilinkPlugins = [wikilinkChips, wikilinkAutocomplete].flat()
