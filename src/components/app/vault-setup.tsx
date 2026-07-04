import { FolderOpen, HardDrive } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useBoard } from "@/store/board"

/** First run: name the vault and choose where it lives. The vault is a plain
 *  folder the user owns — visible, greppable, Obsidian-openable. */
export function VaultSetup() {
  const chooseVault = useBoard((s) => s.chooseVault)
  const [name, setName] = useState("duju")

  return (
    <div className="flex h-svh items-center justify-center bg-paper px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <svg width="40" height="40" viewBox="0 0 22 22" aria-hidden="true">
            <rect x="1" y="1" width="12" height="8" rx="2.5" className="fill-foreground" />
            <rect x="15" y="1" width="6" height="12" rx="2.5" className="fill-primary" />
            <rect x="1" y="11" width="8" height="10" rx="2.5" className="fill-primary opacity-35" />
            <rect x="11" y="15" width="10" height="6" rx="2.5" className="fill-foreground" />
          </svg>
          <div>
            <div className="font-display text-2xl font-bold text-foreground">duju.directory</div>
            <div className="mt-1 text-[13px] text-muted-foreground">
              Your cards live in a folder you own — plain markdown and JSON, readable anywhere.
            </div>
          </div>
        </div>

        <div className="divide-y divide-border rounded-2xl border border-border bg-background px-5 shadow-sm">
          <div className="flex items-end gap-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="font-display text-[15px] font-semibold text-foreground">
                Create a new vault
              </div>
              <div className="mt-0.5 mb-2.5 text-[12.5px] text-muted-foreground">
                Name it, then pick where the folder should live.
              </div>
              <Label htmlFor="vault-name" className="sr-only">
                Vault name
              </Label>
              <Input
                id="vault-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && name.trim() && void chooseVault("create", name)}
                placeholder="Vault name"
                className="h-8.5"
              />
            </div>
            <Button
              className="shrink-0"
              disabled={!name.trim()}
              onClick={() => void chooseVault("create", name)}
            >
              Create
            </Button>
          </div>

          <div className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="font-display text-[15px] font-semibold text-foreground">
                Open an existing vault
              </div>
              <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                Choose a folder that already contains a duju vault.
              </div>
            </div>
            <Button variant="outline" className="shrink-0" onClick={() => void chooseVault("open")}>
              Open
            </Button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11.5px] text-muted-foreground">
          <HardDrive className="size-3.5" />
          Notes and prompts are stored as markdown
          <FolderOpen className="size-3.5" />
          openable as an Obsidian vault
        </div>
      </div>
    </div>
  )
}
