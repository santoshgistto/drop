import { Pencil, Settings, Zap } from "lucide-react"
import { useEffect, useState } from "react"
import type { CardType } from "@/lib/board/types"
import { useBoard } from "@/store/board"
import { TYPE_ICON, TYPE_LABEL } from "@/components/board/card-view"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"

const NEW_CARD_TYPES: CardType[] = ["note", "prompt", "media"]

/**
 * Cmd+K jump-anywhere: every card across every space, spaces themselves,
 * and the capture actions the dock offers — one keystroke from anything.
 * Selecting a card switches to its space and opens its focused view.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const spaces = useBoard((s) => s.spaces)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)
  const addCardTo = useBoard((s) => s.addCardTo)
  const setFocused = useBoard((s) => s.setFocused)
  const importFiles = useBoard((s) => s.importFiles)
  const toggleArrange = useBoard((s) => s.toggleArrange)
  const setSettingsOpen = useBoard((s) => s.setSettingsOpen)
  const setCaptureOpen = useBoard((s) => s.setCaptureOpen)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Jump to card"
      description="Search cards, spaces, and actions"
      className="max-w-xl border border-border/70 bg-card/95 p-0 shadow-2xl backdrop-blur-xl"
    >
      <Command className="rounded-[1.5rem] border-0 bg-transparent p-0">
        <div className="border-b border-border/60 px-4 pt-4 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                Search
              </div>
            </div>
            <div className="rounded-full border border-border/70 bg-muted/30 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              ⌘K
            </div>
          </div>
          <div className="mt-3">
            <CommandInput
              className="text-[15px]"
              placeholder="Search spaces, actions, or shortcuts…"
            />
          </div>
        </div>

        <CommandList className="max-h-[min(26rem,calc(100vh-13rem))] px-2 py-2">
          <CommandEmpty>Nothing matches. Try a shorter search.</CommandEmpty>

          <CommandGroup heading="Spaces">
            {spaces.map((space, i) => {
              const SpaceIcon = space.icon

              return (
                <CommandItem
                  key={space.id}
                  value={`space-${space.id}`}
                  keywords={["space", "go to", space.label]}
                  onSelect={() => {
                    setOpen(false)
                    setSpace(space.id)
                  }}
                  className="min-h-12 gap-3 rounded-2xl px-3 py-2.5"
                >
                  <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                    <SpaceIcon className="size-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">{space.label}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {space.id === spaceId ? "Current space" : "Switch space"}
                    </div>
                  </div>
                  {space.id === spaceId ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      current
                    </span>
                  ) : null}
                  {i < 9 ? <CommandShortcut>⌘{i + 1}</CommandShortcut> : null}
                </CommandItem>
              )
            })}
          </CommandGroup>

          <CommandSeparator className="mx-2 my-1" />

          <CommandGroup heading="Actions">
            <CommandItem
              value="quick-capture"
              keywords={["capture", "quick", "new", "add", "paste"]}
              onSelect={() => {
                setOpen(false)
                setCaptureOpen(true)
              }}
              className="min-h-12 gap-3 rounded-2xl px-3 py-2.5"
            >
              <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                <Zap className="size-4 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-foreground">Quick capture</div>
                <div className="text-[11px] text-muted-foreground">Open the fast add flow</div>
              </div>
              <CommandShortcut>⌘N</CommandShortcut>
            </CommandItem>
            {NEW_CARD_TYPES.map((type) => {
              const Icon = TYPE_ICON[type]

              return (
                <CommandItem
                  key={`new-${type}`}
                  value={`new-${type}`}
                  keywords={["new", "create", "add", TYPE_LABEL[type]]}
                  onSelect={async () => {
                    setOpen(false)
                    if (type === "note" || type === "prompt") {
                      const card = addCardTo(spaceId, type, { value: "", title: "" })
                      setFocused(card.id)
                    } else if (type === "media") {
                      const api = window.electronAPI
                      if (api?.dialogs) {
                        const paths = await api.dialogs.selectImportPaths(type)
                        if (paths.length) await importFiles(paths)
                      }
                    }
                  }}
                  className="min-h-12 gap-3 rounded-2xl px-3 py-2.5"
                >
                  <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                    <Icon className="size-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-foreground">
                      New {TYPE_LABEL[type].toLowerCase()}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Create in current space</div>
                  </div>
                </CommandItem>
              )
            })}
            <CommandItem
              value="open-settings"
              keywords={["settings", "preferences", "mcp", "server"]}
              onSelect={() => {
                setOpen(false)
                setSettingsOpen(true)
              }}
              className="min-h-12 gap-3 rounded-2xl px-3 py-2.5"
            >
              <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                <Settings className="size-4 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-foreground">Open settings</div>
                <div className="text-[11px] text-muted-foreground">Adjust workspace preferences</div>
              </div>
            </CommandItem>
            <CommandItem
              value="toggle-arrange"
              keywords={["arrange", "edit", "layout", "move"]}
              onSelect={() => {
                setOpen(false)
                toggleArrange()
              }}
              className="min-h-12 gap-3 rounded-2xl px-3 py-2.5"
            >
              <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-background/90">
                <Pencil className="size-4 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-foreground">Toggle arrange mode</div>
                <div className="text-[11px] text-muted-foreground">Move and reorganize cards</div>
              </div>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
