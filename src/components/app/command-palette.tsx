import { ArrowRight, Pencil, Settings, Zap } from "lucide-react"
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
    >
      {/* This CommandDialog variant is a bare styled Dialog — the cmdk root
          (context provider for Input/List) is the caller's job. */}
      <Command>
        <CommandInput placeholder="Jump to a card, space, or action…" />
      <CommandList>
        <CommandEmpty>Nothing matches — try fewer letters.</CommandEmpty>

        <CommandGroup heading="Spaces">
          {spaces.map((space) => (
            <CommandItem
              key={space.id}
              value={`space-${space.id}`}
              keywords={["space", "go to", space.label]}
              onSelect={() => {
                setOpen(false)
                setSpace(space.id)
              }}
            >
              <ArrowRight className="size-3.5 text-muted-foreground" />
              <span className="flex-1">Go to {space.label}</span>
              {space.id === spaceId && (
                <span className="text-[10px] text-muted-foreground">current</span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandGroup heading="Actions">
          <CommandItem
            value="quick-capture"
            keywords={["capture", "quick", "new", "add", "paste"]}
            onSelect={() => {
              setOpen(false)
              setCaptureOpen(true)
            }}
          >
            <Zap className="size-3.5 text-muted-foreground" />
            <span>Quick capture</span>
            <span className="ml-auto text-[10px] text-muted-foreground">⌘N</span>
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
              >
                <Icon className="size-3.5 text-muted-foreground" />
                <span>New {TYPE_LABEL[type].toLowerCase()}</span>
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
          >
            <Settings className="size-3.5 text-muted-foreground" />
            <span>Open settings</span>
          </CommandItem>
          <CommandItem
            value="toggle-arrange"
            keywords={["arrange", "edit", "layout", "move"]}
            onSelect={() => {
              setOpen(false)
              toggleArrange()
            }}
          >
            <Pencil className="size-3.5 text-muted-foreground" />
            <span>Toggle arrange mode</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  )
}
