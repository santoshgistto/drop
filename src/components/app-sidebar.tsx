import * as React from "react"
import {
  Sidebar,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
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
    </Sidebar>
  )
}
