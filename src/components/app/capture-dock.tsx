import { Check, Clipboard, Pencil } from "lucide-react"
import { Dock, DockItem, DockSeparator } from "@/components/motion/dock"
import { cn } from "@/lib/utils"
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
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-2">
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

        <div
          className={cn(
            "flex items-center gap-1.5 rounded-xl border border-hairline bg-white/85 px-2.5 py-2",
            "text-[10.5px] whitespace-nowrap text-mist backdrop-blur-xl",
          )}
        >
          <Clipboard className="size-3" />
          <span>
            <kbd className="rounded border border-hairline bg-tint-file px-1 font-mono text-[10px]">
              ⌘V
            </kbd>{" "}
            anywhere
          </span>
        </div>
      </div>
    </div>
  )
}
