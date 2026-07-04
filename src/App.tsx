import { Check, Search } from "lucide-react"
import { useEffect } from "react"
import { CaptureDock } from "@/components/app/capture-dock"
import { Sidebar } from "@/components/app/sidebar"
import { BentoBoard } from "@/components/board/bento-board"
import { FocusedCard } from "@/components/board/focused-card"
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
      <h1 className="font-display text-[22px] font-bold text-ink">{label}</h1>
      <span className="text-xs text-mist">
        {count} {count === 1 ? "card" : "cards"}
        {arrange && " · drag to rearrange, pull the corner to resize"}
      </span>
      <div className="flex-1" />
      <div className="flex h-8.5 w-52 items-center gap-1.5 rounded-lg border border-hairline bg-white px-2.5">
        <Search className="size-3.5 text-mist" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search this space"
          className="w-full border-0 bg-transparent text-xs outline-none"
        />
      </div>
    </header>
  )
}

function Toast() {
  const toast = useBoard((s) => s.toast)
  if (!toast) return null
  return (
    <div className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-ink px-4 py-2 text-xs text-white shadow-xl shadow-ink/25">
      <Check className="size-3.5 text-green-300" /> {toast}
    </div>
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
    <div className="flex h-svh bg-paper text-ink">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        <Header />
        <div className="flex-1 overflow-y-auto pt-2 pb-32">
          <BentoBoard />
        </div>
      </main>
      <CaptureDock />
      <FocusedCard />
      <Toast />
    </div>
  )
}

export default App
