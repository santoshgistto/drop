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
import { HardDrive, Plus } from "lucide-react"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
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
            <SidebarMenuButton>
              <HardDrive />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">Local vault</span>
                <span className="truncate text-xs">{cards.length} items · on this Mac</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
