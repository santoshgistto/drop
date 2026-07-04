import { HardDrive, Plus } from "lucide-react"
import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2 pb-4">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <rect x="1" y="1" width="12" height="8" rx="2.5" className="fill-ink" />
        <rect x="15" y="1" width="6" height="12" rx="2.5" className="fill-cobalt" />
        <rect x="1" y="11" width="8" height="10" rx="2.5" className="fill-cobalt opacity-35" />
        <rect x="11" y="15" width="10" height="6" rx="2.5" className="fill-ink" />
      </svg>
      <div>
        <div className="font-display text-[15px] leading-none font-bold text-ink">duju</div>
        <div className="text-[10px] tracking-wider text-mist">.directory</div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)

  const counts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of cards) m[c.spaceId] = (m[c.spaceId] ?? 0) + 1
    return m
  }, [cards])

  return (
    <aside className="flex w-56 shrink-0 flex-col gap-1 border-r border-hairline bg-white/55 px-3 py-4">
      <Logo />

      <div className="px-2 pb-1 text-[10.5px] font-semibold tracking-widest text-mist">SPACES</div>
      {spaces.map((s) => {
        const Icon = s.icon
        const active = s.id === spaceId
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => setSpace(s.id)}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-medium",
              active ? "bg-ink text-white" : "text-ink hover:bg-white",
            )}
          >
            <Icon className={cn("size-[15px]", active ? "text-white" : "text-mist")} />
            <span className="flex-1">{s.label}</span>
            <span className={cn("text-[11px]", active ? "text-white/60" : "text-mist")}>
              {counts[s.id] ?? 0}
            </span>
          </button>
        )
      })}
      <button
        type="button"
        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-mist hover:bg-white"
      >
        <Plus className="size-3.5" /> New space
      </button>

      <div className="flex-1" />
      <div className="m-1 flex items-center gap-2 rounded-xl border border-dashed border-hairline bg-white px-3 py-2.5">
        <HardDrive className="size-[15px] text-mist" />
        <div>
          <div className="text-[11.5px] font-semibold text-ink">Local vault</div>
          <div className="text-[10.5px] text-mist">{cards.length} items · on this Mac</div>
        </div>
      </div>
    </aside>
  )
}
