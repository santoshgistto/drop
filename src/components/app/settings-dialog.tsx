import { Copy, Server } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useBoard } from "@/store/board"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"

interface McpStatus {
  enabled: boolean
  running: boolean
  url: string | null
}

const copy = async (text: string, label: string) => {
  await window.electronAPI?.clipboard.write(text)
  toast.success(`${label} copied`, { duration: 1400 })
}

function Row({ label, value, copyText, copyLabel }: {
  label: string
  value: string
  copyText: string
  copyLabel: string
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-[12px] text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-[12px]">
        {value}
      </code>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 shrink-0"
        onClick={() => void copy(copyText, copyLabel)}
        aria-label={`Copy ${copyLabel}`}
      >
        <Copy data-icon />
      </Button>
    </div>
  )
}

/** App settings. First tenant: the MCP server (opt-in, off by default). */
export function SettingsDialog() {
  const open = useBoard((s) => s.settingsOpen)
  const setOpen = useBoard((s) => s.setSettingsOpen)
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    void window.electronAPI?.mcpAdmin.getStatus().then(setStatus)
  }, [open])

  const toggle = async (enabled: boolean) => {
    setBusy(true)
    try {
      const next = await window.electronAPI?.mcpAdmin.setEnabled(enabled)
      if (next) setStatus(next)
      if (enabled && next && !next.running) {
        toast.error("Couldn't start the MCP server — see the app logs.")
      }
    } finally {
      setBusy(false)
    }
  }

  const shimPath = "/path/to/duju/bin/duju-mcp-shim.mjs" // packaged path lands with distribution work
  const desktopConfig = JSON.stringify(
    { mcpServers: { duju: { command: "node", args: [shimPath] } } },
    null,
    2,
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-lg">Settings</DialogTitle>
          <DialogDescription>duju preferences and integrations.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-1">
          <div className="flex items-start justify-between gap-6">
            <div className="flex gap-3">
              <Server className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" />
              <div className="flex flex-col gap-1">
                <Label htmlFor="mcp-toggle" className="text-[14px] font-medium">MCP server</Label>
                <p className="max-w-md text-[12.5px] leading-relaxed text-muted-foreground">
                  Let AI clients (Claude Desktop, Claude Code) search this directory and
                  capture into it. Runs on this Mac only, off by default. No auth in this
                  version — any local app can connect while it&apos;s on.
                </p>
              </div>
            </div>
            <Switch
              id="mcp-toggle"
              checked={status?.enabled ?? false}
              disabled={busy || !status}
              onCheckedChange={(v) => void toggle(!!v)}
            />
          </div>

          {status?.running && status.url && (
            <>
              <Separator />
              <div className="flex flex-col gap-3">
                <Row label="Endpoint" value={status.url} copyText={status.url} copyLabel="Endpoint" />
                <Row
                  label="Claude Code"
                  value={`claude mcp add --transport http duju ${status.url}`}
                  copyText={`claude mcp add --transport http duju ${status.url}`}
                  copyLabel="Claude Code command"
                />
                <Row
                  label="Claude Desktop"
                  value='"duju": { "command": "node", … }'
                  copyText={desktopConfig}
                  copyLabel="Claude Desktop config"
                />
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  Clients only work while duju is running. The Desktop config points at the
                  bundled stdio shim; paste it into claude_desktop_config.json.
                </p>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
