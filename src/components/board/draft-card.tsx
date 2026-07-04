import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { TYPE_ICON, TYPE_LABEL } from "./card-view"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"

export function DraftCard({ type }: { type: CardType }) {
  const commitDraft = useBoard((s) => s.commitDraft)
  const cancelDraft = useBoard((s) => s.cancelDraft)
  const importFiles = useBoard((s) => s.importFiles)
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
        "flex h-full w-full flex-col gap-2.5 rounded-xl border border-dashed border-border bg-card px-4 py-3.5",
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className="size-3.5 text-muted-foreground" />
        <span className="text-[12px] font-medium text-muted-foreground">
          New {TYPE_LABEL[type].toLowerCase()}
        </span>
        <div className="flex-1" />
        <Button variant="ghost" size="icon-xs" onClick={cancelDraft}>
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
          className="h-7 border-border/50 text-xs"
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
          className="min-h-0 flex-1 border-border/50 text-xs"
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
            className="h-7 border-border/50 text-xs"
          />
          <Textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            placeholder="Prompt body — use {variables} for fill-ins"
            rows={3}
            className="min-h-0 flex-1 border-border/50 font-mono text-[11px]"
          />
          <Button size="sm" onClick={commit} disabled={!value.trim()} className="self-end">
            Save
          </Button>
        </>
      )}

      {(type === "file" || type === "media" || type === "folder") && (
        <Button
          variant="ghost"
          onClick={async () => {
            const api = window.electronAPI
            if (!api?.dialogs) return commit() // web preview keeps the sample behavior
            const paths = await api.dialogs.selectImportPaths(type)
            cancelDraft()
            if (paths.length) await importFiles(paths)
          }}
          className="flex-1 text-center text-[11px] text-muted-foreground"
        >
          {type === "folder"
            ? "Drop folders anywhere, or click to browse"
            : `Drop ${type === "media" ? "images" : "files"} anywhere, or click to browse`}
        </Button>
      )}
    </div>
  )
}
