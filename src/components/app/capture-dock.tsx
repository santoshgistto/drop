import { Check, Pencil } from "lucide-react"
import { Dock, DockItem, DockSeparator } from "@/components/motion/dock"
import { SpaceDock } from "@/components/app/space-dock"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { TYPE_ICON, TYPE_LABEL } from "@/components/board/card-view"

const CAPTURE_TYPES: CardType[] = ["url", "note", "prompt", "file", "media", "folder"]

export function CaptureDock() {
  const draftType = useBoard((s) => s.draftType)
  const startDraft = useBoard((s) => s.startDraft)
  const cancelDraft = useBoard((s) => s.cancelDraft)
  const arrange = useBoard((s) => s.arrange)
  const toggleArrange = useBoard((s) => s.toggleArrange)

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
        <Dock>
          {CAPTURE_TYPES.map((t) => {
            const Icon = TYPE_ICON[t]
            return (
              <DockItem
                key={t}
                aria-label={`New ${TYPE_LABEL[t].toLowerCase()}`}
                active={draftType === t}
                onClick={() => (draftType === t ? cancelDraft() : startDraft(t))}
              >
                <Icon className="size-5" />
              </DockItem>
            )
          })}
          <DockSeparator />
          <DockItem
            aria-label={arrange ? "Done arranging" : "Arrange cards"}
            active={arrange}
            onClick={toggleArrange}
          >
            {arrange ? <Check className="size-5 text-cobalt" /> : <Pencil className="size-5" />}
          </DockItem>
        </Dock>
        <SpaceDock />
      </div>
    </div>
  )
}
