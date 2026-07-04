import { useMemo, useState } from "react"
import {
  BookOpen,
  Camera,
  ChevronsUpDown,
  Coffee,
  Dumbbell,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  Lightbulb,
  Music,
  Palette,
  Pencil,
  Plane,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"

const SPACE_ICONS: { icon: LucideIcon; label: string }[] = [
  { icon: Folder, label: "Folder" },
  { icon: Terminal, label: "Terminal" },
  { icon: Sparkles, label: "Sparkles" },
  { icon: BookOpen, label: "Book" },
  { icon: Palette, label: "Palette" },
  { icon: Music, label: "Music" },
  { icon: Camera, label: "Camera" },
  { icon: Globe, label: "Globe" },
  { icon: Heart, label: "Heart" },
  { icon: Star, label: "Star" },
  { icon: Zap, label: "Zap" },
  { icon: Coffee, label: "Coffee" },
  { icon: GraduationCap, label: "Study" },
  { icon: Gamepad2, label: "Games" },
  { icon: Plane, label: "Travel" },
  { icon: ShoppingBag, label: "Shopping" },
  { icon: Lightbulb, label: "Ideas" },
  { icon: Dumbbell, label: "Fitness" },
]

export function SpaceDock() {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)
  const addSpace = useBoard((s) => s.addSpace)
  const renameSpace = useBoard((s) => s.renameSpace)
  const deleteSpace = useBoard((s) => s.deleteSpace)

  const [manageOpen, setManageOpen] = useState(false)
  const [newSpaceOpen, setNewSpaceOpen] = useState(false)
  const [renameSpaceId, setRenameSpaceId] = useState<string | null>(null)
  const [renameSpaceLabel, setRenameSpaceLabel] = useState("")
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [newSpaceName, setNewSpaceName] = useState("")
  const [newSpaceIcon, setNewSpaceIcon] = useState<LucideIcon>(Folder)

  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const card of cards) map[card.spaceId] = (map[card.spaceId] ?? 0) + 1
    return map
  }, [cards])
  const activeSpace = spaces.find((space) => space.id === spaceId) ?? spaces[0]
  const ActiveIcon = activeSpace?.icon ?? Folder
  const activeCount = activeSpace ? counts[activeSpace.id] ?? 0 : 0

  const openNewSpace = () => {
    setNewSpaceName("")
    setNewSpaceIcon(Folder)
    setNewSpaceOpen(true)
  }

  return (
    <>
      <div className="flex max-w-[min(72vw,860px)] items-center gap-1 rounded-2xl border border-border bg-card/80 px-1.5 py-1 shadow-2xl backdrop-blur-xl">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="h-11 min-w-[220px] max-w-[min(56vw,320px)] justify-start rounded-xl px-3 text-left"
              />
            }
          >
            <ActiveIcon className="size-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{activeSpace?.label ?? "Space"}</div>
              <div className="text-[11px] text-muted-foreground">
                {activeCount} {activeCount === 1 ? "card" : "cards"}
              </div>
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-72">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Switch space</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={spaceId} onValueChange={setSpace}>
                {spaces.map((space) => {
                  const Icon = space.icon
                  const count = counts[space.id] ?? 0

                  return (
                    <DropdownMenuRadioItem key={space.id} value={space.id}>
                      <Icon className="size-4" />
                      <span className="min-w-0 flex-1 truncate">{space.label}</span>
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </DropdownMenuRadioItem>
                  )
                })}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={openNewSpace}>
              <Plus className="size-4" />
              New space
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setManageOpen(true)}>
              <Pencil className="size-4" />
              Manage spaces
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage spaces</DialogTitle>
            <DialogDescription>Switch, rename, or remove spaces from the dock area.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {spaces.map((space) => {
              const Icon = space.icon
              const active = space.id === spaceId
              const count = counts[space.id] ?? 0

              return (
                <div
                  key={space.id}
                  className={cn(
                    "flex items-center gap-2 rounded-2xl border px-2 py-2",
                    active ? "border-primary/30 bg-primary/5" : "border-border bg-muted/20",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSpace(space.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium">{space.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {count} {count === 1 ? "card" : "cards"}
                      </div>
                    </div>
                    {active ? (
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">
                        Current
                      </span>
                    ) : null}
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-xl"
                    onClick={() => {
                      setManageOpen(false)
                      setRenameSpaceId(space.id)
                      setRenameSpaceLabel(space.label)
                    }}
                    aria-label={`Rename ${space.label}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-xl text-destructive hover:text-destructive"
                    disabled={spaces.length <= 1}
                    onClick={() => {
                      setManageOpen(false)
                      setDeleteConfirmId(space.id)
                    }}
                    aria-label={`Delete ${space.label}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setManageOpen(false)
                openNewSpace()
              }}
            >
              <Plus className="size-4" />
              New space
            </Button>
            <Button onClick={() => setManageOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={newSpaceOpen} onOpenChange={setNewSpaceOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New space</DialogTitle>
            <DialogDescription>
              Spaces help you organize cards into separate boards.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newSpaceName}
            onChange={(e) => setNewSpaceName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newSpaceName.trim()) {
                setNewSpaceOpen(false)
                addSpace(newSpaceName.trim(), newSpaceIcon)
              }
            }}
            placeholder="Space name"
            autoFocus
          />
          <div className="grid grid-cols-6 gap-1">
            {SPACE_ICONS.map(({ icon: Icon, label }) => (
              <button
                key={label}
                type="button"
                title={label}
                onClick={() => setNewSpaceIcon(Icon)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-xl transition-colors",
                  newSpaceIcon === Icon
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewSpaceOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newSpaceName.trim()}
              onClick={() => {
                setNewSpaceOpen(false)
                addSpace(newSpaceName.trim(), newSpaceIcon)
              }}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!renameSpaceId} onOpenChange={(open) => !open && setRenameSpaceId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename space</DialogTitle>
          </DialogHeader>
          <Input
            value={renameSpaceLabel}
            onChange={(e) => setRenameSpaceLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && renameSpaceLabel.trim() && renameSpaceId) {
                renameSpace(renameSpaceId, renameSpaceLabel.trim())
                setRenameSpaceId(null)
              }
            }}
            placeholder="Space name"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameSpaceId(null)}>
              Cancel
            </Button>
            <Button
              disabled={!renameSpaceLabel.trim()}
              onClick={() => {
                if (renameSpaceId) renameSpace(renameSpaceId, renameSpaceLabel.trim())
                setRenameSpaceId(null)
              }}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete space</DialogTitle>
            <DialogDescription>
              This will permanently delete the space and all {counts[deleteConfirmId ?? ""] ?? 0} cards in it. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteConfirmId) deleteSpace(deleteConfirmId)
                setDeleteConfirmId(null)
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
