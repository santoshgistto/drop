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
import { FolderInput, HardDrive, MoreHorizontal, Pencil, Plus } from "lucide-react"
import { useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const spaces = useBoard((s) => s.spaces)
  const cards = useBoard((s) => s.cards)
  const vaultPath = useBoard((s) => s.vaultPath)
  const vaultName = useBoard((s) => s.vaultName)
  const renameVault = useBoard((s) => s.renameVault)
  const switchVault = useBoard((s) => s.switchVault)
  const [renameOpen, setRenameOpen] = useState(false)
  const [draftName, setDraftName] = useState("")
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
                <SidebarMenuItem key={s.id}>
                  <SidebarMenuButton
                    isActive={active}
                    tooltip={s.label}
                    onClick={() => setSpace(s.id)}
                  >
                    <Icon />
                    <span>{s.label}</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge>{counts[s.id] ?? 0}</SidebarMenuBadge>
                </SidebarMenuItem>
              )
            })}
            <SidebarMenuItem>
              <SidebarMenuButton>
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
                <DropdownMenuItem onClick={() => void switchVault()}>
                  <FolderInput className="size-4" /> Switch vault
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
    </Sidebar>
  )
}
