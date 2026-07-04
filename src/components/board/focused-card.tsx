import { ArrowLeft, Copy, Eye, Maximize2, Pencil, X } from "lucide-react"
import { Fragment, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"
import { EDGE, TINT, TYPE_ICON, TYPE_LABEL } from "./card-view"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog"

const BREAKPOINT = 900

function useWindowWidth() {
  const [w, setW] = useState(() => (typeof window === "undefined" ? 1200 : window.innerWidth))
  useEffect(() => {
    const onResize = () => setW(window.innerWidth)
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])
  return w
}

/** Renders [[card-id]] / [[card-id|Label]] wikilinks as card chips.
 *  Note/prompt targets open in the focused view; url targets open in the browser. */
function WikiText({ text }: { text: string }) {
  const cards = useBoard((s) => s.cards)
  const setFocused = useBoard((s) => s.setFocused)

  const parts = text.split(/(\[\[[^\]]+\]\])/g)
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/)
        if (!m) return <span key={i}>{part}</span>
        const target = cards.find((c) => c.id === m[1].trim())
        const label = m[2]?.trim() || target?.title || m[1].trim()
        if (!target)
          return (
            <span key={i} className="rounded bg-muted px-1 text-muted-foreground line-through">
              {label}
            </span>
          )
        const Icon = TYPE_ICON[target.type]
        return (
          <button
            key={i}
            type="button"
            onClick={() => {
              if (target.type === "note" || target.type === "prompt") setFocused(target.id)
              else if (target.type === "url") window.open(target.data.url, "_blank")
            }}
            className="inline-flex translate-y-px cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[12.5px] font-medium text-foreground hover:border-primary"
          >
            <Icon className="size-3 text-muted-foreground" />
            {label}
          </button>
        )
      })}
    </>
  )
}

function MdPreview({ text }: { text: string }) {
  return (
    <div className="text-[14.5px] leading-relaxed text-muted-foreground">
      {text.split("\n").map((ln, i) => {
        if (ln.startsWith("## "))
          return (
            <h3 key={i} className="mt-4 mb-1.5 font-display text-[17px] font-semibold text-foreground">
              {ln.slice(3)}
            </h3>
          )
        if (ln.startsWith("# "))
          return (
            <h2 key={i} className="mt-5 mb-2 font-display text-[21px] font-bold text-foreground">
              {ln.slice(2)}
            </h2>
          )
        if (/^[-*] /.test(ln))
          return (
            <div key={i} className="my-0.5 flex gap-2">
              <span className="text-primary">•</span>
              <span>
                <WikiText text={ln.slice(2)} />
              </span>
            </div>
          )
        const num = ln.match(/^(\d+)\. /)
        if (num)
          return (
            <div key={i} className="my-0.5 flex gap-2">
              <span className="tabular-nums text-primary">{num[1]}.</span>
              <span>
                <WikiText text={ln.replace(/^\d+\. /, "")} />
              </span>
            </div>
          )
        if (ln.trim() === "") return <div key={i} className="h-2.5" />
        return (
          <p key={i} className="my-0.5">
            <WikiText text={ln} />
          </p>
        )
      })}
    </div>
  )
}

/**
 * Generic card-focus container: notes are the first tenant,
 * prompts reuse it, stacks will too. Modal at >=900px window, full-window below.
 */
export function FocusedCard() {
  const focusedId = useBoard((s) => s.focusedId)
  const card = useBoard((s) => s.cards.find((c) => c.id === focusedId))
  const setFocused = useBoard((s) => s.setFocused)
  const renameCard = useBoard((s) => s.renameCard)
  const patchData = useBoard((s) => s.patchData)
  const spaces = useBoard((s) => s.spaces)

  const winW = useWindowWidth()
  const [preview, setPreview] = useState(false)
  const [forceFull, setForceFull] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  const isModal = winW >= BREAKPOINT
  const full = !isModal || forceFull

  useEffect(() => {
    setPreview(false)
    setForceFull(false)
  }, [focusedId])

  useEffect(() => {
    if (!card) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.activeElement?.tagName !== "INPUT") setFocused(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [card, setFocused])

  useEffect(() => {
    if (card && !preview) bodyRef.current?.focus()
  }, [card, preview])

  if (!card || (card.type !== "note" && card.type !== "prompt")) return null

  const isNote = card.type === "note"
  const body = isNote ? card.data.markdown : card.data.body
  const words = body.trim() ? body.trim().split(/\s+/).length : 0
  const Icon = TYPE_ICON[card.type]
  const spaceLabel = spaces.find((s) => s.id === card.spaceId)?.label

  const editorContent = (
    <div
      className={cn(
        "flex flex-col overflow-hidden bg-background transition-all duration-200",
        full
          ? "h-full w-full rounded-none border-0"
          : "h-[min(84vh,760px)] w-[min(85vw,920px)] rounded-2xl border border-border shadow-2xl shadow-foreground/25",
      )}
    >
      {/* Header toolbar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setFocused(null)}
        >
          {full ? <ArrowLeft className="size-4" /> : <X className="size-4" />}
        </Button>
        <div className={cn("flex size-6.5 items-center justify-center rounded-lg border", TINT[card.type], EDGE[card.type])}>
          <Icon className="size-3.5 text-foreground" />
        </div>
        <span className="text-xs text-muted-foreground">
          {spaceLabel} · {TYPE_LABEL[card.type]} · {full ? "Full window" : "Focused"}
        </span>
        {!isNote && (
          <Badge variant="outline" className="h-4 rounded px-1.5 font-mono text-[9.5px] text-violet-700">
            {card.data.model}
          </Badge>
        )}
        <div className="flex-1" />
        {isNote ? (
          <Button
            variant={preview ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setPreview((p) => !p)}
          >
            {preview ? (
              <Fragment>
                <Pencil className="size-3.5" /> Edit
              </Fragment>
            ) : (
              <Fragment>
                <Eye className="size-3.5" /> Preview
              </Fragment>
            )}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void navigator.clipboard?.writeText(body).catch(() => {})}
          >
            <Copy className="size-3.5" /> Copy
          </Button>
        )}
        {isModal && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setForceFull((f) => !f)}
          >
            <Maximize2 className={cn("size-3.5", forceFull && "text-primary")} />
          </Button>
        )}
      </div>

      {/* Prose column */}
      <div className="flex flex-1 justify-center overflow-y-auto">
        <div className="flex w-full max-w-[700px] flex-col px-7 pt-9 pb-16">
          <Input
            value={card.title}
            onChange={(e) => renameCard(card.id, e.target.value)}
            placeholder={isNote ? "Untitled note" : "Untitled prompt"}
            className="mb-3.5 h-auto border-0 bg-transparent font-display text-[26px] font-bold text-foreground shadow-none focus-visible:ring-0 focus-visible:border-transparent"
          />
          {isNote && preview ? (
            <MdPreview text={body} />
          ) : (
            <Textarea
              ref={bodyRef}
              value={body}
              onChange={(e) =>
                patchData(card.id, isNote ? { markdown: e.target.value } : { body: e.target.value })
              }
              placeholder={
                isNote
                  ? "Write in markdown — # headings, - lists…"
                  : "Prompt body — use {variables} for fill-ins"
              }
              className={cn(
                "min-h-80 w-full flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:border-transparent leading-relaxed",
                isNote ? "text-[14.5px] text-muted-foreground" : "font-mono text-[13px] text-violet-950/80",
              )}
            />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center gap-2.5 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
        <span>
          {words} {words === 1 ? "word" : "words"}
        </span>
        <Separator orientation="vertical" className="h-3" />
        <span>Saved to vault</span>
        <div className="flex-1" />
        <span>{isModal ? "Esc to close" : "Window under 900px — full-window mode"}</span>
      </div>
    </div>
  )

  // Full-window mode: render directly without Dialog
  if (full) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-background">
        {editorContent}
      </div>
    )
  }

  // Modal mode: use shadcn Dialog
  return (
    <Dialog open onOpenChange={(open) => !open && setFocused(null)}>
      <DialogPortal>
        <DialogOverlay />
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <DialogTitle className="sr-only">{card.title || "Edit card"}</DialogTitle>
          {editorContent}
        </div>
      </DialogPortal>
    </Dialog>
  )
}
