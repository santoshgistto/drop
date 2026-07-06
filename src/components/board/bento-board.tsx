import { FileDown, LayoutGrid } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { GridStack, type GridStackNode } from "gridstack"
import "gridstack/dist/gridstack.min.css"
import { GRID_COLS, GRID_MARGIN, GRID_ROW_HEIGHT } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { cn } from "@/lib/utils"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
import { CardView } from "./card-view"
import { DraftCard } from "./draft-card"

const DRAFT_ID = "__draft__"

export function BentoBoard() {
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const query = useBoard((s) => s.query)
  const arrange = useBoard((s) => s.arrange)
  const draftType = useBoard((s) => s.draftType)
  const pulseId = useBoard((s) => s.pulseId)
  const applyLayout = useBoard((s) => s.applyLayout)
  const importFiles = useBoard((s) => s.importFiles)
  const importDraggedContent = useBoard((s) => s.importDraggedContent)
  const setCellWidth = useBoard((s) => s.setCellWidth)
  const spaceLabel = useBoard((s) => s.spaces.find((sp) => sp.id === s.spaceId)?.label)
  const [dropping, setDropping] = useState(false)
  const dragDepth = useRef(0)
  const space = useBoard((s) => s.spaces.find((sp) => sp.id === s.spaceId))
  const spaceGap = space?.gap ?? GRID_MARGIN[0]
  const cardRadius = space?.cardRadius ?? 12

  const elRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<GridStack | null>(null)
  const lockRef = useRef(false)
  const [portalMap, setPortalMap] = useState(new Map<string, HTMLDivElement>())

  useEffect(() => {
    const el = elRef.current?.parentElement
    if (!el) return
    const measure = () => setCellWidth(el.clientWidth / GRID_COLS)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [setCellWidth])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cards.filter((c) => {
      if (c.spaceId !== spaceId) return false
      if (!q) return true
      return [
        c.title,
        c.type === "url" ? `${c.data.url} ${c.data.note ?? ""}` : "",
        c.type === "note" ? c.data.markdown : "",
        c.type === "prompt" ? c.data.body : "",
        c.type === "folder" ? c.data.folderPath : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [cards, spaceId, query])

  const syncToStore = useCallback(() => {
    if (lockRef.current) return
    const g = gridRef.current
    if (!g) return
    const nodes = g.save(false) as GridStackNode[]
    applyLayout(
      nodes
        .filter((n) => n.id && n.id !== DRAFT_ID)
        .map((n) => ({ i: n.id!, x: n.x ?? 0, y: n.y ?? 0, w: n.w ?? 2, h: n.h ?? 1 })),
    )
  }, [applyLayout])

  // Single effect: init grid + sync items whenever visible/draftType/spaceId/gap changes
  useEffect(() => {
    const container = elRef.current
    if (!container) return

    if (gridRef.current) {
      gridRef.current.offAll()
      gridRef.current.destroy(false)
      gridRef.current = null
    }
    container.innerHTML = ""

    const g = GridStack.init(
      {
        column: GRID_COLS,
        cellHeight: GRID_ROW_HEIGHT,
        margin: spaceGap / 2,
        float: false,
        animate: true,
        disableDrag: !arrange,
        disableResize: !arrange,
        minRow: 1,
        auto: false,
      },
      container,
    )
    gridRef.current = g
    g.on("dragstop resizestop", syncToStore)

    const newPortals = new Map<string, HTMLDivElement>()

    const allItems: { id: string; x: number; y: number; w: number; h: number; noInteract?: boolean }[] = []
    if (draftType) {
      allItems.push({ id: DRAFT_ID, x: 0, y: 0, w: 2, h: draftType === "prompt" ? 2 : 1, noInteract: true })
    }
    for (const c of visible) {
      allItems.push({ id: c.id, ...c.grid })
    }

    for (const item of allItems) {
      const portalRoot = document.createElement("div")
      portalRoot.style.cssText = "width:100%;height:100%"

      const itemEl = document.createElement("div")
      itemEl.className = "grid-stack-item"
      const contentEl = document.createElement("div")
      contentEl.className = "grid-stack-item-content"
      contentEl.style.overflow = "visible"
      contentEl.appendChild(portalRoot)
      itemEl.appendChild(contentEl)

      container.appendChild(itemEl)
      g.makeWidget(itemEl, {
        id: item.id,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
        minW: 2,
        minH: 1,
        noMove: item.noInteract,
        noResize: item.noInteract,
      })

      newPortals.set(item.id, portalRoot)
    }

    setPortalMap(newPortals)

    return () => {
      g.offAll()
      g.destroy(false)
      gridRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, draftType, spaceId, spaceGap])

  useEffect(() => {
    const g = gridRef.current
    if (!g) return
    g.enableMove(arrange)
    g.enableResize(arrange)
  }, [arrange])

  const portals: React.ReactNode[] = []
  if (draftType) {
    const root = portalMap.get(DRAFT_ID)
    if (root) portals.push(createPortal(<DraftCard type={draftType} />, root, DRAFT_ID))
  }
  for (const card of visible) {
    const root = portalMap.get(card.id)
    if (root)
      portals.push(
        createPortal(
          <div className={cn("h-full w-full", pulseId === card.id && "duju-pulse rounded-[var(--card-radius,0.75rem)]")}>
            <CardView card={card} />
          </div>,
          root,
          card.id,
        ),
      )
  }

  const hasContent = visible.length > 0 || !!draftType

  /* Anything droppable becomes a card in this space: Finder files, images or
     links dragged from a browser, or a dragged text selection. */
  const isFileDrag = (e: React.DragEvent) => {
    const types = Array.from(e.dataTransfer.types)
    return types.includes("Files") || types.includes("text/uri-list") || types.includes("text/plain")
  }
  const onDragEnter = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return
    e.preventDefault()
    dragDepth.current++
    setDropping(true)
  }
  const onDragOver = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = "copy"
  }
  const onDragLeave = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDropping(false)
  }
  const onDrop = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return
    e.preventDefault()
    dragDepth.current = 0
    setDropping(false)
    const files = Array.from(e.dataTransfer.files)
    const pathFor = window.electronAPI?.pathForFile
    if (files.length > 0 && pathFor) {
      const paths = files
        .map((f) => {
          try {
            return pathFor(f)
          } catch {
            return ""
          }
        })
        .filter(Boolean)
      void importFiles(paths)
      return
    }
    // Non-file drags: browser images/links (uri-list) or a text selection.
    const uriList = e.dataTransfer.getData("text/uri-list")
    const urls = uriList
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && /^https?:\/\//i.test(l))
    const text = e.dataTransfer.getData("text/plain")
    if (files.length > 0 && !pathFor) return void importFiles([]) // desktop-app toast on web
    void importDraggedContent({ urls, text })
  }

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative min-h-[60svh] px-5"
      style={{ "--card-radius": `${cardRadius}px` } as React.CSSProperties}
    >
      {dropping && (
        <div className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary bg-primary/5 backdrop-blur-[1px]">
          <FileDown className="size-5 text-primary" />
          <p className="text-[13px] font-medium text-primary">Drop to add to {spaceLabel}</p>
          <p className="text-[11px] text-primary/70">
            Files and web images are copied into your vault · folders and links are referenced
          </p>
        </div>
      )}
      {!hasContent && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayoutGrid />
            </EmptyMedia>
            <EmptyTitle>Nothing here yet</EmptyTitle>
            <EmptyDescription>
              Add from the dock below, or paste anything.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <div ref={elRef} className="grid-stack" style={{ display: hasContent ? undefined : "none" }} />
      {portals}
    </div>
  )
}
