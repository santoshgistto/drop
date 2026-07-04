import {
  Copy,
  Check,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Scaling,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react"
import { useState } from "react"
import type { ComponentType } from "react"
import { cn } from "@/lib/utils"
import { domainOf, type Card, type CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { EditableAnnotation, EditableTitle } from "./editable-text"

export const TYPE_ICON: Record<CardType, ComponentType<{ className?: string }>> = {
  url: Link2,
  note: StickyNote,
  prompt: Sparkles,
  file: FileText,
  media: ImageIcon,
  folder: Folder,
}

export const TYPE_LABEL: Record<CardType, string> = {
  url: "Link",
  note: "Note",
  prompt: "Prompt",
  file: "File",
  media: "Media",
  folder: "Folder",
}

export const TINT: Record<CardType, string> = {
  url: "bg-tint-url",
  note: "bg-tint-note",
  prompt: "bg-tint-prompt",
  file: "bg-tint-file",
  media: "bg-white",
  folder: "bg-tint-folder",
}

export const EDGE: Record<CardType, string> = {
  url: "border-edge-url",
  note: "border-edge-note",
  prompt: "border-edge-prompt",
  file: "border-edge-file",
  media: "border-edge-media",
  folder: "border-edge-folder",
}

function MediaThumb({ hue }: { hue: number }) {
  return (
    <svg
      viewBox="0 0 200 120"
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <rect width="200" height="120" fill={`hsl(${hue} 32% 88%)`} />
      <circle cx="150" cy="30" r="34" fill={`hsl(${hue} 45% 74%)`} />
      <rect x="18" y="62" width="84" height="84" rx="14" fill={`hsl(${hue} 38% 66%)`} />
      <rect x="112" y="78" width="120" height="60" rx="12" fill={`hsl(${(hue + 40) % 360} 40% 78%)`} />
      <circle cx="42" cy="30" r="12" fill={`hsl(${(hue + 40) % 360} 45% 60%)`} />
    </svg>
  )
}

function IconChip({ type }: { type: CardType }) {
  const Icon = TYPE_ICON[type]
  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border bg-white",
        EDGE[type],
      )}
    >
      <Icon className="size-4 text-ink" />
    </div>
  )
}

export function CardView({ card }: { card: Card }) {
  const [hover, setHover] = useState(false)
  const [copied, setCopied] = useState(false)
  const arrange = useBoard((s) => s.arrange)
  const renameCard = useBoard((s) => s.renameCard)
  const patchData = useBoard((s) => s.patchData)
  const removeCard = useBoard((s) => s.removeCard)
  const cycleSize = useBoard((s) => s.cycleSize)
  const setFocused = useBoard((s) => s.setFocused)

  const openable = (card.type === "note" || card.type === "prompt") && !arrange
  const showTools = hover || arrange

  const copyValue =
    card.type === "url" ? card.data.url : card.type === "prompt" ? card.data.body : null

  const copy = () => {
    if (!copyValue) return
    void navigator.clipboard?.writeText(copyValue).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  const titleCls = "font-display text-[13.5px] leading-tight font-semibold text-ink"

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => openable && setFocused(card.id)}
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-2xl border transition-shadow",
        TINT[card.type],
        showTools ? cn("shadow-lg shadow-ink/5", EDGE[card.type]) : "border-hairline shadow-sm shadow-ink/5",
        arrange ? "cursor-grab" : openable ? "cursor-pointer" : "cursor-default",
      )}
    >
      {card.type === "media" ? (
        <>
          <div className="min-h-0 flex-1">
            <MediaThumb hue={card.data.hue} />
          </div>
          <div className="border-t border-hairline px-3.5 py-2.5">
            <EditableTitle value={card.title} onCommit={(v) => renameCard(card.id, v)} className={titleCls} clamp={1} />
            <div className="mt-0.5 text-[11.5px] text-mist">{card.data.meta}</div>
          </div>
        </>
      ) : card.type === "folder" ? (
        <div className="flex flex-1 items-center gap-2.5 p-3.5">
          <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg border bg-white", EDGE.folder)}>
            {hover ? <FolderOpen className="size-[18px] text-amber-700" /> : <Folder className="size-[18px] text-amber-700" />}
          </div>
          <div className="min-w-0 flex-1">
            <EditableTitle value={card.title} onCommit={(v) => renameCard(card.id, v)} className={titleCls} clamp={1} />
            <div className="mt-0.5 truncate font-mono text-[10px] text-mist">{card.data.folderPath}</div>
            <div className="mt-0.5 text-[10.5px] text-amber-700">
              {card.data.itemCount} items · Reveal in Finder
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-3.5">
          <div className="flex items-center gap-2">
            {card.type === "url" ? (
              <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border bg-ink font-display text-[15px] font-bold text-white", EDGE.url)}>
                {domainOf(card.data.url).charAt(0).toUpperCase()}
              </div>
            ) : (
              <IconChip type={card.type} />
            )}
            <div className="min-w-0 flex-1">
              <EditableTitle value={card.title} onCommit={(v) => renameCard(card.id, v)} className={titleCls} />
              <div className="mt-px text-[11px] text-mist">
                {card.type === "url"
                  ? domainOf(card.data.url)
                  : card.type === "file"
                    ? card.data.sizeLabel
                    : TYPE_LABEL[card.type]}
                {card.type === "prompt" && (
                  <span className="ml-1.5 inline-flex h-4 items-center rounded border border-edge-prompt bg-white px-1.5 align-middle font-mono text-[9.5px] text-violet-700">
                    {card.data.model}
                  </span>
                )}
              </div>
            </div>
          </div>

          {card.type === "url" && card.grid.h > 1 && (
            <EditableAnnotation value={card.data.note} onCommit={(v) => patchData(card.id, { note: v })} />
          )}

          {card.type === "note" && card.grid.h > 1 && (
            <div className="min-h-0 flex-1 overflow-hidden text-xs leading-relaxed whitespace-pre-wrap text-ink-soft">
              {card.data.markdown}
            </div>
          )}

          {card.type === "prompt" && card.grid.h > 1 && (
            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-edge-prompt bg-white/65 px-2.5 py-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-violet-950/80">
              {card.data.body}
            </div>
          )}

          {openable && hover && (
            <div className="absolute right-2.5 bottom-2 rounded-md border border-hairline bg-white/90 px-1.5 py-0.5 text-[10px] text-mist">
              Click to open
            </div>
          )}
        </div>
      )}

      {showTools && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-drag absolute top-2 right-2 flex gap-0.5 rounded-lg border border-hairline bg-white/95 p-0.5 backdrop-blur-sm"
        >
          {copyValue && (
            <button
              type="button"
              title={card.type === "prompt" ? "Copy prompt" : "Copy link"}
              onClick={copy}
              className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-tint-file"
            >
              {copied ? <Check className="size-[13px] text-green-700" /> : <Copy className="size-[13px] text-ink" />}
            </button>
          )}
          <button
            type="button"
            title="Cycle size"
            onClick={() => cycleSize(card.id)}
            className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-tint-file"
          >
            <Scaling className="size-[13px] text-ink" />
          </button>
          <button
            type="button"
            title="Remove from board"
            onClick={() => removeCard(card.id)}
            className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-tint-file"
          >
            <Trash2 className="size-[13px] text-red-700" />
          </button>
        </div>
      )}
    </div>
  )
}
