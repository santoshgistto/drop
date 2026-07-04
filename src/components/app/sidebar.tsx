import { HardDrive, Plus } from "lucide-react"
import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card as CardUI, CardContent } from "@/components/ui/card"

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2 pb-4">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <rect x="1" y="1" width="12" height="8" rx="2.5" className="fill-foreground" />
        <rect x="15" y="1" width="6" height="12" rx="2.5" className="fill-primary" />
        <rect x="1" y="11" width="8" height="10" rx="2.5" className="fill-primary opacity-35" />
        <rect x="11" y="15" width="10" height="6" rx="2.5" className="fill-foreground" />
      </svg>
      <div>
        <div className="font-display text-[15px] leading-none font-bold text-foreground">duju</div>
        <div className="text-[10px] tracking-wider text-muted-foreground">.directory</div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)
  const vaultPath = useBoard((s) => s.vaultPath)

  const counts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of cards) m[c.spaceId] = (m[c.spaceId] ?? 0) + 1
    return m
  }, [cards])

  return (
    <aside className="flex w-56 shrink-0 flex-col gap-1 border-r border-border bg-sidebar px-3 py-4">
      <Logo />

      <div className="px-2 pb-1 text-[10.5px] font-semibold tracking-widest text-muted-foreground">SPACES</div>
      {spaces.map((s) => {
        const Icon = s.icon
        const active = s.id === spaceId
        return (
          <Button
            key={s.id}
            variant={active ? "default" : "ghost"}
            size="sm"
            onClick={() => setSpace(s.id)}
            className={cn(
              "justify-start gap-2 text-[13px] font-medium",
              active && "bg-foreground text-background hover:bg-foreground/90",
            )}
          >
            <Icon className="size-[15px]" />
            <span className="flex-1 text-left">{s.label}</span>
            <Badge
              variant="ghost"
              className={cn(
                "h-auto min-w-0 px-0 text-[11px]",
                active ? "text-background/60" : "text-muted-foreground",
              )}
            >
              {counts[s.id] ?? 0}
            </Badge>
          </Button>
        )
      })}
      <Button
        variant="ghost"
        size="sm"
        className="justify-start gap-2 text-xs text-muted-foreground"
      >
        <Plus className="size-3.5" /> New space
      </Button>

      <div className="flex-1" />
      <CardUI size="sm" className="m-1 border-dashed">
        <CardContent className="flex items-center gap-2 px-3 py-2.5">
          <HardDrive className="size-[15px] text-muted-foreground" />
          <div>
            <div className="text-[11.5px] font-semibold text-foreground">Local vault</div>
            <div className="truncate text-[10.5px] text-muted-foreground" title={vaultPath ?? undefined}>
            {cards.length} items{vaultPath ? ` · ${vaultPath.split("/").slice(-2).join("/")}` : " · on this Mac"}
          </div>
          </div>
        </CardContent>
      </CardUI>
    </aside>
  )
}
