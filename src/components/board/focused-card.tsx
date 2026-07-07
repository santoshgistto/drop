import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  ExternalLink,
  FileText,
  FolderSearch,
  Link2,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { domainOf } from "@/lib/board/types"

const isPlayableUrl = (url: string) =>
  /youtu\.?be|vimeo|soundcloud|dailymotion|twitch|streamable|wistia|mixcloud/i.test(url)

/** Convert a video page URL to its embeddable iframe URL. */
function toEmbedUrl(url: string): string {
  // YouTube
  const ytMatch = url.match(/(?:youtu\.be\/|[?&]v=)([a-zA-Z0-9_-]{11})/)
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`
  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/)
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`
  // Fallback: return as-is
  return url
}
import type { Card as CardType_Media } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { EDGE, TINT, TYPE_ICON } from "./card-view"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NoteEditor } from "./note-editor"
import { Separator } from "@/components/ui/separator"

function isMacDesktopApp() {
  return typeof navigator !== "undefined" && /Mac/.test(navigator.platform) && !!window.electronAPI
}

function PreviewBackButton({
  onClick,
  light = false,
}: {
  onClick: () => void
  light?: boolean
}) {
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className={cn(
        "shrink-0 rounded-full border shadow-sm",
        light
          ? "border-black/5 bg-black/4 text-foreground hover:bg-black/8"
          : "border-white/10 bg-white/8 text-white backdrop-blur-md hover:bg-white/14",
      )}
      onClick={onClick}
      title="Back (Esc)"
    >
      <ArrowLeft className="size-5" />
    </Button>
  )
}

/** Quick-look style media viewer: dark immersive overlay, original image at
 *  full fidelity, arrow-key navigation across the space's media cards. */
function MediaViewer({ card }: { card: Extract<CardType_Media, { type: "media" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const adjustRequested = useBoard((s) => s.mediaAdjustRequestId === card.id)
  const setMediaAdjustRequest = useBoard((s) => s.setMediaAdjustRequest)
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
  const [adjust, setAdjust] = useState(adjustRequested)
  const [closeAfterApply, setCloseAfterApply] = useState(false)
  const [focus, setFocusPt] = useState({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
  const macChromeInset = isMacDesktopApp()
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
    setCloseAfterApply(false)
    setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [card.id, card.data.focusX, card.data.focusY])

  useEffect(() => {
    if (!adjustRequested) return
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
    setCloseAfterApply(true)
    setAdjust(true)
    setMediaAdjustRequest(null)
  }, [adjustRequested, card.data.focusX, card.data.focusY, setMediaAdjustRequest])

  const canAdjust = !!card.data.width && !!card.data.height && !!card.data.thumb
  const imgAR = canAdjust ? card.data.width! / card.data.height! : 1
  const cellAR = card.grid.w / card.grid.h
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
        setCloseAfterApply(false)
        setAdjust(false)
      }
    }
    window.addEventListener("keydown", onEsc, { capture: true })
    return () => window.removeEventListener("keydown", onEsc, { capture: true })
  }, [adjust, card.data.focusX, card.data.focusY])

  const applyFraming = () => {
    patchData(card.id, { focusX: Math.round(focus.x), focusY: Math.round(focus.y) })
    setAdjust(false)
    if (closeAfterApply) {
      setCloseAfterApply(false)
      setFocused(null)
    }
  }

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-overlay-bg backdrop-blur-sm"
    >
      <div className={cn("flex shrink-0 items-center gap-3 px-4 py-3", macChromeInset && "pt-12")}>
        <PreviewBackButton onClick={() => setFocused(null)} />
        <span className="truncate text-[13px] font-medium text-overlay-text">{card.title}</span>
        <span className="text-[11px] text-overlay-text-muted">{card.data.meta}</span>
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
                <Check className="size-4 text-primary" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusPt({ x: card.data.focusX ?? 50, y: card.data.focusY ?? 50 })
                  setCloseAfterApply(false)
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

const CODE_EXTS = ["txt", "md", "csv", "js", "jsx", "ts", "tsx", "css", "json"]

/** Read-only source pane for code/text files: fetched over duju://, rendered
 *  with line numbers on the viewer's dark chrome. Never executed. */
function CodePane({ vaultPath }: { vaultPath: string }) {
  const [text, setText] = useState<string | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(`duju://${vaultPath}`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => alive && setText(t.length > 500_000 ? `${t.slice(0, 500_000)}\n… (truncated)` : t))
      .catch(() => alive && setErr(true))
    return () => {
      alive = false
    }
  }, [vaultPath])

  if (err) return <div className="flex h-full items-center justify-center text-[13px] text-white/60">Could not read file</div>
  if (text === null) return <div className="flex h-full items-center justify-center text-[13px] text-white/50">Loading…</div>

  const lines = text.split("\n")
  return (
    <div className="h-full overflow-auto rounded-lg bg-[#101012] shadow-2xl">
      <div className="grid min-w-max grid-cols-[auto_1fr] gap-x-4 p-4 font-mono text-[12px] leading-[1.7]">
        {lines.map((ln, i) => (
          <div key={i} className="contents">
            <span className="select-none text-right text-white/25 tabular-nums">{i + 1}</span>
            <span className="whitespace-pre text-white/85">{ln || " "}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** File preview: pdf via Chromium's viewer, html rendered in a fully sandboxed
 *  iframe (no scripts), code/text as a source pane — else info panel. */
function FileViewer({ card }: { card: Extract<CardType_Media, { type: "file" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const revealCard = useBoard((s) => s.revealCard)
  const captureFilePreview = useBoard((s) => s.captureFilePreview)
  const macChromeInset = isMacDesktopApp()
  const isPdf = card.data.ext === "pdf"
  const isHtml = card.data.ext === "html" || card.data.ext === "htm"
  const isCode = CODE_EXTS.includes(card.data.ext)
  const previewable = isPdf || isHtml || isCode

  // html/pdf files imported before previews existed: backfill on first
  // open, same lazy pattern as ClipViewer's auto-capture.
  useEffect(() => {
    if ((isHtml || isPdf) && !card.data.preview) void captureFilePreview(card.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id])

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-overlay-bg backdrop-blur-sm"
    >
      <div className={cn("flex shrink-0 items-center gap-3 px-4 py-3", macChromeInset && "pt-12")}>
        <PreviewBackButton onClick={() => setFocused(null)} />
        <span className="truncate text-[13px] font-medium text-overlay-text">{card.title}</span>
        <span className="text-[11px] text-overlay-text-muted">{card.data.sizeLabel}</span>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="text-overlay-text hover:bg-overlay-btn"
          onClick={() => revealCard(card.id)}
        >
          <FolderSearch className="size-3.5" /> Reveal in Finder
        </Button>
      </div>

      {previewable ? (
        <div className="min-h-0 flex-1 px-6 pb-6">
          {isPdf ? (
            <iframe
              src={`duju://${card.data.vaultPath}`}
              title={card.title}
              className="h-full w-full rounded-lg border-0 bg-white shadow-2xl"
            />
          ) : isHtml ? (
            <iframe
              src={`duju://${card.data.vaultPath}`}
              title={card.title}
              sandbox="allow-scripts"
              className="h-full w-full rounded-lg border-0 bg-white shadow-2xl"
            />
          ) : (
            <CodePane vaultPath={card.data.vaultPath} />
          )}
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

/** Full-screen video player for YouTube, Vimeo, etc. */
function VideoViewer({ card }: { card: Extract<CardType_Media, { type: "url" }> }) {
  const setFocused = useBoard((s) => s.setFocused)
  const openUrlCard = useBoard((s) => s.openUrlCard)
  const [copied, setCopied] = useState(false)
  const macChromeInset = isMacDesktopApp()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocused(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [setFocused])

  const copyLink = () => {
    void navigator.clipboard?.writeText(card.data.url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setFocused(null)
      }}
      className="fixed inset-0 z-40 flex flex-col bg-overlay-bg"
    >
      <div className={cn("flex shrink-0 items-center gap-3 px-4 py-3", macChromeInset && "pt-12")}>
        <PreviewBackButton onClick={() => setFocused(null)} />
        <span className="truncate text-[13px] font-medium text-overlay-text">{card.title}</span>
        <span className="text-[11px] text-overlay-text-muted">{domainOf(card.data.url)}</span>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-overlay-text hover:bg-overlay-btn"
          onClick={() => openUrlCard(card.id)}
          title="Open in browser"
        >
          <ExternalLink data-icon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-overlay-text hover:bg-overlay-btn"
          onClick={copyLink}
          title="Copy link"
        >
          {copied ? <Check data-icon className="text-primary" /> : <Link2 data-icon />}
        </Button>
      </div>

      <div
        className="flex min-h-0 flex-1 items-center justify-center px-10 pb-10"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setFocused(null)
        }}
      >
        <div className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-xl shadow-2xl bg-black">
          <iframe
            src={toEmbedUrl(card.data.url)}
            className="absolute inset-0 h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      </div>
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
  const macChromeInset = isMacDesktopApp()
  const autoFired = useRef(false)

  /* ---- zoom: width-based (layout grows), so native 2-axis scrolling pans
     the tall full-page snapshot naturally */
  const BASE_W = 1024 // matches max-w-5xl
  const [zoom, setZoom] = useState(1)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [panningClip, setPanningClip] = useState(false)
  const panRef = useRef<{ x: number; y: number; sl: number; st: number } | null>(null)
  const zoomBy = (factor: number) => setZoom((z) => Math.min(4, Math.max(1, z * factor)))
  const resetView = () => setZoom(1)

  useEffect(() => {
    setZoom(1)
  }, [card.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "+" || e.key === "=") zoomBy(1.25)
      if (e.key === "-") zoomBy(0.8)
      if (e.key === "0") resetView()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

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
      <div
        className={cn(
          "flex shrink-0 items-center gap-3 px-6 py-4 font-mono text-[11px] tracking-widest text-muted-foreground uppercase",
          macChromeInset && "pt-12",
        )}
      >
        <PreviewBackButton light onClick={() => setFocused(null)} />
        <span className="truncate">
          {capturing ? "Capturing…" : stamp ? `${stamp} · Won't refresh` : "Snapshot"}
        </span>
        <div className="flex-1" />
        <span className="hidden max-w-[40%] truncate sm:block">{card.data.url}</span>
      </div>

      {/* the snapshot */}
      <div
        ref={scrollRef}
        className={cn(
          "min-h-0 flex-1 overflow-auto px-6 pb-24",
          zoom > 1 && (panningClip ? "cursor-grabbing" : "cursor-grab"),
        )}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setFocused(null)
        }}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) zoomBy(e.deltaY < 0 ? 1.12 : 0.9)
        }}
        onDoubleClick={() => (zoom > 1 ? resetView() : setZoom(2))}
        onPointerDown={(e) => {
          if (zoom <= 1 || !scrollRef.current) return
          panRef.current = {
            x: e.clientX,
            y: e.clientY,
            sl: scrollRef.current.scrollLeft,
            st: scrollRef.current.scrollTop,
          }
          setPanningClip(true)
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!panRef.current || !scrollRef.current) return
          scrollRef.current.scrollLeft = panRef.current.sl - (e.clientX - panRef.current.x)
          scrollRef.current.scrollTop = panRef.current.st - (e.clientY - panRef.current.y)
        }}
        onPointerUp={() => {
          panRef.current = null
          setPanningClip(false)
        }}
        onPointerCancel={() => {
          panRef.current = null
          setPanningClip(false)
        }}
      >
        {card.data.clip ? (
          <img
            src={`duju://${card.data.clip}?t=${card.data.clipTakenAt ?? ""}`}
            alt={card.title}
            draggable={false}
            className={cn(
              "mx-auto rounded-xl border border-border/60 shadow-xl shadow-foreground/10",
              zoom === 1 && "w-full max-w-5xl",
              capturing && "opacity-50",
            )}
            style={zoom > 1 ? { width: `${Math.round(BASE_W * zoom)}px`, maxWidth: "none" } : undefined}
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
            onClick={() => zoomBy(0.8)}
            title="Zoom out (-)"
            disabled={zoom <= 1}
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-background/90 hover:bg-background/15 disabled:opacity-40"
          >
            <ZoomOut className="size-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title="Reset zoom (0)"
            className="h-9 min-w-12 cursor-pointer rounded-xl px-1 text-center font-mono text-[11px] tabular-nums text-background/80 hover:bg-background/15"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.25)}
            title="Zoom in (+)"
            disabled={zoom >= 4}
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-background/90 hover:bg-background/15 disabled:opacity-40"
          >
            <ZoomIn className="size-4" />
          </button>
          <div className="mx-0.5 h-5 w-px bg-background/25" />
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
            {copied ? <Check className="size-4 text-primary" /> : <Link2 className="size-4" />}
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

  const bodyRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!card) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.activeElement?.tagName !== "INPUT") setFocused(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [card, setFocused])

  useEffect(() => {
    if (card && card.type === "prompt") bodyRef.current?.focus()
  }, [card])

  if (!card) return null
  if (card.type === "media") return <MediaViewer card={card} />
  if (card.type === "file") return <FileViewer card={card} />
  if (card.type === "url") {
    return isPlayableUrl(card.data.url) ? <VideoViewer card={card} /> : <ClipViewer card={card} />
  }
  if (card.type !== "note" && card.type !== "prompt") return null

  const isNote = card.type === "note"
  const body = isNote ? card.data.markdown : card.data.body
  const words = body.trim() ? body.trim().split(/\s+/).length : 0
  const Icon = TYPE_ICON[card.type]
  const spaceLabel = spaces.find((s) => s.id === card.spaceId)?.label
  const macChromeInset = isMacDesktopApp()

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-editor-bg">
      {/* Header */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 border-b border-editor-border-subtle px-4 py-3",
          macChromeInset && "pt-12",
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-editor-text-muted hover:text-editor-text hover:bg-editor-surface-low"
          onClick={() => setFocused(null)}
        >
          <ArrowLeft data-icon />
        </Button>
        <div className="flex size-6.5 items-center justify-center rounded-lg border border-editor-border bg-editor-surface">
          <Icon className="size-3.5 text-editor-text-muted" />
        </div>
        <span className="truncate text-sm font-medium text-editor-text">{card.title || (isNote ? "Untitled note" : "Untitled prompt")}</span>
        <span className="text-xs text-editor-text-faint">{spaceLabel}</span>
        {!isNote && (
          <Badge variant="outline" className="h-4 rounded border-editor-accent/30 bg-editor-accent/10 px-1.5 font-mono text-[9.5px] text-editor-accent">
            {card.data.model}
          </Badge>
        )}
        <div className="flex-1" />
        <Button
          variant="secondary"
          size="sm"
          className="border-editor-border bg-editor-surface-low text-editor-text hover:bg-editor-border"
          onClick={() => void navigator.clipboard?.writeText(body).catch(() => {})}
        >
          <Copy data-icon="inline-start" /> {isNote ? "Copy markdown" : "Copy"}
        </Button>
      </div>

      {/* Prose column */}
      <div className="flex flex-1 justify-center overflow-y-auto">
        <div className="flex w-full max-w-[700px] flex-col px-7 pt-9 pb-16">
          <Input
            value={card.title}
            onChange={(e) => renameCard(card.id, e.target.value)}
            placeholder={isNote ? "Untitled note" : "Untitled prompt"}
            className="mb-3.5 h-auto border-0 bg-transparent font-display text-[26px] font-bold text-editor-text shadow-none placeholder:text-editor-text-faint focus-visible:ring-0 focus-visible:border-transparent"
          />
          {isNote ? (
            <NoteEditor
              cardId={card.id}
              defaultValue={body}
              onMarkdown={(markdown) => patchData(card.id, { markdown })}
            />
          ) : (
            <Textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => patchData(card.id, { body: e.target.value })}
              placeholder="Prompt body — use {variables} for fill-ins"
              className="min-h-80 w-full flex-1 resize-none border-0 bg-transparent font-mono text-[13px] text-editor-accent-soft shadow-none placeholder:text-editor-text-faint focus-visible:ring-0 focus-visible:border-transparent leading-relaxed"
            />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center gap-2.5 border-t border-editor-border-subtle px-4 py-2 text-[11px] text-editor-text-faint">
        <span>
          {words} {words === 1 ? "word" : "words"}
        </span>
        <Separator orientation="vertical" className="h-3" />
        <span>Saved to vault</span>
        <div className="flex-1" />
        <span>Esc to close</span>
      </div>
    </div>
  )
}
