import { useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { GridStack } from "gridstack"
import type { GridStackNode } from "gridstack/dist/types"
import "gridstack/dist/gridstack.min.css"
import { cn } from "@/lib/utils"
import "./reusable-grid.css"

export type ReusableGridItem<T = unknown> = {
  id: string
  x: number
  y: number
  w: number
  h: number
  minW?: number
  minH?: number
  maxW?: number
  maxH?: number
  noMove?: boolean
  noResize?: boolean
  data: T
}

export type ReusableGridProps<T = unknown> = {
  items: ReusableGridItem<T>[]
  onItemsChange: (items: ReusableGridItem<T>[]) => void
  renderItem: (item: ReusableGridItem<T>) => ReactNode
  columns?: number
  gap?: number
  editable?: boolean
  cellHeight?: number | "square"
  className?: string
  emptyState?: ReactNode
}

const DEFAULT_EMPTY_STATE = (
  <div className="flex min-h-[12rem] items-center justify-center rounded-3xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center text-sm text-muted-foreground">
    No cards yet. Add an item to start building your layout.
  </div>
)

function mergeLayout<T>(
  items: ReusableGridItem<T>[],
  nodes: GridStackNode[],
): ReusableGridItem<T>[] {
  const nodeById = new Map(
    nodes
      .filter((node): node is GridStackNode & { id: string } => typeof node.id === "string")
      .map((node) => [node.id, node]),
  )

  return items.map((item) => {
    const node = nodeById.get(item.id)
    if (!node) return item
    return {
      ...item,
      x: node.x ?? item.x,
      y: node.y ?? item.y,
      w: node.w ?? item.w,
      h: node.h ?? item.h,
    }
  })
}

export function ReusableGrid<T = unknown>({
  items,
  onItemsChange,
  renderItem,
  columns = 12,
  gap = 16,
  editable = true,
  cellHeight = "square",
  className,
  emptyState,
}: ReusableGridProps<T>) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const gridElRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<GridStack | null>(null)
  const itemsRef = useRef(items)
  const onItemsChangeRef = useRef(onItemsChange)
  const [squareCellHeight, setSquareCellHeight] = useState<number | null>(null)
  const resolvedCellHeight =
    typeof cellHeight === "number" ? cellHeight : squareCellHeight

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    onItemsChangeRef.current = onItemsChange
  }, [onItemsChange])

  useEffect(() => {
    if (typeof cellHeight === "number") return

    const wrapper = wrapperRef.current
    if (!wrapper) return

    const measure = () => {
      const width = wrapper.clientWidth
      if (!width) return
      const next = Math.max(1, (width - Math.max(0, columns - 1) * gap) / columns)
      setSquareCellHeight(next)
    }

    const frame = requestAnimationFrame(measure)
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(wrapper)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
    }
  }, [cellHeight, columns, gap])

  useEffect(() => {
    const container = gridElRef.current
    if (!container || resolvedCellHeight === null) return

    if (gridRef.current) {
      gridRef.current.offAll()
      gridRef.current.destroy(false)
      gridRef.current = null
    }

    if (items.length === 0) return

    const grid = GridStack.init(
      {
        column: columns,
        cellHeight: resolvedCellHeight,
        margin: gap / 2,
        float: false,
        animate: true,
        disableDrag: !editable,
        disableResize: !editable,
        resizable: { handles: "e,s,w,se" },
        minRow: 1,
        auto: false,
      },
      container,
    )

    gridRef.current = grid
    grid.on("dragstop resizestop", () => {
      const nodes = grid.save(false) as GridStackNode[]
      onItemsChangeRef.current(mergeLayout(itemsRef.current, nodes))
    })

    const itemById = new Map(items.map((item) => [item.id, item]))
    const itemEls = Array.from(container.querySelectorAll<HTMLDivElement>(".grid-stack-item"))

    for (const itemEl of itemEls) {
      const itemId = itemEl.dataset.gridId
      const item = itemId ? itemById.get(itemId) : undefined
      if (!item) continue

      grid.makeWidget(itemEl, {
        id: item.id,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
        minW: item.minW,
        minH: item.minH,
        maxW: item.maxW,
        maxH: item.maxH,
        noMove: item.noMove,
        noResize: item.noResize,
      })
    }

    return () => {
      grid.offAll()
      grid.destroy(false)
      gridRef.current = null
    }
  }, [items, columns, gap, editable, resolvedCellHeight])

  const hasItems = items.length > 0

  return (
    <div ref={wrapperRef} className={cn("reusable-grid", className)}>
      {hasItems ? null : emptyState ?? DEFAULT_EMPTY_STATE}
      <div
        ref={gridElRef}
        className="grid-stack"
        style={{ display: hasItems ? undefined : "none" }}
      >
        {items.map((item) => (
          <div key={item.id} className="grid-stack-item" data-grid-id={item.id}>
            <div className="grid-stack-item-content reusable-grid__content">
              {renderItem(item)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
