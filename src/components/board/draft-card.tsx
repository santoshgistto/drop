import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { EDGE, TINT, TYPE_ICON, TYPE_LABEL } from "./card-view"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"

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
        <div className={cn("flex size-6.5 shrink-0 items-center justify-center rounded-lg border bg-background", EDGE[type])}>
          <Icon className="size-3.5 text-foreground" />
        </div>
        <span className="font-display text-xs font-semibold text-foreground">
          New {TYPE_LABEL[type].toLowerCase()}
        </span>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={cancelDraft}
        >
          <X className="size-3.5 text-muted-foreground" />
        </Button>
      </div>

      {type === "url" && (
        <Input
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => (value.trim() ? commit() : cancelDraft())}
          placeholder="Paste a link…"
          className="h-7 text-xs"
        />
      )}

      {type === "note" && (
        <Textarea
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => (value.trim() ? commit() : cancelDraft())}
          placeholder="Jot it down — first line becomes the title"
          rows={1}
          className="min-h-0 flex-1 text-xs"
        />
      )}

      {type === "prompt" && (
        <>
          <Input
            ref={ref}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={onKey}
            placeholder="Prompt name"
            className="h-7 text-xs"
          />
          <Textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            placeholder="Prompt body — use {variables} for fill-ins"
            rows={3}
            className="min-h-0 flex-1 font-mono text-[11px]"
          />
          <Button
            size="sm"
            onClick={commit}
            disabled={!value.trim()}
            className="self-end"
          >
            Save
          </Button>
        </>
      )}

      {(type === "file" || type === "media" || type === "folder") && (
        <Button
          variant="ghost"
          onClick={commit}
          className="flex-1 text-center text-[11.5px] leading-relaxed text-muted-foreground"
        >
          {type === "folder" ? "Drop a folder from Finder" : `Drop ${type === "media" ? "an image" : "a file"} here`}
          <br />
          <span className="text-[10.5px]">(web preview: click to insert a sample)</span>
        </Button>
      )}
    </div>
  )
}
