"use client"

import { Check, Pencil } from "lucide-react"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { TYPE_ICON, TYPE_LABEL } from "@/components/board/card-view"
import { ExpandableTabs, type ExpandableTabsItem } from "@/components/motion/expandable-tabs"

// "file" stays a valid card type (drag/paste imports still create file cards);
// it just has no dock button — docs arrive by dropping them, not by clicking.
const CAPTURE_TYPES: CardType[] = ["url", "note", "prompt", "media"]

export function CaptureDock() {
  const arrange = useBoard((s) => s.arrange)
  const toggleArrange = useBoard((s) => s.toggleArrange)
  const addCardTo = useBoard((s) => s.addCardTo)
  const spaceId = useBoard((s) => s.spaceId)
  const setFocused = useBoard((s) => s.setFocused)

  const items: ExpandableTabsItem[] = [
    ...CAPTURE_TYPES.map((t) => {
      const Icon = TYPE_ICON[t]
      return {
        id: t,
        label: `New ${TYPE_LABEL[t].toLowerCase()}`,
        icon: <Icon className="size-4" />,
        content: null,
      }
    }),
    {
      id: "arrange",
      label: arrange ? "Done" : "Arrange",
      icon: arrange ? <Check className="size-4 text-primary" /> : <Pencil className="size-4" />,
      content: null,
    },
  ]

  const handleChange = (id: string | null) => {
    if (!id) return
    if (id === "arrange") {
      toggleArrange()
      return
    }
    const type = id as CardType
    const card = addCardTo(spaceId, type, { value: "" })
    if (card.type === "note" || card.type === "prompt") {
      setFocused(card.id)
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
      <div className="pointer-events-auto">
        <ExpandableTabs
          items={items}
          value={arrange ? "arrange" : null}
          onValueChange={handleChange}
        />
      </div>
    </div>
  )
}
