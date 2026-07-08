import { startTransition, useState } from "react"
import { Grip, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { ReusableGrid, type ReusableGridItem } from "./reusable-grid"

type DemoCardData = {
  title: string
  body: string
  tone: string
}

const DEMO_COLUMNS = 12
const DEMO_CARD_W = 4
const DEMO_CARD_H = 3
const DEMO_TONES = [
  "bg-sky-100 text-sky-950 ring-sky-200",
  "bg-amber-100 text-amber-950 ring-amber-200",
  "bg-emerald-100 text-emerald-950 ring-emerald-200",
  "bg-rose-100 text-rose-950 ring-rose-200",
] as const

const INITIAL_ITEMS: ReusableGridItem<DemoCardData>[] = [
  {
    id: "overview",
    x: 0,
    y: 0,
    w: 4,
    h: 3,
    minW: 3,
    minH: 2,
    data: {
      title: "Overview",
      body: "Drop any content into the render function: notes, metrics, kanban cards, or media.",
      tone: DEMO_TONES[0],
    },
  },
  {
    id: "pipeline",
    x: 4,
    y: 0,
    w: 4,
    h: 4,
    minW: 3,
    minH: 2,
    data: {
      title: "Pipeline",
      body: "This card starts taller so you can verify drag and resize persistence in the controlled API.",
      tone: DEMO_TONES[1],
    },
  },
  {
    id: "customer-story",
    x: 8,
    y: 0,
    w: 4,
    h: 3,
    minW: 3,
    minH: 2,
    data: {
      title: "Customer Story",
      body: "Use the Arrange switch to lock or unlock movement without changing the item data shape.",
      tone: DEMO_TONES[2],
    },
  },
]

let demoCardCounter = 0

function findNextPosition<T>(
  items: ReusableGridItem<T>[],
  columns: number,
  w: number,
  h: number,
): { x: number; y: number } {
  if (items.length === 0) return { x: 0, y: 0 }

  const maxY = items.reduce((largest, item) => Math.max(largest, item.y + item.h), 0)
  const collides = (x: number, y: number) =>
    items.some(
      (item) =>
        item.x < x + w &&
        item.x + item.w > x &&
        item.y < y + h &&
        item.y + item.h > y,
    )

  for (let y = 0; y <= maxY; y++) {
    for (let x = 0; x <= columns - w; x++) {
      if (!collides(x, y)) return { x, y }
    }
  }

  return { x: 0, y: maxY }
}

function buildDemoItem(
  index: number,
  position: { x: number; y: number },
): ReusableGridItem<DemoCardData> {
  return {
    id: `demo-card-${Date.now().toString(36)}-${demoCardCounter++}`,
    x: position.x,
    y: position.y,
    w: DEMO_CARD_W,
    h: DEMO_CARD_H,
    minW: 3,
    minH: 2,
    data: {
      title: `Card ${index + 1}`,
      body: "This new card was added through the controlled demo state, so the grid stays portable.",
      tone: DEMO_TONES[index % DEMO_TONES.length],
    },
  }
}

export function ReusableGridDemo() {
  const [items, setItems] = useState(() => INITIAL_ITEMS)
  const [editable, setEditable] = useState(true)

  const addCard = () => {
    startTransition(() => {
      setItems((current) => {
        const position = findNextPosition(current, DEMO_COLUMNS, DEMO_CARD_W, DEMO_CARD_H)
        return [...current, buildDemoItem(current.length, position)]
      })
    })
  }

  const removeCard = (id: string) => {
    startTransition(() => {
      setItems((current) => current.filter((item) => item.id !== id))
    })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-background/80 px-4 py-3 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">Reusable GridStack Demo</h2>
          <p className="text-sm text-muted-foreground">
            Controlled items, custom card rendering, and add/remove behavior you can lift into another web app.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Arrange</span>
            <Switch checked={editable} onCheckedChange={setEditable} />
          </label>
          <Button onClick={addCard}>
            <Plus />
            Add card
          </Button>
        </div>
      </div>

      <ReusableGrid
        items={items}
        onItemsChange={(nextItems) => {
          startTransition(() => {
            setItems(nextItems)
          })
        }}
        renderItem={(item) => (
          <Card className={`h-full border-0 shadow-md ring-1 ${item.data.tone}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Grip className="size-4 opacity-60" />
                {item.data.title}
              </CardTitle>
              <CardDescription className="text-current/70">
                Drag to move, resize from the edges, and replace this shell with your own content.
              </CardDescription>
              <CardAction>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${item.data.title}`}
                  className="text-current/70 hover:bg-black/5 hover:text-current"
                  onClick={() => removeCard(item.id)}
                >
                  <Trash2 />
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="flex h-full flex-col justify-between pb-5">
              <p className="text-sm leading-6 text-current/85">{item.data.body}</p>
              <p className="pt-4 text-xs font-medium uppercase tracking-[0.18em] text-current/60">
                id: {item.id}
              </p>
            </CardContent>
          </Card>
        )}
        columns={DEMO_COLUMNS}
        editable={editable}
        emptyState={
          <div className="flex min-h-[16rem] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
            <p className="text-base font-medium text-foreground">No demo cards left</p>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Use the add button to create a new item and watch the grid place it in the next available slot.
            </p>
          </div>
        }
      />
    </section>
  )
}
