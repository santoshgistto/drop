import { Check, Pencil, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useEffect } from "react"
import { Spinner } from "@/components/ui/spinner"
import { WorkspaceTabsDock } from "@/components/app/workspace-tabs-dock"
import { BentoBoard } from "@/components/board/bento-board"
import { FocusedCard } from "@/components/board/focused-card"
import { CommandPalette } from "@/components/app/command-palette"
import { SettingsDialog } from "@/components/app/settings-dialog"
import { CaptureBar } from "@/components/app/capture-bar"
import { VaultSetup } from "@/components/app/vault-setup"
import { Toaster } from "@/components/ui/sonner"
import { toast } from "sonner"
import { registerMcpExecutor } from "@/lib/mcp-executor"
import { initAnalytics, trackEvent } from "@/lib/firebase"
import { cn } from "@/lib/utils"
import { boardRedo, boardUndo, useBoard } from "@/store/board"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"

function isDarkHexColor(color?: string | null) {
  if (!color) return false
  const raw = color.trim().replace(/^#/, "")
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((part) => part + part)
          .join("")
      : raw
  if (!/^[0-9a-f]{6}$/i.test(hex)) return false
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance < 0.52
}

function Header({ darkSpace }: { darkSpace: boolean }) {
  const spaces = useBoard((s) => s.spaces)
  const spaceId = useBoard((s) => s.spaceId)
  const query = useBoard((s) => s.query)
  const setQuery = useBoard((s) => s.setQuery)
  const arrange = useBoard((s) => s.arrange)
  const toggleArrange = useBoard((s) => s.toggleArrange)
  const count = useBoard((s) => s.cards.filter((c) => c.spaceId === s.spaceId).length)

  const label = spaces.find((s) => s.id === spaceId)?.label
  // hiddenInset title bar: the header doubles as the drag region, padded past
  // the traffic lights when running as the mac app
  const isMacApp =
    typeof navigator !== "undefined" && /Mac/.test(navigator.platform) && !!window.electronAPI

  return (
    <header
      className={cn(
        "app-drag flex items-center gap-3 pr-5 pl-7 pt-4 pb-3",
        isMacApp && "pt-7 pb-4",
      )}
    >
      <h1
        className={cn(
          "font-display text-[22px] font-bold",
          darkSpace ? "text-white" : "text-foreground",
        )}
      >
        {label}
      </h1>
      <span className={cn("text-xs", darkSpace ? "text-white/70" : "text-muted-foreground")}>
        {count} {count === 1 ? "card" : "cards"}
        {arrange && " · drag to rearrange, pull the corner to resize"}
      </span>
      <div className="flex-1" />
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              className={cn(
                "app-no-drag rounded-full border shadow-sm",
                arrange
                  ? darkSpace
                    ? "border-white/15 bg-white text-black hover:border-white/30 hover:bg-white/92 hover:text-black"
                    : "border-border/70 bg-foreground text-background hover:border-border/80 hover:bg-foreground/95 hover:text-white"
                  : darkSpace
                    ? "border-white/12 bg-black/20 text-white/82 backdrop-blur-md hover:border-white/22 hover:bg-white/10 hover:text-white"
                    : "border-border/60 bg-background/80 text-foreground hover:bg-muted hover:text-white",
              )}
              onClick={toggleArrange}
            />
          }
        >
          {arrange ? <Check data-icon /> : <Pencil data-icon />}
        </TooltipTrigger>
        <TooltipContent>{arrange ? "Done" : "Arrange"}</TooltipContent>
      </Tooltip>
      <InputGroup
        className={cn(
          "w-52 app-no-drag",
          darkSpace &&
            "border-white/10 bg-black/18 text-white placeholder:text-white/42 focus-within:border-white/20 focus-within:ring-white/12",
        )}
      >
        <InputGroupAddon>
          <Search className={darkSpace ? "text-white/50" : undefined} />
        </InputGroupAddon>
        <InputGroupInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search this space"
          aria-label="Search this space"
          className="text-xs"
        />
      </InputGroup>
    </header>
  )
}

/** Board undo/redo — never while typing (inputs and the note editor own
 *  their own history stacks). */
function useBoardHistoryShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return
      const el = document.activeElement as HTMLElement | null
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable ||
          el.closest(".drop-note-editor"))
      )
        return
      e.preventDefault()
      if (e.shiftKey) boardRedo()
      else boardUndo()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
}

/** Cmd+1…9 switches spaces. */
function useSpaceShortcuts() {
  const spaces = useBoard((s) => s.spaces)
  const setSpace = useBoard((s) => s.setSpace)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.ctrlKey) return
      const n = parseInt(e.key)
      if (n >= 1 && n <= 9 && n <= spaces.length) {
        e.preventDefault()
        setSpace(spaces[n - 1].id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [spaces, setSpace])
}


/** Paste anywhere (outside inputs) -> instant capture into the current space. */
function usePasteCapture() {
  const addCaptured = useBoard((s) => s.addCaptured)
  const importFiles = useBoard((s) => s.importFiles)
  const importImageBytes = useBoard((s) => s.importImageBytes)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = document.activeElement?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      const data = e.clipboardData
      if (!data) return

      // 1) Files copied in Finder (Cmd+C a file, Cmd+V here)
      const pathFor = window.electronAPI?.pathForFile
      if (data.files.length > 0 && pathFor) {
        const paths = Array.from(data.files)
          .map((f) => {
            try {
              return pathFor(f)
            } catch {
              return ""
            }
          })
          .filter(Boolean)
        if (paths.length > 0) return void importFiles(paths)
      }

      // 2) Raw image data (screenshot in clipboard, copied image from a browser)
      const imageItem = Array.from(data.items).find((i) => i.type.startsWith("image/"))
      const imageFile = imageItem?.getAsFile()
      if (imageFile) {
        void imageFile.arrayBuffer().then((buf) => importImageBytes(buf, imageFile.type))
        return
      }

      // 3) Text: url -> url card (metadata fetched), anything else -> note
      const text = data.getData("text")
      if (text?.trim()) addCaptured(text.trim())
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [addCaptured, importFiles, importImageBytes])
}

/** Signed builds only: main pings when an update has downloaded — offer a
 *  restart via toast instead of Squirrel's native dialog. */
function useUpdateToast() {
  useEffect(() => {
    const updates = window.electronAPI?.updates
    if (!updates) return
    return updates.onDownloaded((info) => {
      toast("Update ready" + (info.version ? ` — ${info.version}` : ""), {
        description: "Restart Drop to finish installing.",
        duration: Infinity,
        action: { label: "Restart", onClick: () => void updates.install() },
      })
    })
  }, [])
}

export function App() {
  useUpdateToast()
  useEffect(() => {
    // macOS-standard settings shortcut
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault()
        useBoard.getState().setSettingsOpen(true)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault()
        useBoard.getState().setCaptureOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  useEffect(() => registerMcpExecutor(), [])
  useEffect(() => {
    let timeoutId: number | null = null
    let idleId: number | null = null
    const bootAnalytics = () => {
      initAnalytics()
      trackEvent("app_launched")
    }

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(bootAnalytics, { timeout: 2_000 })
    } else {
      timeoutId = window.setTimeout(bootAnalytics, 1_500)
    }

    return () => {
      if (idleId !== null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId)
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId)
    }
  }, [])
  useSpaceShortcuts()
  usePasteCapture()
  useBoardHistoryShortcuts()
  const hydrated = useBoard((s) => s.hydrated)
  const hydrate = useBoard((s) => s.hydrate)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  const needsVaultSetup = useBoard((s) => s.needsVaultSetup)
  const spaceBg = useBoard((s) => {
    const space = s.spaces.find((sp) => sp.id === s.spaceId)
    return space?.bgColor
  })
  const darkSpace = isDarkHexColor(spaceBg)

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
    <div
      className="flex h-svh flex-col bg-background transition-colors duration-300"
      style={{ backgroundColor: spaceBg || undefined }}
    >
      <Header darkSpace={darkSpace} />
      <div
        className="flex-1 overflow-y-auto pt-2 pb-32"
      >
        <BentoBoard />
      </div>
      <WorkspaceTabsDock />
      <div className="pointer-events-none fixed bottom-5 right-5 z-30">
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-border bg-card/80 px-3 py-2 shadow-2xl backdrop-blur-xl">
          <svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true">
            <rect x="1" y="1" width="12" height="8" rx="2.5" className="fill-foreground" />
            <rect x="15" y="1" width="6" height="12" rx="2.5" className="fill-primary" />
            <rect x="1" y="11" width="8" height="10" rx="2.5" className="fill-primary opacity-35" />
            <rect x="11" y="15" width="10" height="6" rx="2.5" className="fill-foreground" />
          </svg>
          <span className="font-display text-sm font-bold text-foreground">Drop</span>
        </div>
      </div>
      <FocusedCard />
      <CommandPalette />
      <SettingsDialog />
      <CaptureBar />
      <Toaster position="bottom-center" offset={{ bottom: 96 }} mobileOffset={{ bottom: 96 }} />
    </div>
  )
}

export default App
