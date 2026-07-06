import {
  Copy,
  Check,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  RectangleHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  ExternalLink,
  FolderSearch,
  RefreshCw,
  Eye,
  ArrowUpRight,
  Maximize2,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { ComponentType, ReactNode } from "react"
import { cn } from "@/lib/utils"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { domainOf, SIZE_PRESETS, type Card, type CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { EditableTitle, EditableAnnotation } from "./editable-text"
import { NotePreview } from "./note-preview"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"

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
  media: "bg-card",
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

/** Placeholder media thumbnail — abstract shapes. */
function MediaThumb({
  hue,
  thumb,
  focusX,
  focusY,
}: {
  hue: number
  thumb?: string
  focusX?: number
  focusY?: number
}) {
  if (thumb) {
    return (
      <img
        src={`duju://${thumb}`}
        alt=""
        draggable={false}
        className="block h-full w-full object-cover"
        style={{ objectPosition: `${focusX ?? 50}% ${focusY ?? 50}%` }}
      />
    )
  }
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

/** Minimal hover toolbar — size presets + actions. */
/** The url card's snapshot window. Drag vertically to choose which part of the
 *  full-page clip the card shows (object-position pan, persisted as clipFocus). */
function ClipPane({
  card,
  onPan,
  suppressClickRef,
}: {
  card: Extract<Card, { type: "url" }>
  onPan: (focus: number) => void
  suppressClickRef: React.MutableRefObject<boolean>
}) {
  const [focus, setFocusPos] = useState(card.data.clipFocus ?? 0)
  const [panning, setPanning] = useState(false)
  const drag = useRef<{ startY: number; startFocus: number; moved: boolean } | null>(null)

  useEffect(() => setFocusPos(card.data.clipFocus ?? 0), [card.data.clipFocus])

  return (
    <div
      className={cn("no-drag min-h-0 flex-1 overflow-hidden rounded-lg border border-border/50", panning ? "cursor-grabbing" : "cursor-pointer")}
      title="Drag to choose what this card shows"
      onPointerDown={(e) => {
        drag.current = { startY: e.clientY, startFocus: focus, moved: false }
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      }}
      onPointerCancel={() => {
        setPanning(false)
        drag.current = null
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const dy = e.clientY - drag.current.startY
        if (Math.abs(dy) > 3) {
          drag.current.moved = true
          setPanning(true)
        }
        // dragging down reveals content above -> decrease focus
        const next = Math.min(100, Math.max(0, drag.current.startFocus - dy * 0.45))
        setFocusPos(next)
      }}
      onPointerUp={() => {
        if (drag.current?.moved) {
          suppressClickRef.current = true
          onPan(Math.round(focus))
        }
        setPanning(false)
        drag.current = null
      }}
    >
      <img
        src={`duju://${card.data.clip}?t=${card.data.clipTakenAt ?? ""}`}
        alt=""
        draggable={false}
        className="pointer-events-none h-full w-full object-cover"
        style={{ objectPosition: `50% ${focus}%` }}
      />
    </div>
  )
}

function CardToolbar({
  card,
  copied,
  onCopy,
}: {
  card: Card
  copied: boolean
  onCopy: () => void
}) {
  const removeCard = useBoard((s) => s.removeCard)
  const setCardSize = useBoard((s) => s.setCardSize)
  const revealCard = useBoard((s) => s.revealCard)
  const openUrlCard = useBoard((s) => s.openUrlCard)
  const captureClip = useBoard((s) => s.captureClip)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const copyValue =
    card.type === "url" ? card.data.url : card.type === "prompt" ? card.data.body : null
  const revealable = card.type === "folder" || card.type === "file" || card.type === "media"

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="no-drag absolute right-2 bottom-2 z-20 flex gap-0.5 rounded-xl border border-border/60 bg-background/95 p-0.5 shadow-lg backdrop-blur-md"
    >
      {copyValue && (
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-xs" onClick={onCopy} />}>
            {copied ? <Check data-icon className="text-primary" /> : <Copy data-icon />}
          </TooltipTrigger>
          <TooltipContent>{card.type === "prompt" ? "Copy prompt" : "Copy link"}</TooltipContent>
        </Tooltip>
      )}
      {card.type === "url" && (
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="ghost" size="icon-xs" onClick={() => openUrlCard(card.id)} />}
          >
            <ExternalLink data-icon />
          </TooltipTrigger>
          <TooltipContent>Open in browser</TooltipContent>
        </Tooltip>
      )}
      {card.type === "url" && (
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="ghost" size="icon-xs" onClick={() => void captureClip(card.id)} />}
          >
            <RefreshCw data-icon />
          </TooltipTrigger>
          <TooltipContent>{card.data.clip ? "Retake snapshot" : "Capture snapshot"}</TooltipContent>
        </Tooltip>
      )}
      {revealable && (
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="ghost" size="icon-xs" onClick={() => revealCard(card.id)} />}
          >
            <FolderSearch data-icon />
          </TooltipTrigger>
          <TooltipContent>Reveal in Finder</TooltipContent>
        </Tooltip>
      )}
      {SIZE_PRESETS.map((preset) => {
        const isActive = card.grid.w === preset.w && card.grid.h === preset.h
        return (
          <Tooltip key={preset.label}>
            <TooltipTrigger
              render={
                <Button
                  variant={isActive ? "secondary" : "ghost"}
                  size="icon-xs"
                  onClick={() => setCardSize(card.id, preset.w, preset.h)}
                />
              }
            >
              {preset.label === "square" && <Square data-icon />}
              {preset.label === "rectangle" && <RectangleHorizontal data-icon />}
              {preset.label === "big" && <Square data-icon />}
            </TooltipTrigger>
            <TooltipContent>
              {preset.label === "square" ? "Small" : preset.label === "rectangle" ? "Wide" : "Large"}
            </TooltipContent>
          </Tooltip>
        )
      })}
      <Tooltip>
        <TooltipTrigger
          render={<Button variant="ghost" size="icon-xs" onClick={() => setConfirmDelete(true)} />}
        >
          <Trash2 data-icon className="text-destructive" />
        </TooltipTrigger>
        <TooltipContent>Delete</TooltipContent>
      </Tooltip>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{card.title || "Untitled"}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {card.type === "note" || card.type === "prompt"
                ? "Its markdown file is removed from the vault. ⌘Z undoes this."
                : card.type === "folder"
                  ? "Only the card is removed — the folder on disk is untouched. ⌘Z undoes this."
                  : "The card is removed from the board. ⌘Z undoes this."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removeCard(card.id)}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function TypePill({ card }: { card: Card }) {
  const Icon = TYPE_ICON[card.type]
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium text-muted-foreground", TINT[card.type], EDGE[card.type])}>
      <Icon className="size-3" />
      {TYPE_LABEL[card.type]}
    </span>
  )
}

function CardFooter({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex items-center gap-2 pt-2 text-[11px] text-muted-foreground">{children}</div>
}

function PrimaryHint({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-background/65 px-2 py-1 font-medium text-foreground/75">
      {icon}
      {children}
    </span>
  )
}

export function CardView({ card }: { card: Card }) {
  const [hover, setHover] = useState(false)
  const suppressClickRef = useRef(false)
  const [copied, setCopied] = useState(false)
  const arrange = useBoard((s) => s.arrange)
  const renameCard = useBoard((s) => s.renameCard)
  const patchData = useBoard((s) => s.patchData)
  const setFocused = useBoard((s) => s.setFocused)
  const revealCard = useBoard((s) => s.revealCard)

  const openable = (card.type === "note" || card.type === "prompt") && !arrange
  const showTools = hover && !arrange

  const copy = () => {
    const val = card.type === "url" ? card.data.url : card.type === "prompt" ? card.data.body : ""
    if (!val) return
    void navigator.clipboard?.writeText(val).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  /* ─── Media card: full-bleed image, no text overlay ─── */
  if (card.type === "media") {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => !arrange && setFocused(card.id)}
        title={arrange ? undefined : "Click to preview"}
        className={cn(
          "group relative h-full w-full overflow-hidden border border-border/45 bg-card shadow-sm transition-shadow rounded-[var(--card-radius,0.75rem)]",
          arrange ? "cursor-grab" : "cursor-zoom-in",
        )}
      >
        <MediaThumb hue={card.data.hue} thumb={card.data.thumb} focusX={card.data.focusX} focusY={card.data.focusY} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end bg-gradient-to-t from-black/55 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
          <div className="min-w-0">
            <p className="truncate text-[12px] font-medium text-white">{card.title}</p>
            <p className="mt-0.5 text-[10px] text-white/70">Click to preview</p>
          </div>
        </div>

        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── Folder card: icon + name, compact ─── */
  if (card.type === "folder") {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => !arrange && revealCard(card.id)}
        title={arrange ? undefined : "Reveal in Finder"}
        className={cn(
          "relative flex h-full w-full items-center gap-3 border px-4", "rounded-[var(--card-radius,0.75rem)]",
          hover ? "border-border" : "border-border/50",
          "bg-card",
          arrange ? "cursor-grab" : "cursor-pointer",
        )}
      >
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint-folder">
          {hover ? (
            <FolderOpen className="size-[18px] text-muted-foreground" />
          ) : (
            <Folder className="size-[18px] text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5"><TypePill card={card} /></div>
          <EditableTitle
            value={card.title}
            onCommit={(v) => renameCard(card.id, v)}
            className="text-[13px] font-semibold text-foreground"
            clamp={1}
          />
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {card.data.itemCount} items · reveal in Finder
          </p>
        </div>
        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── URL card: clean, minimal — title + domain ─── */
  if (card.type === "url") {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
          }
          if (!arrange) setFocused(card.id)
        }}
        title={arrange ? undefined : "Click to preview snapshot"}
        className={cn(
          "group relative flex h-full w-full flex-col border px-4 py-3.5 shadow-sm transition-shadow", "rounded-[var(--card-radius,0.75rem)]",
          hover ? "border-edge-url shadow-md" : "border-border/45",
          "bg-card",
          arrange ? "cursor-grab" : "cursor-pointer",
        )}
      >
        <div className="mb-2 flex items-center gap-2.5">
          {card.data.favicon ? (
            <img
              src={`duju://${card.data.favicon}`}
              alt=""
              draggable={false}
              className="size-7 shrink-0 rounded-md border border-border/50 bg-white object-contain p-1"
            />
          ) : (
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground font-display text-sm font-bold text-background">
              {domainOf(card.data.url).charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-1.5">
              <TypePill card={card} />
              <span className="truncate text-[10px] text-muted-foreground">{domainOf(card.data.url)}</span>
            </div>
            <EditableTitle
              value={card.title}
              onCommit={(v) => renameCard(card.id, v)}
              className="text-[13px] font-semibold text-foreground"
              clamp={1}
            />
          </div>
        </div>

        {card.grid.h > 1 && (
          <div className="mt-2.5 flex min-h-0 flex-1 flex-col gap-1.5">
            {card.data.clip ? (
              <ClipPane card={card} onPan={(focus) => patchData(card.id, { clipFocus: focus })} suppressClickRef={suppressClickRef} />
            ) : (
              !card.data.note &&
              card.data.description && (
                <p className="line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground/80">
                  {card.data.description}
                </p>
              )
            )}
            {(card.data.note || !card.data.clip) && (
              <EditableAnnotation value={card.data.note} onCommit={(v) => patchData(card.id, { note: v })} />
            )}
          </div>
        )}

        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── Note card: clean text on subtle tint ─── */
  if (card.type === "note") {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => openable && setFocused(card.id)}
        className={cn(
          "relative flex h-full w-full flex-col border px-4 py-3.5", "rounded-[var(--card-radius,0.75rem)]",
          hover ? "border-border" : "border-border/50",
          "bg-tint-note",
          openable ? "cursor-pointer" : arrange ? "cursor-grab" : "cursor-default",
        )}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <TypePill card={card} />
        </div>
        <EditableTitle
          value={card.title}
          onCommit={(v) => renameCard(card.id, v)}
          className="text-[13px] font-semibold text-foreground"
          clamp={1}
        />

        {card.grid.h > 1 && (
          <div className="mt-2 min-h-0 flex-1 overflow-hidden">
            <NotePreview markdown={card.data.markdown} />
          </div>
        )}

        <CardFooter>
          <PrimaryHint icon={<ArrowUpRight className="size-3" />}>Open note</PrimaryHint>
          <span>Markdown</span>
        </CardFooter>

        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── Prompt card: monospace preview ─── */
  if (card.type === "prompt") {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => openable && setFocused(card.id)}
        className={cn(
          "relative flex h-full w-full flex-col border px-4 py-3.5", "rounded-[var(--card-radius,0.75rem)]",
          hover ? "border-border" : "border-border/50",
          "bg-tint-prompt",
          openable ? "cursor-pointer" : arrange ? "cursor-grab" : "cursor-default",
        )}
      >
        <div className="mb-2 flex items-center gap-2">
          <TypePill card={card} />
        </div>
        <EditableTitle
          value={card.title}
          onCommit={(v) => renameCard(card.id, v)}
          className="text-[13px] font-semibold text-foreground"
          clamp={1}
        />

        {card.grid.h > 1 && (
          <p className="mt-2 min-h-0 flex-1 overflow-hidden rounded-lg bg-background/50 px-2.5 py-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {card.data.body}
          </p>
        )}

        <CardFooter>
          <PrimaryHint icon={<Copy className="size-3" />}>Copy prompt</PrimaryHint>
          <span>Prompt text</span>
        </CardFooter>

        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── File card: html gets a snapshot face (url-card parity); rest stay chips ─── */
  if (card.data.preview && card.grid.h > 1) {
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => !arrange && setFocused(card.id)}
        title={arrange ? undefined : "Click to preview"}
        className={cn(
          "relative flex h-full w-full flex-col border px-4 py-3.5",
          "rounded-[var(--card-radius,0.75rem)]",
          hover ? "border-border" : "border-border/50",
          "bg-card",
          arrange ? "cursor-grab" : "cursor-pointer",
        )}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
            <FileText className="size-3.5 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-1.5">
              <TypePill card={card} />
              <Badge variant="secondary" className="font-mono text-[9px] tracking-wide uppercase">
                {card.data.ext}
              </Badge>
            </div>
            <EditableTitle
              value={card.title}
              onCommit={(v) => renameCard(card.id, v)}
              className="text-[13px] font-semibold text-foreground"
              clamp={1}
            />
          </div>
        </div>
        <div className="mt-2.5 min-h-0 flex-1 overflow-hidden rounded-lg border border-border/50 bg-card">
          <img
            src={`duju://${card.data.preview}?t=${card.data.previewTakenAt ?? ""}`}
            alt=""
            draggable={false}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <CardFooter>
          <PrimaryHint icon={<Maximize2 className="size-3" />}>Preview file</PrimaryHint>
          <span>{card.data.sizeLabel}</span>
        </CardFooter>
        {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
      </div>
    )
  }

  /* ─── File card: minimal icon + info ─── */
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => !arrange && setFocused(card.id)}
      title={arrange ? undefined : "Click to preview"}
      className={cn(
        "relative flex h-full w-full items-center gap-3 border px-4", "rounded-[var(--card-radius,0.75rem)]",
        hover ? "border-border" : "border-border/50",
        "bg-card",
        arrange ? "cursor-grab" : "cursor-pointer",
      )}
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
        <FileText className="size-[18px] text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5"><TypePill card={card} /></div>
        <EditableTitle
          value={card.title}
          onCommit={(v) => renameCard(card.id, v)}
          className="text-[13px] font-semibold text-foreground"
          clamp={1}
        />
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{card.data.sizeLabel} · click to preview</p>
      </div>
      {showTools && <CardToolbar card={card} copied={copied} onCopy={copy} />}
    </div>
  )
}
