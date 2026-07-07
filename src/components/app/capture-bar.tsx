import { ArrowDownLeft, CornerDownLeft } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { TYPE_ICON, TYPE_LABEL, TINT, EDGE } from "@/components/board/card-view"
import { Kbd } from "@/components/ui/kbd"
import { Textarea } from "@/components/ui/textarea"

/**
 * Capture bar — the content-first replacement for pick-a-type-then-type.
 * Summoned by Cmd+N. Paste or type anything; the type is INFERRED and shown
 * as a morphing badge (Tab overrides). Enter commits through the same store
 * path as every other creation (addCardTo -> placement scan, url pipeline).
 * Cmd+Enter on a note commits AND opens the focused editor for long-form.
 * Blur does nothing — only Enter and Escape have consequences.
 */

const URL_RE = /^(https?:\/\/|www\.)[^\s]+\.[^\s]{2,}$/i

const detect = (raw: string): CardType => {
  const t = raw.trim()
  if (!t) return "note"
  if (!t.includes("\n") && URL_RE.test(t)) return "url"
  return "note"
}

const normalizeUrl = (raw: string) =>
  /^www\./i.test(raw.trim()) ? `https://${raw.trim()}` : raw.trim()

/** Types the badge can cycle through for a given detection. */
const cycleFor = (detected: CardType): CardType[] =>
  detected === "url" ? ["url", "note", "prompt"] : ["note", "prompt"]

export function CaptureBar() {
  const open = useBoard((s) => s.captureOpen)
  const setOpen = useBoard((s) => s.setCaptureOpen)
  const spaceId = useBoard((s) => s.spaceId)
  const spaces = useBoard((s) => s.spaces)
  const addCardTo = useBoard((s) => s.addCardTo)
  const setFocused = useBoard((s) => s.setFocused)
  const setPulseId = useBoard((s) => s.setPulseId)

  const [value, setValue] = useState("")
  const [override, setOverride] = useState<CardType | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)

  const detected = useMemo(() => detect(value), [value])
  const type = override ?? detected
  const Icon = TYPE_ICON[type]
  const spaceLabel = spaces.find((sp) => sp.id === spaceId)?.label ?? ""
  const multiline = value.includes("\n") || value.length > 90

  // Detection changed under an override that no longer applies -> release it.
  useEffect(() => {
    if (override && !cycleFor(detected).includes(override)) setOverride(null)
  }, [detected, override])

  useEffect(() => {
    if (open) {
      setValue("")
      setOverride(null)
      // next frame: the dialog needs to mount first
      requestAnimationFrame(() => ref.current?.focus())
    }
  }, [open])

  if (!open) return null

  const commit = (expand: boolean) => {
    const trimmed = value.trim()
    if (!trimmed) return setOpen(false)
    const payload = type === "url" ? normalizeUrl(trimmed) : trimmed
    const card = addCardTo(spaceId, type, { value: payload })
    setOpen(false)
    if (expand && (type === "note" || type === "prompt")) {
      setFocused(card.id)
    } else {
      // land marker: pulse the new card so the eye finds where it went
      setPulseId(card.id)
      window.setTimeout(() => {
        if (useBoard.getState().pulseId === card.id) useBoard.getState().setPulseId(null)
      }, 1600)
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === "Escape") {
      e.preventDefault()
      setOpen(false)
      return
    }
    if (e.key === "Tab") {
      e.preventDefault()
      const cycle = cycleFor(detected)
      const i = cycle.indexOf(type)
      setOverride(cycle[(i + 1) % cycle.length])
      return
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      commit(e.metaKey || e.ctrlKey)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-[18vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        // click on the scrim (not the bar) dismisses — but never commits
        if (e.target === e.currentTarget) setOpen(false)
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start gap-3 px-4 pt-4 pb-3">
          {/* morphing type badge */}
          <div
            className={cn(
              "mt-0.5 flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 transition-colors",
              TINT[type],
              EDGE[type],
            )}
          >
            <Icon className="size-3.5 text-foreground" />
            <span className="text-[11px] font-medium text-foreground">{TYPE_LABEL[type]}</span>
          </div>

          <Textarea
            ref={ref}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            rows={multiline ? 4 : 1}
            aria-label="Capture content"
            placeholder="Paste a link, jot a note, drop a thought…"
            className={cn(
              "min-w-0 flex-1 resize-none border-0 bg-transparent pt-1 font-sans text-[14px] leading-relaxed shadow-none",
              "placeholder:text-muted-foreground/60 focus-visible:ring-0",
              type === "prompt" && "font-mono text-[13px]",
            )}
          />
        </div>

        <div className="flex items-center gap-3 border-t border-border/60 bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd> capture to <span className="font-medium text-foreground/70">{spaceLabel}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>⇥</Kbd> type
          </span>
          {(type === "note" || type === "prompt") && (
            <span className="flex items-center gap-1.5">
              <Kbd>⌘↵</Kbd> capture &amp; open
            </span>
          )}
          <div className="flex-1" />
          {type === "url" && value.trim() && (
            <span className="flex items-center gap-1 text-primary/80">
              <ArrowDownLeft className="size-3" /> saves with snapshot
            </span>
          )}
          {type !== "url" && (
            <span className="flex items-center gap-1">
              <CornerDownLeft className="size-3" /> ⇧↵ newline
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
