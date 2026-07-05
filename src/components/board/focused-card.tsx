import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  ExternalLink,
  Eye,
  FileText,
  FolderSearch,
  Link2,
  Maximize2,
  Pencil,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { domainOf } from "@/lib/board/types"
import type { Card as CardType_Media } from "@/lib/board/types"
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
/** Quick-look style media viewer: dark immersive overlay, original image at
 *  full fidelity, arrow-key navigation across the space's media cards. */
function MediaViewer({ card }: { card: Extract<CardType_Media, { type: "media" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const revealCard = useBoard((s) => s.revealCard)
  // Select the stable array, derive with useMemo — selectors must never
  // return freshly-built objects (uncached getSnapshot -> infinite loop).
  const cards = useBoard((s) => s.cards)
  const siblings = useMemo(
    () => cards.filter((c) => c.spaceId === card.spaceId && c.type === "media"),
    [cards, card.spaceId],
  )
  const index = siblings.findIndex((c) => c.id === card.id)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && index < siblings.length - 1) setFocused(siblings[index + 1].id)
      if (e.key === "ArrowLeft" && index > 0) setFocused(siblings[index - 1].id)
      if (e.key === "+" || e.key === "=") zoomBy(1.25)
      if (e.key === "-") zoomBy(0.8)
      if (e.key === "0") resetView()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, siblings, setFocused])

  const src = card.data.vaultPath
    ? `duju://${card.data.vaultPath}`
    : card.data.thumb
      ? `duju://${card.data.thumb}`
      : null

  /* ---- reframe mode: drag a frame (the card's exact tile aspect) over the
     image to choose what the card face shows (object-position focal point) */
  const patchData = useBoard((s) => s.patchData)
  const cellWidth = useBoard((s) => s.cellWidth)
  const [adjust, setAdjust] = useState(false)
  const [focus, setFocusPt] = useState({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
  const dragRef = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null)
  const imgBoxRef = useRef<HTMLDivElement>(null)

  /* ---- zoom & pan */
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [panningImg, setPanningImg] = useState(false)
  const panRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }
  const zoomBy = (factor: number) =>
    setZoom((z) => {
      const next = Math.min(5, Math.max(1, z * factor))
      if (next === 1) setPan({ x: 0, y: 0 })
      return next
    })

  useEffect(() => {
    setAdjust(false)
    setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [card.id, card.data.focusX, card.data.focusY])

  const canAdjust = !!card.data.width && !!card.data.height && !!card.data.thumb
  const imgAR = canAdjust ? card.data.width! / card.data.height! : 1
  const cellAR = (card.grid.w * cellWidth) / (card.grid.h * 86)
  // object-cover visible region, as % of the image box
  const fracW = imgAR > cellAR ? (cellAR / imgAR) * 100 : 100
  const fracH = imgAR > cellAR ? 100 : (imgAR / cellAR) * 100
  const frameLeft = (focus.x / 100) * (100 - fracW)
  const frameTop = (focus.y / 100) * (100 - fracH)

  const onFramePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !imgBoxRef.current) return
    const rect = imgBoxRef.current.getBoundingClientRect()
    const travelX = (rect.width * (100 - fracW)) / 100
    const travelY = (rect.height * (100 - fracH)) / 100
    const nx = travelX > 0 ? dragRef.current.fx + ((e.clientX - dragRef.current.x) / travelX) * 100 : focus.x
    const ny = travelY > 0 ? dragRef.current.fy + ((e.clientY - dragRef.current.y) / travelY) * 100 : focus.y
    setFocusPt({ x: Math.min(100, Math.max(0, nx)), y: Math.min(100, Math.max(0, ny)) })
  }

  // While reframing, Esc cancels the frame — not the viewer (capture phase
  // beats the generic close handler).
  useEffect(() => {
    if (!adjust) return
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation()
        setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
        setAdjust(false)
      }
    }
    window.addEventListener("keydown", onEsc, { capture: true })
    return () => window.removeEventListener("keydown", onEsc, { capture: true })
  }, [adjust, card.data.focusX, card.data.focusY])

  const applyFraming = () => {
    patchData(card.id, { focusX: Math.round(focus.x), focusY: Math.round(focus.y) })
    setAdjust(false)
  }

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-black/92 backdrop-blur-sm"
    >
      <div className="flex shrink-0 items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setFocused(null)}
          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-white/80 hover:bg-white/10"
          title="Close (Esc)"
        >
          <X className="size-4" />
        </button>
        <span className="truncate text-[13px] font-medium text-white/90">{card.title}</span>
        <span className="text-[11px] text-white/50">{card.data.meta}</span>
        <div className="flex-1" />
        {siblings.length > 1 && (
          <span className="text-[11px] tabular-nums text-white/50">
            {index + 1} / {siblings.length}
          </span>
        )}
        {adjust && (
          <span className="text-[11px] text-white/60">Drag the frame · card shows this region</span>
        )}
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-14 pb-8"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setFocused(null)
        }}
        onWheel={(e) => {
          if (adjust) return
          if (e.ctrlKey || e.metaKey) {
            zoomBy(e.deltaY < 0 ? 1.12 : 0.9) // trackpad pinch / ctrl+scroll
          } else if (zoom > 1) {
            setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }))
          }
        }}
        onDoubleClick={() => {
          if (!adjust) (zoom > 1 ? resetView() : setZoom(2))
        }}
      >
        {src ? (
          <div
            ref={imgBoxRef}
            className={cn(
              "relative inline-block max-h-full max-w-full",
              !panningImg && "transition-transform duration-150",
              !adjust && zoom > 1 && (panningImg ? "cursor-grabbing" : "cursor-grab"),
            )}
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            onPointerDown={(e) => {
              if (adjust || zoom <= 1) return
              panRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
              setPanningImg(true)
              ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!panRef.current) return
              setPan({
                x: panRef.current.px + (e.clientX - panRef.current.x),
                y: panRef.current.py + (e.clientY - panRef.current.y),
              })
            }}
            onPointerUp={() => {
              panRef.current = null
              setPanningImg(false)
            }}
            onPointerCancel={() => {
              panRef.current = null
              setPanningImg(false)
            }}
          >
            <img
              src={src}
              alt={card.title}
              draggable={false}
              className="max-h-[76vh] max-w-full rounded-lg object-contain shadow-2xl"
            />
            {adjust && (
              <div
                onPointerDown={(e) => {
                  dragRef.current = { x: e.clientX, y: e.clientY, fx: focus.x, fy: focus.y }
                  ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
                }}
                onPointerMove={onFramePointerMove}
                onPointerUp={() => (dragRef.current = null)}
                onPointerCancel={() => (dragRef.current = null)}
                className="absolute cursor-grab rounded-md border-2 border-white active:cursor-grabbing"
                style={{
                  left: `${frameLeft}%`,
                  top: `${frameTop}%`,
                  width: `${fracW}%`,
                  height: `${fracH}%`,
                  boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
                }}
                title="Drag to choose what the card shows"
              />
            )}
          </div>
        ) : (
          <div className="text-[13px] text-white/60">No image data for this card</div>
        )}

        {!adjust && index > 0 && (
          <button
            type="button"
            onClick={() => setFocused(siblings[index - 1].id)}
            className="absolute left-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            title="Previous (←)"
          >
            <ChevronLeft className="size-5" />
          </button>
        )}
        {!adjust && index < siblings.length - 1 && (
          <button
            type="button"
            onClick={() => setFocused(siblings[index + 1].id)}
            className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            title="Next (→)"
          >
            <ChevronRight className="size-5" />
          </button>
        )}
      </div>

      {/* floating action pill (mirrors the url snapshot peek) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl bg-white/10 px-2 py-1.5 shadow-2xl backdrop-blur-md">
          {adjust ? (
            <>
              <button
                type="button"
                onClick={applyFraming}
                title="Apply framing"
                className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15"
              >
                <Check className="size-4 text-green-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
                  setAdjust(false)
                }}
                title="Cancel"
                className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15"
              >
                <X className="size-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => zoomBy(0.8)}
                title="Zoom out (-)"
                className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15 disabled:opacity-40"
                disabled={zoom <= 1}
              >
                <ZoomOut className="size-4" />
              </button>
              <button
                type="button"
                onClick={resetView}
                title="Reset zoom (0)"
                className="h-9 min-w-12 cursor-pointer rounded-xl px-1 text-center font-mono text-[11px] tabular-nums text-white/80 hover:bg-white/15"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => zoomBy(1.25)}
                title="Zoom in (+)"
                className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15 disabled:opacity-40"
                disabled={zoom >= 5}
              >
                <ZoomIn className="size-4" />
              </button>
              <div className="mx-0.5 h-5 w-px bg-white/20" />
              {canAdjust && (
                <button
                  type="button"
                  onClick={() => {
                    resetView()
                    setAdjust(true)
                  }}
                  title="Adjust card framing"
                  className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15"
                >
                  <Crop className="size-4" />
                </button>
              )}
              {card.data.vaultPath && (
                <button
                  type="button"
                  onClick={() => revealCard(card.id)}
                  title="Reveal in Finder"
                  className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:bg-white/15"
                >
                  <FolderSearch className="size-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** File preview: Chromium's built-in viewer over duju:// handles pdf (and
 *  plain text) — everything else gets an info panel with Reveal. */
function FileViewer({ card }: { card: Extract<CardType_Media, { type: "file" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const revealCard = useBoard((s) => s.revealCard)
  const previewable = ["pdf", "txt", "md", "csv"].includes(card.data.ext)

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-black/80 backdrop-blur-sm"
    >
      <div className="flex shrink-0 items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setFocused(null)}
          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-white/80 hover:bg-white/10"
          title="Close (Esc)"
        >
          <X className="size-4" />
        </button>
        <span className="truncate text-[13px] font-medium text-white/90">{card.title}</span>
        <span className="text-[11px] text-white/50">{card.data.sizeLabel}</span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => revealCard(card.id)}
          className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium text-white/80 hover:bg-white/10"
        >
          <FolderSearch className="size-3.5" /> Reveal in Finder
        </button>
      </div>

      {previewable ? (
        <div className="min-h-0 flex-1 px-6 pb-6">
          <iframe
            src={`duju://${card.data.vaultPath}`}
            title={card.title}
            className="h-full w-full rounded-lg border-0 bg-white shadow-2xl"
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 pb-10">
          <FileText className="size-8 text-white/40" />
          <div className="text-[13px] font-medium text-white/80">{card.title}</div>
          <div className="text-[11.5px] text-white/50">{card.data.sizeLabel} · no inline preview</div>
        </div>
      )}
    </div>
  )
}

/** Snapshot peek for url cards (Arc-style): static capture with timestamp,
 *  "won't refresh" label, and a floating action pill. Opening the live site
 *  is an explicit action here — never the default. */
function ClipViewer({ card }: { card: Extract<CardType_Media, { type: "url" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const openUrlCard = useBoard((s) => s.openUrlCard)
  const captureClip = useBoard((s) => s.captureClip)
  const [capturing, setCapturing] = useState(false)
  const [copied, setCopied] = useState(false)
  const autoFired = useRef(false)

  const retake = async () => {
    setCapturing(true)
    await captureClip(card.id)
    setCapturing(false)
  }

  // First open of a card without a snapshot: capture automatically.
  useEffect(() => {
    if (!card.data.clip && !autoFired.current) {
      autoFired.current = true
      void retake()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id])

  const copyLink = () => {
    void navigator.clipboard?.writeText(card.data.url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  const taken = card.data.clipTakenAt ? new Date(card.data.clipTakenAt) : null
  const stamp = taken
    ? `${taken.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · ${taken.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : null

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-paper"
    >
      {/* mono header: timestamp left, source url right */}
      <div className="flex shrink-0 items-center gap-3 px-6 py-4 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
        <button
          type="button"
          onClick={() => setFocused(null)}
          className="flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-foreground/5"
          title="Close (Esc)"
        >
          <X className="size-4 text-foreground" />
        </button>
        <span className="truncate">
          {capturing ? "Capturing…" : stamp ? `${stamp} · Won't refresh` : "Snapshot"}
        </span>
        <div className="flex-1" />
        <span className="hidden max-w-[40%] truncate sm:block">{card.data.url}</span>
      </div>

      {/* the snapshot */}
      <div
        className="min-h-0 flex-1 overflow-y-auto px-6 pb-24"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setFocused(null)
        }}
      >
        {card.data.clip ? (
          <img
            src={`duju://${card.data.clip}?t=${card.data.clipTakenAt ?? ""}`}
            alt={card.title}
            draggable={false}
            className={cn(
              "mx-auto w-full max-w-5xl rounded-xl border border-border/60 shadow-xl shadow-foreground/10",
              capturing && "opacity-50",
            )}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
            {capturing ? (
              <>
                <RefreshCw className="size-5 animate-spin" />
                <span className="text-[13px]">Taking a snapshot of {domainOf(card.data.url)}…</span>
              </>
            ) : (
              <>
                <span className="text-[13px]">No snapshot yet</span>
                <button
                  type="button"
                  onClick={() => void retake()}
                  className="cursor-pointer rounded-md bg-foreground px-3 py-1.5 text-[12px] font-medium text-background"
                >
                  Capture snapshot
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* floating action pill */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl bg-foreground/95 px-2 py-1.5 shadow-2xl shadow-foreground/30 backdrop-blur">
          <button
            type="button"
            onClick={() => void retake()}
            title="Retake snapshot"
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-background/90 hover:bg-background/15"
          >
            <RefreshCw className={cn("size-4", capturing && "animate-spin")} />
          </button>
          <button
            type="button"
            onClick={() => openUrlCard(card.id)}
            title="Open in browser"
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-background/90 hover:bg-background/15"
          >
            <ExternalLink className="size-4" />
          </button>
          <button
            type="button"
            onClick={copyLink}
            title="Copy link"
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-background/90 hover:bg-background/15"
          >
            {copied ? <Check className="size-4 text-green-400" /> : <Link2 className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  )
}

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

  if (!card) return null
  if (card.type === "media") return <MediaViewer card={card} />
  if (card.type === "file") return <FileViewer card={card} />
  if (card.type === "url") return <ClipViewer card={card} />
  if (card.type !== "note" && card.type !== "prompt") return null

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
