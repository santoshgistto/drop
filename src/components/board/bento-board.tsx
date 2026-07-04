import { LayoutGrid } from "lucide-react"
import { useMemo } from "react"
import {
  GridLayout,
  useContainerWidth,
  verticalCompactor,
  type Layout,
  type LayoutItem,
} from "react-grid-layout"
import { GRID_COLS, GRID_MARGIN, GRID_ROW_HEIGHT } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { CardView } from "./card-view"
import { DraftCard } from "./draft-card"

const DRAFT_ID = "__draft__"

/**
 * The only component that talks to react-grid-layout.
 * Everything else sees cards + callbacks — swap the engine here if we ever need to.
 */
export function BentoBoard() {
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const query = useBoard((s) => s.query)
  const arrange = useBoard((s) => s.arrange)
  const draftType = useBoard((s) => s.draftType)
  const applyLayout = useBoard((s) => s.applyLayout)

  const { width, containerRef, mounted } = useContainerWidth()

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cards.filter((c) => {
      if (c.spaceId !== spaceId) return false
      if (!q) return true
      const haystack = [
        c.title,
        c.type === "url" ? `${c.data.url} ${c.data.note ?? ""}` : "",
        c.type === "note" ? c.data.markdown : "",
        c.type === "prompt" ? c.data.body : "",
        c.type === "folder" ? c.data.folderPath : "",
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [cards, spaceId, query])

  const layout = useMemo<Layout>(() => {
    const items: LayoutItem[] = visible.map((c) => ({
      i: c.id,
      x: c.grid.x,
      y: c.grid.y,
      w: c.grid.w,
      h: c.grid.h,
      minW: 2,
      minH: 1,
    }))
    if (draftType) {
      items.unshift({
        i: DRAFT_ID,
        x: 0,
        y: 0,
        w: 2,
        h: draftType === "prompt" ? 2 : draftType === "note" ? 1 : 1,
        minW: 2,
        minH: 1,
        isDraggable: false,
        isResizable: false,
      })
    }
    return items
  }, [visible, draftType])

  if (visible.length === 0 && !draftType) {
    return (
      <div className="mx-5 flex flex-col items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-hairline bg-white/50 px-5 py-14">
        <LayoutGrid className="size-5 text-mist" />
        <div className="font-display text-[15px] font-semibold text-ink">Nothing here yet</div>
        <div className="text-xs text-mist">Pick a card type from the dock below, or just paste.</div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="px-5">
      {mounted && (
        <GridLayout
          width={width}
          layout={layout}
          gridConfig={{
            cols: GRID_COLS,
            rowHeight: GRID_ROW_HEIGHT,
            margin: GRID_MARGIN,
            containerPadding: [0, 0],
          }}
          dragConfig={{ enabled: arrange, cancel: "input, textarea, button, .no-drag" }}
          resizeConfig={{ enabled: arrange }}
          compactor={verticalCompactor}
          onLayoutChange={(next) => applyLayout(next.filter((l) => l.i !== DRAFT_ID))}
        >
          {draftType && (
            <div key={DRAFT_ID}>
              <DraftCard type={draftType} />
            </div>
          )}
          {visible.map((card) => (
            <div key={card.id}>
              <CardView card={card} />
            </div>
          ))}
        </GridLayout>
      )}
    </div>
  )
}
