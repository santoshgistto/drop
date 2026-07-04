import * as React from "react"
import { useMemo } from "react"
import { useBoard } from "@/store/board"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuBadge,
} from "@/components/ui/sidebar"
import {
  HardDrive,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Folder,
  Terminal,
  Sparkles,
  BookOpen,
  Palette,
  Music,
  Camera,
  Globe,
  Heart,
  Star,
  Zap,
  Coffee,
  Briefcase,
  GraduationCap,
  Gamepad2,
  Plane,
  ShoppingBag,
  Lightbulb,
  Dumbbell,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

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
  { icon: Briefcase, label: "Work" },
  { icon: GraduationCap, label: "Study" },
  { icon: Gamepad2, label: "Games" },
  { icon: Plane, label: "Travel" },
  { icon: ShoppingBag, label: "Shopping" },
  { icon: Lightbulb, label: "Ideas" },
  { icon: Dumbbell, label: "Fitness" },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const vaultPath = useBoard((s) => s.vaultPath)
  const vaultName = useBoard((s) => s.vaultName)
  const renameVault = useBoard((s) => s.renameVault)
  const addSpace = useBoard((s) => s.addSpace)
  const deleteSpace = useBoard((s) => s.deleteSpace)
  const renameSpace = useBoard((s) => s.renameSpace)
  const [renameOpen, setRenameOpen] = useState(false)
  const [newSpaceOpen, setNewSpaceOpen] = useState(false)
  const [renameSpaceId, setRenameSpaceId] = useState<string | null>(null)
  const [renameSpaceLabel, setRenameSpaceLabel] = useState("")
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState("")
  const [newSpaceName, setNewSpaceName] = useState("")
  const [newSpaceIcon, setNewSpaceIcon] = useState<LucideIcon>(Folder)
  const spaceId = useBoard((s) => s.spaceId)
  const setSpace = useBoard((s) => s.setSpace)

  const counts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of cards) m[c.spaceId] = (m[c.spaceId] ?? 0) + 1
    return m
  }, [cards])

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true">
                  <rect x="1" y="1" width="12" height="8" rx="2.5" fill="currentColor" />
                  <rect x="15" y="1" width="6" height="12" rx="2.5" fill="currentColor" opacity="0.6" />
                  <rect x="1" y="11" width="8" height="10" rx="2.5" fill="currentColor" opacity="0.35" />
                  <rect x="11" y="15" width="10" height="6" rx="2.5" fill="currentColor" />
                </svg>
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">duju</span>
                <span className="truncate text-xs">.directory</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Spaces</SidebarGroupLabel>
          <SidebarMenu>
            {spaces.map((s) => {
              const Icon = s.icon
              const active = s.id === spaceId
              return (
                <ContextMenu key={s.id}>
                  <ContextMenuTrigger render={<SidebarMenuItem />}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={s.label}
                      onClick={() => setSpace(s.id)}
                    >
                      <Icon />
                      <span>{s.label}</span>
                    </SidebarMenuButton>
                    <SidebarMenuBadge>{counts[s.id] ?? 0}</SidebarMenuBadge>
                  </ContextMenuTrigger>
                  <ContextMenuContent className="w-48">
                    <ContextMenuItem onClick={() => setSpace(s.id)}>
                      Open space
                    </ContextMenuItem>
                    <ContextMenuItem
                      onClick={() => {
                        setRenameSpaceId(s.id)
                        setRenameSpaceLabel(s.label)
                      }}
                    >
                      <Pencil className="size-4" />
                      Rename space
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                      disabled={spaces.length <= 1}
                      onClick={() => setDeleteConfirmId(s.id)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="size-4" />
                      Delete space
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              )
            })}
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => {
                  setNewSpaceName("")
                  setNewSpaceOpen(true)
                }}
              >
                <Plus />
                <span>New space</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton />}>
                  <HardDrive />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{vaultName}</span>
                    <span className="truncate text-xs" title={vaultPath ?? undefined}>
                      {cards.length} items{vaultPath ? ` · ${vaultPath.split("/").slice(-2).join("/")}` : " · on this Mac"}
                    </span>
                  </div>
                  <MoreHorizontal className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-52">
                <DropdownMenuItem
                  onClick={() => {
                    setDraftName(vaultName)
                    setRenameOpen(true)
                  }}
                >
                  <Pencil className="size-4" /> Rename vault
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename vault</DialogTitle>
            <DialogDescription>Renames the vault folder on disk as well.</DialogDescription>
          </DialogHeader>
          <Input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && draftName.trim()) {
                setRenameOpen(false)
                void renameVault(draftName)
              }
            }}
            placeholder="Vault name"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!draftName.trim()}
              onClick={() => {
                setRenameOpen(false)
                void renameVault(draftName)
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
          <div className="grid grid-cols-7 gap-1">
            {SPACE_ICONS.map(({ icon: Icon, label }) => (
              <button
                key={label}
                type="button"
                title={label}
                onClick={() => setNewSpaceIcon(Icon)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg transition-colors",
                  newSpaceIcon === Icon
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-muted-foreground",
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
    </Sidebar>
  )
}
