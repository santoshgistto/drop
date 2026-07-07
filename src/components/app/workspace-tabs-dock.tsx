import { useMemo, useState } from "react"
import {
  BookOpen,
  Camera,
  ChevronRight,
  Coffee,
  Dumbbell,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  HardDrive,
  Heart,
  Lightbulb,
  Music,
  Palette,
  Pencil,
  Plane,
  Plus,
  Settings2,
  ShoppingBag,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  type LucideIcon,
} from "lucide-react"
import type { CardType } from "@/lib/board/types"
import { BG_PRESETS } from "@/lib/board/types"
import { TYPE_ICON, TYPE_LABEL } from "@/components/board/card-view"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ExpandableTabs, type ExpandableTabsItem } from "@/components/motion/expandable-tabs"
import { RangeSlider } from "@/components/motion/range-slider"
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
  { icon: Coffee, label: "Coffee" },
  { icon: GraduationCap, label: "Study" },
  { icon: Gamepad2, label: "Games" },
  { icon: Plane, label: "Travel" },
  { icon: ShoppingBag, label: "Shopping" },
  { icon: Lightbulb, label: "Ideas" },
  { icon: Dumbbell, label: "Fitness" },
]

function PanelRow({
  icon: Icon,
  label,
  detail,
  active = false,
  onClick,
}: {
  icon: LucideIcon
  label: string
  detail?: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
        active ? "bg-primary/8 text-foreground" : "hover:bg-muted text-foreground",
      )}
    >
      <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-background">
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{label}</div>
        {detail ? <div className="truncate text-xs text-muted-foreground">{detail}</div> : null}
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}

const CAPTURE_TYPES: CardType[] = ["url", "note", "prompt", "media", "title"]
const CAPTURE_DETAILS: Record<CardType, string> = {
  url: "Save a link from the web",
  note: "Jot down a quick thought",
  prompt: "Store a reusable AI prompt",
  media: "Import images, audio, or video",
  title: "Add a section label",
  file: "Import a document or file",
}

export function WorkspaceTabsDock() {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)
  const addSpace = useBoard((s) => s.addSpace)
  const renameSpace = useBoard((s) => s.renameSpace)
  const deleteSpace = useBoard((s) => s.deleteSpace)
  const vaultPath = useBoard((s) => s.vaultPath)
  const vaultName = useBoard((s) => s.vaultName)
  const renameVault = useBoard((s) => s.renameVault)
  const addCardTo = useBoard((s) => s.addCardTo)
  const setFocused = useBoard((s) => s.setFocused)
  const importFiles = useBoard((s) => s.importFiles)
  const setSpaceBg = useBoard((s) => s.setSpaceBg)
  const setSpaceGap = useBoard((s) => s.setSpaceGap)
  const setSpaceCardRadius = useBoard((s) => s.setSpaceCardRadius)

  const [activeTab, setActiveTab] = useState<string | null>(null)
  const [manageOpen, setManageOpen] = useState(false)
  const [newSpaceOpen, setNewSpaceOpen] = useState(false)
  const [renameSpaceId, setRenameSpaceId] = useState<string | null>(null)
  const [renameSpaceLabel, setRenameSpaceLabel] = useState("")
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [newSpaceName, setNewSpaceName] = useState("")
  const [newSpaceIcon, setNewSpaceIcon] = useState<LucideIcon>(Folder)
  const [renameVaultOpen, setRenameVaultOpen] = useState(false)
  const [draftVaultName, setDraftVaultName] = useState("")
  const [urlDialogOpen, setUrlDialogOpen] = useState(false)
  const [draftUrl, setDraftUrl] = useState("")

  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const card of cards) map[card.spaceId] = (map[card.spaceId] ?? 0) + 1
    return map
  }, [cards])

  const activeSpace = spaces.find((space) => space.id === spaceId) ?? spaces[0]

  const openNewSpace = () => {
    setActiveTab(null)
    setNewSpaceName("")
    setNewSpaceIcon(Folder)
    setNewSpaceOpen(true)
  }

  const openRenameVault = () => {
    setActiveTab(null)
    setDraftVaultName(vaultName)
    setRenameVaultOpen(true)
  }

  const ActiveIcon = activeSpace?.icon ?? Folder
  const currentBg = activeSpace?.bgColor ?? ""
  const currentGap = activeSpace?.gap ?? 14
  const currentRadius = activeSpace?.cardRadius ?? 12

  const items: ExpandableTabsItem[] = [
    {
      id: "capture",
      label: "Add",
      icon: <Plus className="size-4" />,
      content: (
        <div className="flex w-[18rem] flex-col gap-2 p-1">
          <div className="rounded-2xl border border-border/70 bg-background/75 px-2.5 py-2.5 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">Create</span>
              <Badge variant="secondary" className="rounded-full px-2 py-0 text-[10px] font-medium">
                5 types
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CAPTURE_TYPES.map((t) => {
                const Icon = TYPE_ICON[t]
                const wide = t === "title"

                return (
                  <button
                    key={t}
                    type="button"
                    onClick={async () => {
                      setActiveTab(null)
                      switch (t) {
                        case "url":
                          setDraftUrl("")
                          setUrlDialogOpen(true)
                          break
                        case "note": {
                          const card = addCardTo(spaceId, "note", { value: "" })
                          setFocused(card.id)
                          break
                        }
                        case "prompt": {
                          const card = addCardTo(spaceId, "prompt", { value: "", title: "" })
                          setFocused(card.id)
                          break
                        }
                        case "media": {
                          const api = window.electronAPI
                          if (!api?.dialogs) break
                          const paths = await api.dialogs.selectImportPaths(t)
                          if (paths.length) await importFiles(paths)
                          break
                        }
                        case "title":
                          addCardTo(spaceId, "title", { value: "Section" })
                          break
                      }
                    }}
                    className={cn(
                      "group rounded-2xl border border-border/60 bg-muted/20 px-3 py-3 text-left transition hover:border-border hover:bg-muted/35",
                      wide
                        ? "col-span-2 flex items-center gap-3"
                        : "flex min-h-[5.5rem] flex-col justify-between",
                    )}
                  >
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/85 text-muted-foreground transition group-hover:text-foreground">
                      <Icon className="size-4.5" />
                    </div>
                    <div className={cn("min-w-0", !wide && "mt-3")}>
                      <div className="text-sm font-medium text-foreground">{TYPE_LABEL[t]}</div>
                      <div className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                        {CAPTURE_DETAILS[t]}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "spaces",
      label: activeSpace?.label ?? "Spaces",
      icon: <ActiveIcon className="size-4" />,
      content: (
        <div className="flex w-[18rem] flex-col gap-2 p-1">
          <div className="rounded-2xl border border-border/70 bg-background/75 px-2.5 py-2.5 shadow-sm">
            <div className="mb-2 px-1 text-[11px] font-medium text-muted-foreground">Spaces</div>
            <div className="flex flex-col gap-2">
              {spaces.map((space, i) => {
                const Icon = space.icon
                const active = space.id === spaceId
                const count = counts[space.id] ?? 0

                return (
                  <button
                    key={space.id}
                    type="button"
                    onClick={() => {
                      setSpace(space.id)
                      setActiveTab(null)
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition",
                      active
                        ? "border-border/80 bg-muted/45 shadow-sm"
                        : "border-border/50 bg-muted/15 hover:border-border/70 hover:bg-muted/25",
                    )}
                  >
                    <div
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl border bg-background/90",
                        active ? "border-border/80" : "border-border/60",
                      )}
                    >
                      <Icon className="size-4.5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-foreground">{space.label}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {count} {count === 1 ? "card" : "cards"}
                      </div>
                    </div>
                    {i < 9 ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="grid size-8 place-items-center rounded-full bg-background/90 text-[11px] font-medium text-muted-foreground">
                          ⌘
                        </span>
                        <span className="grid size-8 place-items-center rounded-full bg-background/90 text-sm font-semibold text-foreground/80">
                          {i + 1}
                        </span>
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-background/75 p-2 shadow-sm">
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="rounded-xl border-border/60 bg-transparent" onClick={openNewSpace}>
                <Plus data-icon="inline-start" />
                New
              </Button>
              <Button
                variant="outline"
                className="rounded-xl border-border/60 bg-transparent"
                onClick={() => {
                  setActiveTab(null)
                  setManageOpen(true)
                }}
              >
                <Pencil data-icon="inline-start" />
                Manage
              </Button>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "style",
      label: "Settings",
      icon: <Settings2 className="size-4" />,
      content: (
        <div className="flex w-[18rem] flex-col gap-2 p-1">
          <div className="rounded-2xl border border-border/70 bg-background/75 px-2.5 py-2.5 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">Background</span>
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "size-2.5 shrink-0 rounded-full border border-border/60",
                    !currentBg && "bg-background",
                  )}
                  style={currentBg ? { backgroundColor: currentBg } : undefined}
                />
                <span className="truncate font-mono text-[10px] text-muted-foreground">
                  {currentBg || "Default"}
                </span>
              </div>
            </div>
            <div className="flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {BG_PRESETS.map((preset) => {
                const active = currentBg === preset.value
                return (
                  <Tooltip key={preset.label}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          onClick={() => setSpaceBg(spaceId, preset.value)}
                          className={cn(
                            "size-7 shrink-0 rounded-lg border-[1.5px] transition",
                            active
                              ? "border-primary ring-1 ring-primary/30"
                              : "border-border/40 hover:border-border",
                            !preset.value && "bg-background",
                          )}
                          style={preset.value ? { backgroundColor: preset.value } : undefined}
                        />
                      }
                    />
                    <TooltipContent>{preset.label}</TooltipContent>
                  </Tooltip>
                )
              })}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <label className="relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/60 bg-muted/40 hover:border-border">
                <div
                  className="size-4 rounded-sm"
                  style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
                />
                <input
                  type="color"
                  value={currentBg || "#ffffff"}
                  onChange={(e) => setSpaceBg(spaceId, e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
              <Input
                value={currentBg}
                onChange={(e) => setSpaceBg(spaceId, e.target.value)}
                placeholder="#hex"
                className="h-7 flex-1 rounded-lg border-border/60 bg-muted/20 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-background/75 px-2.5 py-2.5 shadow-sm">
            <div className="mb-2 text-[11px] font-medium text-muted-foreground">Layout</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted/35 px-2 py-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-foreground/85">Spacing</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{currentGap}</span>
                </div>
                <RangeSlider
                  value={currentGap}
                  onValueChange={(v) => setSpaceGap(spaceId, v)}
                  min={0}
                  max={40}
                  step={2}
                  showTicks={false}
                  aria-label="Card spacing"
                  className="h-7 rounded-lg bg-background/85"
                />
              </div>
              <div className="rounded-xl bg-muted/35 px-2 py-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-foreground/85">Radius</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{currentRadius}</span>
                </div>
                <RangeSlider
                  value={currentRadius}
                  onValueChange={(v) => setSpaceCardRadius(spaceId, v)}
                  min={0}
                  max={24}
                  step={2}
                  showTicks={false}
                  aria-label="Card radius"
                  className="h-7 rounded-lg bg-background/85"
                />
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "vault",
      label: "Vault",
      icon: <HardDrive className="size-4" />,
      content: (
        <div className="flex w-[18rem] flex-col gap-2 p-1">
          <div className="rounded-2xl border border-border/70 bg-background/75 px-2.5 py-2.5 shadow-sm">
            <div className="flex items-start gap-3 rounded-2xl bg-muted/20 px-3 py-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                <HardDrive className="size-4.5 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-foreground">{vaultName}</div>
                <div className="mt-1 text-xs text-muted-foreground" title={vaultPath ?? undefined}>
                  {vaultPath ? vaultPath.split("/").slice(-2).join("/") : "Stored on this Mac"}
                </div>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted/30 px-2.5 py-2">
                <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Items
                </div>
                <div className="mt-1 text-sm font-semibold text-foreground">{cards.length}</div>
              </div>
              <div className="rounded-xl bg-muted/30 px-2.5 py-2">
                <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Storage
                </div>
                <div className="mt-1 text-sm font-semibold text-foreground">Local</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-background/75 p-1.5 shadow-sm">
            <PanelRow
              icon={Pencil}
              label="Rename vault"
              detail="Update the vault name on disk"
              onClick={openRenameVault}
            />
          </div>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex items-end justify-center px-4">
        <div className="pointer-events-auto">
          <ExpandableTabs
            items={items}
            value={activeTab}
            onValueChange={(id) => {
              setActiveTab(id)
            }}
          />
        </div>
      </div>

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage spaces</DialogTitle>
            <DialogDescription>Switch, rename, or remove spaces from the workspace dock.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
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
                      <Badge variant="secondary">Current</Badge>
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
                    <Pencil data-icon />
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
                    <Trash2 data-icon />
                  </Button>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={openNewSpace}>
              <Plus data-icon="inline-start" />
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
            aria-label="Space name"
            autoFocus
          />
          <div className="grid grid-cols-6 gap-1">
            {SPACE_ICONS.map(({ icon: Icon, label }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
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
            aria-label="Space name"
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

      <Dialog open={renameVaultOpen} onOpenChange={setRenameVaultOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename vault</DialogTitle>
            <DialogDescription>Renames the vault folder on disk as well.</DialogDescription>
          </DialogHeader>
          <Input
            value={draftVaultName}
            onChange={(e) => setDraftVaultName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && draftVaultName.trim()) {
                setRenameVaultOpen(false)
                void renameVault(draftVaultName)
              }
            }}
            placeholder="Vault name"
            aria-label="Vault name"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameVaultOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!draftVaultName.trim()}
              onClick={() => {
                setRenameVaultOpen(false)
                void renameVault(draftVaultName)
              }}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={urlDialogOpen} onOpenChange={setUrlDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add link</DialogTitle>
            <DialogDescription>Paste a URL to save it to this space.</DialogDescription>
          </DialogHeader>
          <Input
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && draftUrl.trim()) {
                setUrlDialogOpen(false)
                addCardTo(spaceId, "url", { value: draftUrl.trim() })
              }
            }}
            placeholder="https://…"
            aria-label="URL"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setUrlDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!draftUrl.trim()}
              onClick={() => {
                setUrlDialogOpen(false)
                addCardTo(spaceId, "url", { value: draftUrl.trim() })
              }}
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
