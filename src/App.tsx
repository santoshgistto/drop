import { Search } from "lucide-react"
import { useEffect } from "react"
import { CaptureDock } from "@/components/app/capture-dock"
import { Sidebar } from "@/components/app/sidebar"
import { BentoBoard } from "@/components/board/bento-board"
import { FocusedCard } from "@/components/board/focused-card"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Toaster } from "@/components/ui/sonner"
import { useBoard } from "@/store/board"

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
      <h1 className="font-display text-[22px] font-bold text-foreground">{label}</h1>
      <span className="text-xs text-muted-foreground">
        {count} {count === 1 ? "card" : "cards"}
        {arrange && " · drag to rearrange, pull the corner to resize"}
      </span>
      <div className="flex-1" />
      <InputGroup className="h-8.5 w-52 bg-background">
        <InputGroupAddon>
          <Search className="size-3.5" />
        </InputGroupAddon>
        <InputGroupInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search this space"
          className="text-xs"
        />
      </InputGroup>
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

  return (
    <div className="flex h-svh bg-paper text-foreground">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        <Header />
        <div className="flex-1 overflow-y-auto pt-2 pb-32">
          <BentoBoard />
        </div>
      </main>
      <CaptureDock />
      <FocusedCard />
      {/* Toasts ride above the capture dock */}
      <Toaster position="bottom-center" offset={{ bottom: 96 }} mobileOffset={{ bottom: 96 }} />
    </div>
  )
}

export default App
