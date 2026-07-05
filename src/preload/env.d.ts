interface McpStatus {
  enabled: boolean
  running: boolean
  url: string | null
}

export interface ElectronAPI {
  clipboard: {
    read: () => Promise<string>
    write: (text: string) => Promise<void>
  }
  dialog: {
    selectFolder: () => Promise<string | null>
  }
  fs: {
    readDirectory: (dirPath: string) => Promise<{ name: string; isDirectory: boolean }[]>
  }
  pathForFile: (file: File) => string
  shell: {
    reveal: (target: string) => Promise<void>
    openExternal: (url: string) => Promise<void>
  }
  dialogs: {
    selectImportPaths: (kind: "file" | "media" | "folder") => Promise<string[]>
  }
  clips: {
    capture: (url: string, cardId: string) => Promise<string | null>
    captureFile: (vaultRelPath: string, cardId: string) => Promise<string | null>
  }
  mcpAdmin: {
    getStatus: () => Promise<McpStatus>
    setEnabled: (enabled: boolean) => Promise<McpStatus>
  }
  mcp: {
    onRequest: (cb: (req: { id: string; op: string; args: unknown }) => void) => () => void
    respond: (payload: { id: string; ok: boolean; data?: unknown; error?: string }) => void
  }
  updates: {
    onDownloaded: (cb: (info: { version?: string }) => void) => () => void
    install: () => Promise<void>
  }
  meta: {
    fetchUrl: (url: string) => Promise<{ title?: string; description?: string; favicon?: string }>
  }
  vault: {
    status: () => Promise<{ configured: boolean; path: string | null; hasVault: boolean }>
    choose: (
      mode: "create" | "open",
      name?: string,
    ) => Promise<{ path: string; hasVault: boolean; name?: string; error?: string } | null>
    rename: (name: string) => Promise<{ path: string; name: string }>
    importImageUrl: (url: string) => Promise<import("@/lib/board/schema").SerializedCard | null>
    importFiles: (paths: string[]) => Promise<{
      cards: import("@/lib/board/schema").SerializedCard[]
      skipped: string[]
      content: Record<string, string>
    }>
    importImageBytes: (
      data: ArrayBuffer,
      mime: string,
    ) => Promise<import("@/lib/board/schema").SerializedCard | null>
    load: () => Promise<import("@/lib/board/schema").VaultSnapshot | null>
    save: (snapshot: import("@/lib/board/schema").VaultSnapshot) => Promise<boolean>
    path: () => Promise<string | null>
  }
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}
