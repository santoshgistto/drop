import { Search } from "lucide-react"
import { useEffect } from "react"
import { Spinner } from "@/components/ui/spinner"
import { AppSidebar } from "@/components/app-sidebar"
import { CaptureDock } from "@/components/app/capture-dock"
import { WorkspaceTabsDock } from "@/components/app/workspace-tabs-dock"
import { BentoBoard } from "@/components/board/bento-board"
import { FocusedCard } from "@/components/board/focused-card"
import { VaultSetup } from "@/components/app/vault-setup"
import { Toaster } from "@/components/ui/sonner"
import { useBoard } from "@/store/board"
import { Input } from "@/components/ui/input"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"

function Header() {
  const spaces = useBoard((s) => s.spaces)
  const spaceId = useBoard((s) => s.spaceId)
  const query = useBoard((s) => s.query)
  const setQuery = useBoard((s) => s.setQuery)
  const arrange = useBoard((s) => s.arrange)
  const count = useBoard((s) => s.cards.filter((c) => c.spaceId === s.spaceId).length)

  const label = spaces.find((s) => s.id === spaceId)?.label

  return (
    <header className="flex items-center gap-3 px-5 pt-4 pb-3">
      <SidebarTrigger />
      <h1 className="font-display text-[22px] font-bold text-foreground">{label}</h1>
      <span className="text-xs text-muted-foreground">
        {count} {count === 1 ? "card" : "cards"}
        {arrange && " · drag to rearrange, pull the corner to resize"}
      </span>
      <div className="flex-1" />
      <div className="relative w-52">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search this space"
          className="h-8 pl-8 text-xs"
        />
      </div>
    </header>
  )
}

/** Paste anywhere (outside inputs) -> instant capture into the current space. */
function usePasteCapture() {
  const addCaptured = useBoard((s) => s.addCaptured)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = document.activeElement?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      const text = e.clipboardData?.getData("text")
      if (text?.trim()) addCaptured(text.trim())
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [addCaptured])
}

export function App() {
  usePasteCapture()
  const hydrated = useBoard((s) => s.hydrated)
  const hydrate = useBoard((s) => s.hydrate)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  const needsVaultSetup = useBoard((s) => s.needsVaultSetup)

  if (!hydrated) {
    return (
      <div className="flex h-svh items-center justify-center bg-paper">
        <Spinner className="size-5 text-muted-foreground" />
      </div>
    )
  }

  if (needsVaultSetup) {
    return (
      <>
        <VaultSetup />
        <Toaster position="bottom-center" />
      </>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header />
        <div className="flex-1 overflow-y-auto pt-2 pb-32">
          <BentoBoard />
        </div>
      </SidebarInset>
      <WorkspaceTabsDock />
      <CaptureDock />
      <FocusedCard />
      <Toaster position="bottom-center" offset={{ bottom: 96 }} mobileOffset={{ bottom: 96 }} />
    </SidebarProvider>
  )
}

export default App
