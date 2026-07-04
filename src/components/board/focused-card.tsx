import { ArrowLeft, Copy, Eye, Maximize2, Pencil, X } from "lucide-react"
import { Fragment, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"
import { EDGE, TINT, TYPE_ICON, TYPE_LABEL } from "./card-view"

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

function MdPreview({ text }: { text: string }) {
  return (
    <div className="text-[14.5px] leading-relaxed text-ink-soft">
      {text.split("\n").map((ln, i) => {
        if (ln.startsWith("## "))
          return (
            <h3 key={i} className="mt-4 mb-1.5 font-display text-[17px] font-semibold text-ink">
              {ln.slice(3)}
            </h3>
          )
        if (ln.startsWith("# "))
          return (
            <h2 key={i} className="mt-5 mb-2 font-display text-[21px] font-bold text-ink">
              {ln.slice(2)}
            </h2>
          )
        if (/^[-*] /.test(ln))
          return (
            <div key={i} className="my-0.5 flex gap-2">
              <span className="text-cobalt">•</span>
              <span>{ln.slice(2)}</span>
            </div>
          )
        const num = ln.match(/^(\d+)\. /)
        if (num)
          return (
            <div key={i} className="my-0.5 flex gap-2">
              <span className="tabular-nums text-cobalt">{num[1]}.</span>
              <span>{ln.replace(/^\d+\. /, "")}</span>
            </div>
          )
        if (ln.trim() === "") return <div key={i} className="h-2.5" />
        return (
          <p key={i} className="my-0.5">
            {ln}
          </p>
        )
      })}
    </div>
  )
}

/**
 * Generic card-focus container (PLAN.md v1): notes are the first tenant,
 * prompts reuse it, stacks will too. Modal at >=900px window, full-window below,
 * restyles live on resize without closing.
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

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className={cn(
        "fixed inset-0 z-40 flex items-center justify-center",
        full ? "bg-paper" : "bg-ink/35 backdrop-blur-sm",
      )}
    >
      <div
        className={cn(
          "flex flex-col overflow-hidden bg-white transition-all duration-200",
          full
            ? "h-full w-full rounded-none border-0"
            : "h-[min(84vh,760px)] w-[min(85vw,920px)] rounded-2xl border border-hairline shadow-2xl shadow-ink/25",
        )}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-hairline px-4 py-3">
          <button
            type="button"
            title={full ? "Back to board" : "Close (Esc)"}
            onClick={() => setFocused(null)}
            className="flex size-7 cursor-pointer items-center justify-center rounded-md hover:bg-tint-file"
          >
            {full ? <ArrowLeft className="size-4 text-ink" /> : <X className="size-4 text-ink" />}
          </button>
          <div className={cn("flex size-6.5 items-center justify-center rounded-lg border", TINT[card.type], EDGE[card.type])}>
            <Icon className="size-3.5 text-ink" />
          </div>
          <span className="text-xs text-mist">
            {spaceLabel} · {TYPE_LABEL[card.type]} · {full ? "Full window" : "Focused"}
          </span>
          {!isNote && (
            <span className="inline-flex h-4 items-center rounded border border-edge-prompt bg-white px-1.5 font-mono text-[9.5px] text-violet-700">
              {card.data.model}
            </span>
          )}
          <div className="flex-1" />
          {isNote ? (
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              className={cn(
                "flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-semibold",
                preview ? "bg-cobalt-soft text-cobalt" : "text-ink hover:bg-tint-file",
              )}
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
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(body).catch(() => {})}
              className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-cobalt-soft px-2.5 text-[11.5px] font-semibold text-cobalt"
            >
              <Copy className="size-3.5" /> Copy
            </button>
          )}
          {isModal && (
            <button
              type="button"
              title={forceFull ? "Exit full window" : "Full window"}
              onClick={() => setForceFull((f) => !f)}
              className="flex size-7 cursor-pointer items-center justify-center rounded-md hover:bg-tint-file"
            >
              <Maximize2 className={cn("size-3.5", forceFull ? "text-cobalt" : "text-ink")} />
            </button>
          )}
        </div>

        {/* Prose column stays readable no matter how wide the surface gets. */}
        <div className="flex flex-1 justify-center overflow-y-auto">
          <div className="flex w-full max-w-[700px] flex-col px-7 pt-9 pb-16">
            <input
              value={card.title}
              onChange={(e) => renameCard(card.id, e.target.value)}
              placeholder={isNote ? "Untitled note" : "Untitled prompt"}
              className="mb-3.5 w-full border-0 bg-transparent font-display text-[26px] font-bold text-ink outline-none"
            />
            {isNote && preview ? (
              <MdPreview text={body} />
            ) : (
              <textarea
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
                  "min-h-80 w-full flex-1 resize-none border-0 bg-transparent leading-relaxed outline-none",
                  isNote ? "text-[14.5px] text-ink-soft" : "font-mono text-[13px] text-violet-950/80",
                )}
              />
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-hairline px-4 py-2 text-[11px] text-mist">
          <span>
            {words} {words === 1 ? "word" : "words"}
          </span>
          <span>·</span>
          <span>Saved to vault</span>
          <div className="flex-1" />
          <span>{isModal ? "Esc to close" : "Window under 900px — full-window mode"}</span>
        </div>
      </div>
    </div>
  )
}
