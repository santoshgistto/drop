import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { EDGE, TINT, TYPE_ICON, TYPE_LABEL } from "./card-view"

const fieldCls =
  "w-full rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-xs leading-relaxed outline-none focus:border-cobalt"

/** Dialog-free capture: the draft card IS the input, living where the card will live. */
export function DraftCard({ type }: { type: CardType }) {
  const commitDraft = useBoard((s) => s.commitDraft)
  const cancelDraft = useBoard((s) => s.cancelDraft)
  const [value, setValue] = useState("")
  const [title, setTitle] = useState("")
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)

  useEffect(() => {
    ref.current?.focus()
  }, [])

  const Icon = TYPE_ICON[type]
  const needsText = type === "url" || type === "note" || type === "prompt"

  const commit = () => {
    if (needsText && !value.trim()) return cancelDraft()
    commitDraft({ value: value.trim(), title: title.trim() })
  }

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === "Escape") cancelDraft()
    if (e.key === "Enter" && !e.shiftKey && type !== "prompt") {
      e.preventDefault()
      commit()
    }
  }

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col gap-2 rounded-2xl border-[1.5px] border-dashed p-3",
        TINT[type],
        EDGE[type],
      )}
    >
      <div className="flex items-center gap-1.5">
        <div className={cn("flex size-6.5 shrink-0 items-center justify-center rounded-lg border bg-white", EDGE[type])}>
          <Icon className="size-3.5 text-ink" />
        </div>
        <span className="font-display text-xs font-semibold text-ink">
          New {TYPE_LABEL[type].toLowerCase()}
        </span>
        <div className="flex-1" />
        <button
          type="button"
          title="Discard"
          onClick={cancelDraft}
          className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-white/70"
        >
          <X className="size-3.5 text-mist" />
        </button>
      </div>

      {type === "url" && (
        <input
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => (value.trim() ? commit() : cancelDraft())}
          placeholder="Paste a link…"
          className={fieldCls}
        />
      )}

      {type === "note" && (
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => (value.trim() ? commit() : cancelDraft())}
          placeholder="Jot it down — first line becomes the title"
          rows={1}
          className={cn(fieldCls, "flex-1 resize-none")}
        />
      )}

      {type === "prompt" && (
        <>
          <input
            ref={ref}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={onKey}
            placeholder="Prompt name"
            className={fieldCls}
          />
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            placeholder="Prompt body — use {variables} for fill-ins"
            rows={3}
            className={cn(fieldCls, "flex-1 resize-none font-mono text-[11px]")}
          />
          <button
            type="button"
            onClick={commit}
            disabled={!value.trim()}
            className="self-end rounded-lg bg-cobalt px-3 py-1 text-[11.5px] font-medium text-white disabled:opacity-40"
          >
            Save
          </button>
        </>
      )}

      {(type === "file" || type === "media" || type === "folder") && (
        <button
          type="button"
          onClick={commit}
          className="flex-1 cursor-pointer text-center text-[11.5px] leading-relaxed text-mist"
        >
          {type === "folder" ? "Drop a folder from Finder" : `Drop ${type === "media" ? "an image" : "a file"} here`}
          <br />
          <span className="text-[10.5px]">(web preview: click to insert a sample)</span>
        </button>
      )}
    </div>
  )
}
