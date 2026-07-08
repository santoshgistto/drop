import { app, BrowserWindow, dialog, ipcMain } from "electron"
import fs from "node:fs"
import path from "node:path"
import { parseFrontmatter, stringifyFrontmatter } from "./frontmatter"
import {
  mdFrontmatterSchema,
  spaceFileSchema,
  vaultIndexSchema,
  VAULT_VERSION,
  type SerializedCard,
  type VaultSnapshot,
  type VaultSpaceSnapshot,
} from "../lib/board/schema"

/**
 * The vault is a plain folder the user owns:
 *
 *   ~/Documents/drop/
 *     drop.json                    app index: space list
 *     spaces/<spaceId>/space.json  structure: cards + bento layout
 *     spaces/<spaceId>/notes/      one .md per note card (frontmatter + body)
 *     spaces/<spaceId>/prompts/    one .md per prompt card
 *     vault/{files,media,thumbs}   binary payloads (wired up with Finder drop)
 *
 * Markdown for prose, JSON for structure. The notes/prompts folders are a
 * valid Obsidian vault — greppable, git-able, portable.
 */

/* ----------------------------------------------------------- vault location
   The vault root is user-chosen (Obsidian-style) and persisted in userData.
   Folders picked through the system dialog are TCC-blessed on macOS, so this
   also avoids silent permission failures when writing under ~/Documents. */

const configPath = () => path.join(app.getPath("userData"), "drop-config.json")

const rootExists = (root: string) => {
  try {
    return fs.statSync(root).isDirectory()
  } catch {
    return false
  }
}

export const getConfiguredRoot = (): string | null => {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), "utf8")) as { vaultPath?: string }
    return typeof raw.vaultPath === "string" && raw.vaultPath ? raw.vaultPath : null
  } catch {
    return null
  }
}

const setConfiguredRoot = (root: string) => {
  fs.mkdirSync(path.dirname(configPath()), { recursive: true })
  fs.writeFileSync(configPath(), JSON.stringify({ vaultPath: root }, null, 2), "utf8")
}

const clearConfiguredRoot = () => {
  try {
    fs.rmSync(configPath(), { force: true })
  } catch {
    /* best-effort cleanup; the setup flow still works if this fails */
  }
}

const pickerDefaultPath = (mode: "create" | "open"): string => {
  const configured = getConfiguredRoot()
  if (configured && rootExists(configured)) {
    return mode === "create" ? path.dirname(configured) : configured
  }

  const documents = app.getPath("documents")
  if (documents && fs.existsSync(documents)) return documents

  return app.getPath("home")
}

const vaultRoot = (): string => {
  const root = getConfiguredRoot()
  if (!root) throw new Error("No vault location configured")
  return root
}

const hasVaultAt = (root: string) => fs.existsSync(path.join(root, "drop.json"))

/** Folder-safe vault name: strip path separators and control chars, default "Drop". */
const sanitizeVaultName = (name?: string) => {
  const cleaned = (name ?? "").replace(/[\/\\:\0]/g, "").trim()
  return cleaned || "Drop"
}

const ensureDir = (p: string) => fs.mkdirSync(p, { recursive: true })

/** Atomic write: temp file + rename, so a crash mid-write never corrupts the vault. */
const writeFileAtomic = (filePath: string, contents: string) => {
  ensureDir(path.dirname(filePath))
  const tmp = `${filePath}.tmp-${process.pid}`
  fs.writeFileSync(tmp, contents, "utf8")
  fs.renameSync(tmp, filePath)
}

const writeEmptyVaultIndex = (root: string, name: string) => {
  writeFileAtomic(
    path.join(root, "drop.json"),
    JSON.stringify(
      {
        version: VAULT_VERSION,
        name,
        spaces: [],
      },
      null,
      2,
    ),
  )
}

const readJson = <T>(filePath: string, parse: (raw: unknown) => T): T | null => {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"))
    return parse(raw)
  } catch {
    return null
  }
}

const contentDirFor = (type: "note" | "prompt") => (type === "note" ? "notes" : "prompts")

const loadSpace = (root: string, spaceId: string): { cards: SerializedCard[]; content: Record<string, string> } => {
  const spaceDir = path.join(root, "spaces", spaceId)
  const file = readJson(path.join(spaceDir, "space.json"), (raw) => spaceFileSchema.parse(raw))
  if (!file) return { cards: [], content: {} }

  const content: Record<string, string> = {}
  const cards = file.cards.filter((card) => {
    if (card.type !== "note" && card.type !== "prompt") return true
    const mdPath = path.join(spaceDir, card.data.file)
    try {
      const parsed = parseFrontmatter(fs.readFileSync(mdPath, "utf8"))
      const fm = mdFrontmatterSchema.safeParse(parsed.data)
      content[card.id] = parsed.content.replace(/^\n/, "").replace(/\n+$/, "")
      // Frontmatter title wins if the file was edited externally (e.g. in Obsidian).
      if (fm.success && fm.data.title) card.title = fm.data.title
      return true
    } catch {
      // Missing/corrupt md: keep the card visible with empty content rather than dropping it.
      content[card.id] = ""
      return true
    }
  })
  return { cards, content }
}

export const loadVault = (): VaultSnapshot | null => {
  const root = getConfiguredRoot()
  if (!root) return null
  const index = readJson(path.join(root, "drop.json"), (raw) => vaultIndexSchema.parse(raw))
  if (!index) return null

  const spaces: VaultSpaceSnapshot[] = index.spaces.map((meta) => {
    const { cards, content } = loadSpace(root, meta.id)
    return { meta, cards, content }
  })
  // Older vaults without a name fall back to the folder's basename.
  const name = index.name || path.basename(root)
  return { version: index.version, name, spaces }
}

const mdFor = (card: SerializedCard, body: string): string => {
  const fm: Record<string, unknown> = {
    id: card.id,
    title: card.title,
    type: card.type,
    updated: new Date().toISOString(),
  }
  if (card.type === "prompt") {
    fm.model = card.data.model
    if (card.data.tags?.length) fm.tags = card.data.tags
  }
  return stringifyFrontmatter(body, fm)
}

export const saveVault = (snapshot: VaultSnapshot): void => {
  const root = vaultRoot()
  ensureDir(root)
  for (const sub of ["vault/files", "vault/media", "vault/thumbs"]) ensureDir(path.join(root, sub))

  writeFileAtomic(
    path.join(root, "drop.json"),
    JSON.stringify(
      {
        version: VAULT_VERSION,
        name: snapshot.name || path.basename(root),
        spaces: snapshot.spaces.map((s) => s.meta),
      },
      null,
      2,
    ),
  )

  for (const space of snapshot.spaces) {
    const spaceDir = path.join(root, "spaces", space.meta.id)

    writeFileAtomic(
      path.join(spaceDir, "space.json"),
      JSON.stringify({ version: VAULT_VERSION, cards: space.cards }, null, 2),
    )

    const keep = new Set<string>()
    for (const card of space.cards) {
      if (card.type !== "note" && card.type !== "prompt") continue
      const rel = card.data.file
      keep.add(rel)
      writeFileAtomic(path.join(spaceDir, rel), mdFor(card, space.content[card.id] ?? ""))
    }

    // Remove md files for deleted cards so the vault mirrors the board.
    for (const dir of ["notes", "prompts"] as const) {
      const abs = path.join(spaceDir, dir)
      if (!fs.existsSync(abs)) continue
      for (const entry of fs.readdirSync(abs)) {
        if (entry.endsWith(".md") && !keep.has(path.posix.join(dir, entry))) {
          try {
            fs.rmSync(path.join(abs, entry))
          } catch {
            /* leave orphan in place; never fail a save over cleanup */
          }
        }
      }
    }
  }

  // Prune space folders removed from the index.
  const spacesDir = path.join(root, "spaces")
  if (fs.existsSync(spacesDir)) {
    const live = new Set(snapshot.spaces.map((s) => s.meta.id))
    for (const entry of fs.readdirSync(spacesDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !live.has(entry.name)) {
        try {
          fs.rmSync(path.join(spacesDir, entry.name), { recursive: true })
        } catch {
          /* non-fatal */
        }
      }
    }
  }
}

export const registerVaultIpc = () => {
  ipcMain.handle("vault:status", () => {
    const root = getConfiguredRoot()
    if (root && (!rootExists(root) || !hasVaultAt(root))) {
      clearConfiguredRoot()
      return {
        configured: false,
        path: null,
        hasVault: false,
      }
    }
    return {
      configured: root !== null,
      path: root,
      hasVault: root !== null && hasVaultAt(root),
    }
  })

  /** Obsidian-style picker.
   *  mode "create": pick a parent folder; the vault is created at <parent>/<name>.
   *  mode "open": pick a folder that already contains drop.json. */
  ipcMain.handle("vault:choose", async (e, mode: "create" | "open", name?: string) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const result = await dialog.showOpenDialog(win!, {
      title:
        mode === "create" ? "Choose where to keep your Drop vault" : "Open an existing Drop vault",
      buttonLabel: mode === "create" ? "Create here" : "Open vault",
      defaultPath: pickerDefaultPath(mode),
      properties: ["openDirectory", "createDirectory"],
    })
    if (result.canceled || !result.filePaths[0]) return null
    const picked = result.filePaths[0]

    if (mode === "open") {
      if (!hasVaultAt(picked)) {
        return { path: picked, hasVault: false, error: "That folder doesn't contain a Drop vault (no drop.json)." }
      }
      setConfiguredRoot(picked)
      return { path: picked, hasVault: true, name: path.basename(picked) }
    }

    const safeName = sanitizeVaultName(name)
    const root = path.join(picked, safeName)
    if (hasVaultAt(root)) {
      // A vault of that name already exists here — open it instead of clobbering.
      setConfiguredRoot(root)
      return { path: root, hasVault: true, name: safeName }
    }
    if (fs.existsSync(root) && fs.readdirSync(root).length > 0) {
      return { path: root, hasVault: false, error: `"${safeName}" already exists there and isn't empty.` }
    }
    ensureDir(root)
    writeEmptyVaultIndex(root, safeName)
    setConfiguredRoot(root)
    return { path: root, hasVault: true, name: safeName }
  })

  /** Rename the vault: display name + folder on disk (Obsidian behavior). */
  ipcMain.handle("vault:rename", (_e, name: string) => {
    const root = vaultRoot()
    const safeName = sanitizeVaultName(name)
    const next = path.join(path.dirname(root), safeName)
    if (next !== root) {
      if (fs.existsSync(next)) throw new Error(`A folder named "${safeName}" already exists there.`)
      fs.renameSync(root, next)
      setConfiguredRoot(next)
    }
    // Persist the display name into drop.json.
    const indexPath = path.join(next, "drop.json")
    try {
      const index = JSON.parse(fs.readFileSync(indexPath, "utf8"))
      index.name = safeName
      writeFileAtomic(indexPath, JSON.stringify(index, null, 2))
    } catch {
      /* index rewritten on next save anyway */
    }
    return { path: next, name: safeName }
  })

  ipcMain.handle("vault:load", () => loadVault())
  ipcMain.handle("vault:save", (_e, snapshot: VaultSnapshot) => {
    saveVault(snapshot)
    return true
  })
  ipcMain.handle("vault:path", () => getConfiguredRoot())
}

/** Relative md path inside a space folder for a note/prompt card. Id-based names stay
 *  stable across renames (title lives in frontmatter); human-friendly filenames can
 *  come later once rename handling exists. */
export const contentFileFor = (type: "note" | "prompt", id: string) =>
  path.posix.join(contentDirFor(type), `${id}.md`)
