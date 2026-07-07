import { Crepe } from "@milkdown/crepe"
import { wikilinkPlugins } from "./wikilink-plugin"
import { useEffect, useRef } from "react"
import "@milkdown/crepe/theme/common/style.css"
import "@milkdown/crepe/theme/frame.css"
import "./note-editor.css"

/**
 * WYSIWYG markdown editor for note cards (Milkdown Crepe).
 * Markdown-native by construction: the document IS a markdown AST, so what the
 * vault stores is exactly what remark round-trips — same pipeline external
 * Obsidian edits come back through.
 *
 * Uncontrolled: created once per card id with defaultValue, emits markdown on
 * a debounce; the store's write-behind does the disk persistence.
 */
export function NoteEditor({
  cardId,
  defaultValue,
  onMarkdown,
}: {
  cardId: string
  defaultValue: string
  onMarkdown: (markdown: string) => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const onMarkdownRef = useRef(onMarkdown)
  onMarkdownRef.current = onMarkdown

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    let destroyed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let latest: string | null = null

    const crepe = new Crepe({
      root,
      defaultValue,
      features: {
        // katex bundle isn't worth it for a shoebox note
        [Crepe.Feature.Latex]: false,
      },
      featureConfigs: {
        [Crepe.Feature.Placeholder]: {
          text: "Write — markdown, / for blocks…",
        },
      },
    })

    crepe.editor.use(wikilinkPlugins)

    crepe.on((listener) => {
      listener.markdownUpdated((_ctx, markdown) => {
        latest = markdown
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => {
          if (!destroyed && latest !== null) onMarkdownRef.current(latest)
        }, 400)
      })
    })

    void crepe.create()

    return () => {
      destroyed = true
      if (timer) clearTimeout(timer)
      // flush the last state so a quick close never loses keystrokes
      if (latest !== null) onMarkdownRef.current(latest)
      void crepe.destroy()
    }
    // recreate only when switching cards — the editor is uncontrolled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId])

  return <div ref={rootRef} className="drop-note-editor min-h-80 w-full flex-1" />
}
